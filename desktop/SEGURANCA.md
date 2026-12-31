# Segurança do Aetherion Soulknight para Windows

Auditoria da versão 1.1.1, válida também para a 1.1.2 (só o jogo mudou), a 1.1.3 (mais o executável único), a 1.1.4, a 1.2.0 e a 1.2.1 (só o jogo mudou) e a 1.2.2 (mais a importação de save, que só lê o arquivo escolhido na janela do Windows). Testes aprovados não provam ausência de malware: mostram apenas o que está descrito aqui.

## Problemas encontrados e corrigidos

| Problema na 1.1.0 | Correção |
|---|---|
| O instalador e o desinstalador (modelo padrão do electron-builder) abriam PowerShell oculto e podiam encerrar processos à força | Verificação própria: tenta abrir o `.exe` para escrita e pede que o jogador feche o jogo |
| `elevate.exe` incluído sem uso | Removido |
| O assistente oferecia instalar para todos os usuários, com pedido de administrador | Sempre só para o usuário atual |
| A CSP aceitava qualquer script embutido | Só os scripts presentes na montagem, por hash SHA-256 |
| Rede bloqueada só pela CSP e por opções do Chromium | Também por filtro de requisições, sem proxy e sem downloads |
| Um único backup do save, substituído a cada gravação | Mais uma cópia por dia (7 dias), cópia do arquivo corrompido e recusa de `__proto__` |

## Proteções em vigor

- **Electron:** `contextIsolation`, `sandbox`, `nodeIntegration: false`, sem DevTools no pacote; navegação, janelas, webview e permissões negadas. Fuses: sem `ELECTRON_RUN_AS_NODE`, sem `NODE_OPTIONS`, só carrega o `app.asar`, com integridade verificada.
- **IPC:** 9 funções no `preload.js`, aceitas só do quadro principal de `jogo://app`; configuração e save validados campo a campo. Nenhuma recebe caminho de arquivo.
- **Arquivos:** o jogo só lê o próprio pacote e só grava em `%APPDATA%\Aetherion` (config, saves, log local e dados do Chromium). Não há importação de arquivos.
- **Executável único:** roda sem administrador, não instala nem registra nada, recusa arquivo corrompido (CRC) e só abre o próprio jogo. Extrai para `%TEMP%\Aetherion-Soulknight-Jogo` e apaga ao fechar. Extrair e executar da pasta temporária é comum em jogos portáteis, mas alguns antivírus desconfiam; nesse caso, use o instalador.
- **Privacidade:** sem servidor, telemetria, contas, serviço, tarefa agendada ou início automático. No Registro, só as chaves de desinstalação do usuário atual.

## Dependências

- **Dentro do aplicativo:** só o Electron 45.8.2 (Chromium e Node.js embutidos), a versão mais recente em 28/12/2026. Nenhum pacote npm. `npm audit --omit=dev`: nenhuma vulnerabilidade.
- **Só para compilar e testar:** electron-builder 26.18.0 e playwright-core 1.66.1. `npm audit`: 8 alertas (1 alto em `tar`, 7 moderados), sem correção compatível aplicada. Esses pacotes não vão para o computador do jogador.
- Lista completa e versões exatas: `package-lock.json`.

## Testes

`tests/unit.test.js`, `tests/e2e.js` (inclui 13 ataques a partir da página), `tests/instalador.ps1`, `tests/limpo.ps1` e `tests/unico.ps1` rodam em cada PR e são obrigatórios antes de publicar. O `limpo.ps1` usa só o instalador e verifica: varredura do Microsoft Defender, processos abertos pelo instalador, instalação e partida sem internet, atualização a partir da 1.1.0, saves, alterações no sistema, jogo adulterado, instalador corrompido e desinstalação.

Sistemas: Windows Server 2022, Windows Server 2025 e Windows 11 ARM (executando o jogo x64 por emulação).

Não testados: **Windows 10**, Windows 11 em PC x64 comum, outros antivírus e o SmartScreen com o arquivo baixado pelo navegador. O bloqueio de quadros externos aparece no log da CSP, mas não tem teste automático.

Risco aceito: quem já executa programas na conta do jogador pode abrir o jogo com depuração remota ou editar os saves. Isso não dá acesso além do que essa pessoa já tem.

## Assinatura digital: não assinado

O SmartScreen avisa porque o arquivo não tem assinatura nem histórico de downloads. A assinatura identifica o editor e permite acumular reputação, mas **não elimina o aviso de imediato**, nem com certificado EV ([Microsoft](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options)).

| Opção | Situação |
|---|---|
| Microsoft Store (MSIX) | A Microsoft assina; sem aviso do SmartScreen na instalação. Exige conta de desenvolvedor e adaptar o pacote |
| Certificado OV em nome de pessoa ou empresa | US$ 150 a 300 por ano segundo a Microsoft; exige validação de identidade |
| Azure Artifact Signing | Cerca de US$ 10 por mês; pessoas físicas só nos EUA e Canadá, empresas também na UE e no Reino Unido |
| [SignPath Foundation](https://signpath.org/terms) | Grátis para código aberto; depende de aprovação e de uma licença aberta, que este repositório não tem. O editor exibido seria a SignPath |

O workflow já assina com SHA-256 e carimbo de tempo se os Secrets `WIN_CSC_LINK` (certificado `.pfx` em base64) e `WIN_CSC_KEY_PASSWORD` existirem, e recusa publicar uma assinatura inválida. Esse caminho ainda não foi exercitado, por falta de certificado. Certificados em token ou na nuvem exigem ajustar essa etapa.

## Falso positivo no Defender

1. Confira o SHA-256 com o `SHA256SUMS.txt` da Release.
2. Envie o instalador em <https://www.microsoft.com/wdsi/filesubmission> como **Software developer**, informe que acredita ser uma detecção incorreta e o nome da detecção.
3. Aguarde a análise. Não desative o antivírus nem crie exclusões.
