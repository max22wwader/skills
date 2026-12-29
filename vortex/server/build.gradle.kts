plugins { application }
dependencies { implementation(project(":core")) }
application { mainClass = "br.vortex.dedicated.DedicatedServer"; applicationName = "vortex-servidor" }
tasks.named<JavaExec>("run") { standardInput = System.`in` }
