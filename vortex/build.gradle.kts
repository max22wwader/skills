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
        systemProperty("vortex.estrito", "sim")
        maxHeapSize = "2g"
        maxParallelForks = 3
        environment("ALSOFT_DRIVERS", System.getenv("ALSOFT_DRIVERS") ?: "null")
        testLogging { events("failed"); exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL }
    }
}

// Resume os resultados do JUnit em TEST_REPORT.md. Uso: gradlew test relatorio
tasks.register("relatorio") {
    mustRunAfter(subprojects.map { "${it.path}:test" })
    group = "verification"
    description = "Gera a tabela de resultados de TEST_REPORT.md a partir da última execução dos testes."
    doLast {
        val names = file("docs/itens-de-teste.txt").readLines().filter { it.isNotBlank() }.associate { it.substringBefore(' ').toInt() to it.substringAfter(' ') }
        val ran = sortedMapOf<Int, IntArray>()
        val suites = sortedMapOf<String, IntArray>()
        val all = IntArray(4)
        for (x in fileTree(rootDir) { include("*/build/test-results/test/*.xml") }) {
            val cases = javax.xml.parsers.DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(x).getElementsByTagName("testcase")
            for (i in 0 until cases.length) {
                val c = cases.item(i) as org.w3c.dom.Element
                val state = if (c.getElementsByTagName("failure").length > 0) 1 else if (c.getElementsByTagName("skipped").length > 0) 2 else 0
                val name = c.getAttribute("name")
                all[state]++
                suites.getOrPut(c.getAttribute("classname").substringAfterLast('.')) { IntArray(3) }[state]++
                for (m in Regex("t(\\d{2,3})_").findAll(name.substringBefore('('))) ran.getOrPut(m.groupValues[1].toInt()) { IntArray(3) }[state]++
            }
        }
        val out = StringBuilder("| Nº | Sistema | Cenários | Aprovados | Falhas | Pulados |\n|---|---|---|---|---|---|\n")
        for ((k, v) in names) {
            val r = ran[k] ?: IntArray(3)
            out.append("| $k | $v | ${r.sum()} | ${r[0]} | ${r[1]} | ${r[2]} |\n")
        }
        out.append("\n| Bateria | Casos | Aprovados | Falhas | Pulados |\n|---|---|---|---|---|\n")
        for ((k, r) in suites) out.append("| $k | ${r.sum()} | ${r[0]} | ${r[1]} | ${r[2]} |\n")
        out.append("| **Total** | **${all.sum()}** | **${all[0]}** | **${all[1]}** | **${all[2]}** |\n")
        val f = file("TEST_REPORT.md")
        val a = "<!-- resultados -->\n"
        val b = "<!-- fim -->"
        val t = f.readText()
        f.writeText(t.substringBefore(a) + a + out + b + t.substringAfter(b))
        println("casos: ${all.sum()}, falhas: ${all[1]}, itens com menos de 10: " + names.keys.filter { (ran[it] ?: IntArray(3)).sum() < 10 })
    }
}
