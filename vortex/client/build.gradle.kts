import java.nio.file.Path

plugins { application }

val lwjgl = "3.3.6"
val natives = listOf("natives-windows", "natives-linux", "natives-macos", "natives-macos-arm64")

dependencies {
    implementation(project(":core"))
    implementation(platform("org.lwjgl:lwjgl-bom:$lwjgl"))
    for (m in listOf("lwjgl", "lwjgl-glfw", "lwjgl-opengl", "lwjgl-openal", "lwjgl-stb", "lwjgl-tinyfd")) {
        implementation("org.lwjgl:$m")
        for (n in natives) runtimeOnly("org.lwjgl:$m::$n")
    }
}

application {
    mainClass = "br.vortex.client.Main"
    applicationName = "vortex"
    applicationDefaultJvmArgs = listOf("-Xmx2g", "-XX:+UseZGC", "-XX:+ZGenerational")
}

tasks.named<JavaExec>("run") { workingDir = rootDir }

// Pasta plana de jars usada pelo jpackage (executavel com Java embutido).
tasks.register<Sync>("jars") {
    from(tasks.named("jar"), configurations.runtimeClasspath)
    into(layout.buildDirectory.dir("jars"))
}

// Cada classe abre a propria janela: objetos OpenGL nao atravessam contextos.
// As bibliotecas nativas saem dos jars uma vez so: extraidas por varios processos ao mesmo tempo, um pode carregar o arquivo pela metade (SIGBUS).
val nativas by tasks.registering(Sync::class) {
    val so = System.getProperty("os.name")
    val fim = if (so.startsWith("Windows")) "natives-windows.jar" else if (!so.startsWith("Mac")) "natives-linux.jar" else if (System.getProperty("os.arch") == "aarch64") "natives-macos-arm64.jar" else "natives-macos.jar"
    from(configurations.runtimeClasspath.map { c -> c.filter { it.name.endsWith(fim) }.map { zipTree(it) } }) { include("**/*.so", "**/*.dll", "**/*.dylib") }
    eachFile { path = name }
    includeEmptyDirs = false
    into(layout.buildDirectory.dir("nativas"))
}
tasks.withType<Test> {
    forkEvery = 1
    dependsOn(nativas)
    // com os jars nativos a vista o LWJGL extrai de novo
    classpath = classpath.filter { "-natives-" !in it.name }
    systemProperty("org.lwjgl.librarypath", layout.buildDirectory.dir("nativas").get().asFile.path)
}

val icone by tasks.registering(JavaExec::class) {
    classpath = sourceSets["main"].runtimeClasspath
    mainClass = "br.vortex.client.render.Brand"
    args(layout.buildDirectory.dir("icone").get().asFile.path)
}

/** Programa com Java embutido para o sistema atual. -Pinstalador gera tambem o instalador (.exe exige WiX 3). */
fun pacote(nome: String, tipo: String) = tasks.register<Exec>(nome) {
    group = "distribution"
    dependsOn(tasks.named("jars"), icone, ":server:jar")
    val win = System.getProperty("os.name").startsWith("Windows")
    val saida = rootProject.layout.buildDirectory.dir("pacote/$tipo").get().asFile
    val entrada = layout.buildDirectory.dir("entrada-$tipo").get().asFile
    doFirst {
        delete(saida, entrada)
        val alvo = if (win) "natives-windows" else if (System.getProperty("os.name").startsWith("Mac")) "natives-macos" else "natives-linux"
        copy {
            // so as bibliotecas nativas deste sistema
            from(layout.buildDirectory.dir("jars")) { exclude { "natives-" in it.name && alvo !in it.name } }
            from(project(":server").layout.buildDirectory.dir("libs"))
            from(rootProject.files("README.md", "ASSETS_AND_LICENSES.md", "docs/CONTROLES.md", "docs/LAN.md"))
            into(entrada)
        }
        file("$entrada/servidor.properties").writeText("main-jar=server-$version.jar\nmain-class=br.vortex.dedicated.DedicatedServer\nwin-console=true\nwin-shortcut=false\nwin-menu=false\njava-options=-Xmx2g -Dstdout.encoding=UTF-8\n")
    }
    val c = mutableListOf(Path.of(System.getProperty("java.home"), "bin", if (win) "jpackage.exe" else "jpackage").toString(), "--type", tipo, "--name", "Vortex", "--app-version", "$version", "--vendor", "Projeto Vortex",
        "--description", "VORTEX: sobrevivencia e exploracao em um Brasil de blocos", "--input", entrada.path, "--main-jar", "client-$version.jar", "--main-class", "br.vortex.client.Main",
        "--add-modules", "java.base,jdk.unsupported,jdk.crypto.ec", "--jlink-options", "--strip-debug --no-header-files --no-man-pages --compress=zip-6",
        "--java-options", "-Xmx2g", "--java-options", "-XX:+UseZGC", "--java-options", "-XX:+ZGenerational", "--java-options", "-Dfile.encoding=UTF-8",
        "--add-launcher", "VortexServidor=$entrada/servidor.properties", "--icon", layout.buildDirectory.file(if (win) "icone/vortex.ico" else "icone/vortex.png").get().asFile.path, "--dest", saida.path)
    if (win && tipo != "app-image") c += listOf("--win-per-user-install", "--win-shortcut", "--win-menu", "--win-menu-group", "Vortex", "--win-dir-chooser", "--win-upgrade-uuid", "6d0a3c52-7f41-4b0e-9d5b-2f8a61c7e9b4")
    commandLine(c)
}
pacote("programa", "app-image")
pacote("instalador", if (System.getProperty("os.name").startsWith("Windows")) "exe" else "deb")
