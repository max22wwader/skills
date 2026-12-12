# Atualização Souza Gourmet — instruções para o Hostinger

Envie os arquivos desta pasta para `public_html/`, mantendo a mesma estrutura de pastas.
Cada arquivo substitui o existente no mesmo caminho.

## Não envie nem substitua
- `app/config.php` (senha do banco — já foi atualizada no servidor)
- `app/chave-backup.php` (chave dos backups criptografados)
- `app/dados/` (dados da escola)
- `app/.htaccess`, `app/versao.json`, `.htaccess` da raiz

## O que muda
- Central de Segurança (sessões, MFA, chaves de API, backups, IPs autorizados)
- Rotas `/api/v1/status` e `/api/central-seguranca/*` passam a existir
- Página inicial pública para visitantes (`/`)

## Depois de enviar, confira
1. `https://souzagourmet.com/api/saude` → `{"ok":true}`
2. `https://souzagourmet.com/api/v1/status` → 401 (sem chave de API é o esperado)
3. `https://souzagourmet.com/` → página inicial nova
4. `https://souzagourmet.com/app/config.php` → 404

## Se algo der errado
Restaure os arquivos anteriores a partir do backup do painel (Hospedagem → Backups) ou reenvie a versão anterior. Não substitua `config.php` nem `chave-backup.php`.
