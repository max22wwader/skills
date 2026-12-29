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
tasks.withType<Test> { forkEvery = 1 }
