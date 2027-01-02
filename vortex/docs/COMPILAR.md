# Compilar

Só é preciso um **JDK 21**. O Gradle vem no projeto. Na pasta `vortex` (no Windows use `gradlew.bat`):

| Comando | Resultado |
|---|---|
| `./gradlew :client:run` | abre o jogo |
| `./gradlew :server:run` | abre o servidor dedicado |
| `./gradlew test relatorio` | todos os testes e a tabela de `TEST_REPORT.md` |
| `./gradlew :client:programa` | programa com Java embutido em `build/pacote/app-image/` |
| `./gradlew :client:instalador` | instalador do sistema atual (`.exe` ou `.deb`) em `build/pacote/` |
| `./gradlew :server:exemplo` | refaz o mundo de exemplo |

- O instalador do Windows exige o WiX Toolset 3; o do Linux, `fakeroot` e `dpkg`.
- Cada pacote é gerado no próprio sistema: não há compilação cruzada. O fluxo `.github/workflows/vortex.yml` faz o do Windows.
- Os testes do cliente abrem janelas. Sem monitor, no Linux: `ALSOFT_DRIVERS=null xvfb-run -a -s "-screen 0 1280x800x24" ./gradlew test`.
- `-Dvortex.dir=PASTA` troca a pasta de dados.
