# Central de Manutenção e Atualizações
Página: `https://souzagourmet.com/api/atualizacoes/pagina` (administrador; aplicar/reverter: administrador principal + senha).
**Formato do pacote (.zip, máx. 30 MB):** `atualizacao.json` (`{"nome","versao","descricao","remover":[...]}`) + pasta `arquivos/` com os caminhos do site (ex.: `arquivos/app/extensoes/minha/modulo.php`).
**Pode alterar:** `app/`, `assets/`, `api/`, `index.php`. **Nunca:** `app/config.php`, chaves, `app/dados|uploads|backups`, `.htaccess`/ocultos.
**Bloqueios da análise:** caminho inválido/zip-slip, link simbólico, tipo não permitido, PHP em `assets/`, erro de sintaxe, `eval/system/exec/shell_exec/passthru/popen/proc_open/assert/ini_set…`, crase, include remoto, credenciais (`sk-ant-`, chaves privadas), migração destrutiva ou que altera migração existente.
**Aplicação:** aprovação → senha → backup completo (`pre_atualizacao`) → cópia dos arquivos originais → gravação atômica → verificação (sha256, sintaxe, migrações) → se falhar, restauração automática. **Reversão** restaura arquivos e remove os criados (o banco só volta pelo backup).
