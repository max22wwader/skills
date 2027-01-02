import java.util.Base64
import org.teavm.gradle.api.JSModuleType
import org.teavm.gradle.api.OptimizationLevel

plugins { id("org.teavm") version "0.17.1" }

// O navegador usa as mesmas classes do jogo que nao falam com placa de video, arquivos ou rede.
val shared = objects.sourceDirectorySet("compartilhado", "classes do cliente").apply {
    srcDir("../client/src/main/java")
    for (c in listOf("Textures", "Px", "Clay", "Solids", "Drops", "Dress", "Figure", "Mesher", "Hollow", "Plants", "Icons", "Skins", "Materials", "Sky", "Joins", "Batch", "Model", "Models", "ItemModels", "EntityRenderer", "Scene", "View", "Quality")) include("br/vortex/client/render/$c.java")
    for (c in listOf("IntList", "Mat4")) include("br/vortex/client/engine/$c.java")
    for (c in listOf("ClientWorld", "PlayerController", "ClientEntity", "Corpse", "Particles", "Ripples", "Session", "Touch", "Treefall", "Ambience", "Cine", "Wardrobe")) include("br/vortex/client/world/$c.java")
    for (c in listOf("Synth", "SoundForge", "Voices", "Sounds", "Composer", "Mix")) include("br/vortex/client/audio/$c.java")
    for (c in listOf("MapFrame", "WorldMap", "CaveView", "Shelf")) include("br/vortex/client/map/$c.java")
    include("br/vortex/client/Panorama.java")
}

/** Escreve Pacotes.java: o mesmo formato de br.vortex.net.Codec, sem reflexao, que o navegador nao tem. */
val packets = tasks.register("pacotes") {
    val from = file("../core/src/main/java/br/vortex/net/Packets.java")
    val out = layout.buildDirectory.dir("generated/pacotes")
    inputs.file(from); outputs.dir(out)
    doLast {
        val src = from.readText()
        val shapes = Regex("public record (\\w+)\\(([^)]*)\\) implements Packet").findAll(src).associate { m ->
            m.groupValues[1] to m.groupValues[2].split(",").map { it.trim().split(Regex("\\s+")) }.filter { it.size == 2 }
        }
        val order = Regex("(\\w+)\\.class").findAll(src.substringAfter("ALL = {")).map { it.groupValues[1] }.toList()
        check(order.toSet() == shapes.keys) { "Packets.java mudou de forma: " + (order.toSet() - shapes.keys) + (shapes.keys - order.toSet()) }
        val put = mapOf("int" to "writeInt", "double" to "writeDouble", "float" to "writeFloat", "boolean" to "writeBoolean", "long" to "writeLong", "String" to "writeUTF")
        val get = mapOf("int" to "in.readInt()", "double" to "in.readDouble()", "float" to "in.readFloat()", "boolean" to "in.readBoolean()", "long" to "in.readLong()", "String" to "in.readUTF()", "byte[]" to "Fields.bytes(in)",
            "int[]" to "Fields.ints(in)", "double[]" to "Fields.doubles(in)", "String[]" to "Fields.texts(in)", "ItemStack" to "Fields.stack(in)", "ItemStack[]" to "Fields.stacks(in)")
        val w = order.withIndex().joinToString("") { (i, n) ->
            "            case Packets.$n v -> {\n                o.writeByte($i);\n" + shapes.getValue(n).joinToString("") { (t, f) -> "                " + (put[t]?.let { "o.$it(v.$f());" } ?: "Fields.put(o, v.$f());") + "\n" } + "            }\n"
        }
        val r = order.withIndex().joinToString("") { (i, n) -> "            case $i -> new Packets.$n(" + shapes.getValue(n).joinToString(", ") { get.getValue(it[0]) } + ");\n" }
        out.get().file("br/vortex/web/Pacotes.java").asFile.apply { parentFile.mkdirs() }.writeText("""package br.vortex.web;

import br.vortex.net.Packet;
import br.vortex.net.Packets;
import java.io.DataInput;
import java.io.DataOutput;
import java.io.IOException;

/** Gerado de Packets.java; nao editar. */
final class Pacotes {
    private Pacotes() {}

    static void write(DataOutput o, Packet p) throws IOException {
        switch (p) {
$w            default -> throw new IOException("pacote desconhecido");
        }
    }

    static Packet read(DataInput in) throws IOException {
        return switch (in.readUnsignedByte()) {
$r            default -> throw new IOException("pacote desconhecido");
        };
    }
}
""")
    }
}

sourceSets["main"].java {
    source(shared)
    srcDir(packets)
}

dependencies {
    implementation(project(":core"))
    implementation(teavm.libs.jso)
    implementation(teavm.libs.jsoApis)
    implementation("org.teavm:teavm-classlib:0.17.1")
    compileOnly("org.teavm:teavm-extension-spi:0.17.1")
    compileOnly("org.jetbrains:annotations:26.0.1")
}

// o processador de anotacoes do TeaVM so valida, e ainda se declara de Java 11
tasks.withType<JavaCompile> { options.compilerArgs.add("-proc:none") }

teavm.js {
    mainClass = "br.vortex.web.Web"
    moduleType = JSModuleType.COMMON_JS
    targetFileName = "vortex.js"
    obfuscated = true
    optimization = OptimizationLevel.AGGRESSIVE
}

/** Junta nucleo, shaders e pagina em um unico arquivo HTML. */
tasks.register("html") {
    group = "distribution"
    dependsOn("generateJavaScript")
    val shaders = file("../client/src/main/resources/shaders")
    val page = file("src/main/pagina")
    val fonts = file("../client/src/main/resources/fonts")
    val js = layout.buildDirectory.file("generated/teavm/js/vortex.js")
    val out = rootProject.layout.buildDirectory.file("html/vortex.html")
    inputs.property("versao", project.version.toString())
    inputs.dir(shaders); inputs.dir(fonts); inputs.dir(page); inputs.file(js); outputs.file(out)
    doLast {
        fun safe(s: String) = s.replace("</script", "<\\/script")
        val names = listOf("quadro.glsl", "luz.glsl", "material.glsl", "tela.glsl", "tom.glsl", "bloco.vert", "bloco.frag", "agua.frag", "ceu.frag", "tela.vert", "final.frag", "sombra.vert", "sombra.frag", "sombraser.vert", "ser.vert", "ser.frag", "reduz.frag", "amplia.frag")
        val lib = names.joinToString(",\n") { "\"$it\":" + groovy.json.JsonOutput.toJson(file("$shaders/$it").readText()) }
        val html = file("$page/index.html").readText()
            .replace("/*ESTILO*/", file("$page/estilo.css").readText())
            .replace("/*FONTES*/", listOf("Bungee" to "Bungee-Regular", "Chakra Petch" to "ChakraPetch-SemiBold").joinToString("") { (n, a) ->
                "@font-face{font-family:\"" + n + "\";font-weight:1 999;src:url(data:font/ttf;base64,${Base64.getEncoder().encodeToString(file("$fonts/$a.ttf").readBytes())})}"
            })
            .replace("/*SHADERS*/", safe("const SHADERS={$lib};"))
            .replace("/*NUCLEO*/", safe(js.get().asFile.readText()))
            .replace("/*OFICINA*/", safe(file("$page/oficina.js").readText()))
            .replace("/*JOGO*/", safe(file("$page/placa.js").readText() + file("$page/diagnostico.js").readText() + file("$page/visao.js").readText() + file("$page/roupa.js").readText() + file("$page/jogo.js").readText()))
            .replace("@CAPA@", "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(file("$page/capa.jpg").readBytes()))
            .replace("@VERSAO@", project.version.toString())
        out.get().asFile.apply { parentFile.mkdirs(); writeText(html) }
        println("${out.get().asFile} ${html.length / 1024} KB")
    }
}

// ParityTest compara o JavaScript gerado com o Java
tasks.named<Test>("test") {
    dependsOn("generateJavaScript")
    val js = layout.buildDirectory.file("generated/teavm/js/vortex.js")
    inputs.file(js)
    systemProperty("nucleo", js.get().asFile.path)
}
