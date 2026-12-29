subprojects {
    apply(plugin = "java-library")
    group = "br.vortex"
    version = property("vortexVersion") as String
    repositories {
        // espelho oficial do Maven Central, usado primeiro para evitar limite de requisicoes
        maven("https://maven-central.storage-download.googleapis.com/maven2/")
        mavenCentral()
    }
    extensions.configure<JavaPluginExtension> {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }
    tasks.withType<JavaCompile> {
        options.encoding = "UTF-8"
        options.compilerArgs.addAll(listOf("-Xlint:all,-serial,-this-escape", "-Werror"))
    }
    dependencies {
        "testImplementation"(platform("org.junit:junit-bom:5.11.4"))
        "testImplementation"("org.junit.jupiter:junit-jupiter")
        "testRuntimeOnly"("org.junit.platform:junit-platform-launcher")
    }
    tasks.withType<Test> {
        useJUnitPlatform()
        maxHeapSize = "2g"
        maxParallelForks = 3
        environment("ALSOFT_DRIVERS", System.getenv("ALSOFT_DRIVERS") ?: "null")
        testLogging { events("failed"); exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL }
    }
}
