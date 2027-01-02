plugins { application }
dependencies { implementation(project(":core")) }
application { mainClass = "br.vortex.dedicated.DedicatedServer"; applicationName = "vortex-servidor" }
tasks.named<JavaExec>("run") { standardInput = System.`in` }

/** Refaz client/src/main/resources/exemplo.zip. So e preciso quando o formato do mundo muda. */
val montaExemplo by tasks.registering(JavaExec::class) {
    val d = layout.buildDirectory.dir("exemplo").get().asFile
    doFirst { delete(d) }
    classpath = sourceSets["main"].runtimeClasspath
    mainClass = "br.vortex.dedicated.ExampleWorld"
    args(d.path)
}
tasks.register<Zip>("exemplo") {
    dependsOn(montaExemplo)
    from(layout.buildDirectory.dir("exemplo")) { exclude("*.lock", "*.bak") }
    archiveFileName = "exemplo.zip"
    destinationDirectory = rootProject.file("client/src/main/resources")
}
