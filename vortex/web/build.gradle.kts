import java.util.Base64
import org.teavm.gradle.api.JSModuleType
import org.teavm.gradle.api.OptimizationLevel

plugins { id("org.teavm") version "0.17.1" }

// O navegador usa as mesmas classes do jogo que nao dependem de OpenGL, arquivos ou rede.
sourceSets["main"].java {
    srcDir("../client/src/main/java")
    include("br/vortex/web/**")
    for (c in listOf("Textures", "Px", "Mesher", "Plants", "Icons", "Skins", "Materials", "Sky", "Joins")) include("br/vortex/client/render/$c.java")
    for (c in listOf("IntList", "Mat4")) include("br/vortex/client/engine/$c.java")
    for (c in listOf("ClientWorld", "PlayerController")) include("br/vortex/client/world/$c.java")
    for (c in listOf("Synth", "SoundForge", "Voices")) include("br/vortex/client/audio/$c.java")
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
    inputs.dir(shaders); inputs.dir(fonts); inputs.dir(page); inputs.file(js); outputs.file(out)
    doLast {
        fun safe(s: String) = s.replace("</script", "<\\/script")
        val names = listOf("quadro.glsl", "luz.glsl", "material.glsl", "tela.glsl", "bloco.vert", "bloco.frag", "agua.frag", "ceu.frag", "tela.vert", "final.frag", "sombra.vert", "sombra.frag", "reduz.frag", "amplia.frag")
        val lib = names.joinToString(",\n") { "\"$it\":" + groovy.json.JsonOutput.toJson(file("$shaders/$it").readText()) }
        val html = file("$page/index.html").readText()
            .replace("/*ESTILO*/", file("$page/estilo.css").readText())
            .replace("/*FONTES*/", listOf("Bungee" to "Bungee-Regular", "Chakra Petch" to "ChakraPetch-SemiBold").joinToString("") { (n, a) ->
                "@font-face{font-family:\"" + n + "\";font-weight:1 999;src:url(data:font/ttf;base64,${Base64.getEncoder().encodeToString(file("$fonts/$a.ttf").readBytes())})}"
            })
            .replace("/*SHADERS*/", safe("const SHADERS={$lib};"))
            .replace("/*NUCLEO*/", safe(js.get().asFile.readText()))
            .replace("/*OFICINA*/", safe(file("$page/oficina.js").readText()))
            .replace("/*JOGO*/", safe(file("$page/jogo.js").readText()))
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
