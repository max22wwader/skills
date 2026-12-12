# Histórico de alterações

Registrar versões, mudanças relevantes, correções e testes.
Não registrar credenciais ou informações secretas.

## 2026-12-12
- Trabalhador da IA em modo Cron (lock, recuperação, retry), monitoramento (`/api/ia/monitoramento/pagina`), migração 008, teste de conexão Anthropic.

## 2026-12-12 (2)
- **Gerador Inteligente de Posts** (`/api/posts/pagina`, só administrador): comando em linguagem natural → rascunhos com legenda, hashtags, textos de arte e sugestões (IA Anthropic); artes em PHP GD (feed 4:5, quadrado, stories 9:16, carrossel) com fotos e preços reais do catálogo; referências por link (acesso externo protegido contra SSRF) ou imagem (re-codificada); rascunho → edição → aprovação, versões, duplicação, exclusão, auditoria. Nada é publicado em redes sociais. Migração 009.
- **Central de Manutenção e Atualizações** (`/api/atualizacoes/pagina`): envio de pacote .zip → análise (caminhos, tipos, sintaxe PHP, funções perigosas, credenciais, migrações) → aprovação → aplicação com senha, backup completo prévio, gravação atômica, verificação e reversão automática → histórico e reversão manual. Aba "Comandos e capacidades da equipe de IA". Migração 010.
- Links nos painéis Marketing e Central de IA (bundles compilados corrigidos: `Marketing-*.js`, `Ia-*.js`).

## 2026-12-12 — Painel restaurado + ajustes
Painel de gestão restaurado (reverte a remoção). Home sem o quadro fictício "Brigadeiro gourmet", layout centralizado. Site com noindex (meta + X-Robots-Tag), sitemap/llms.txt/mcp.php removidos, robots.txt sem Sitemap. Nova conta admin maxsisinho@souzagourmet.com (hash bcrypt; senha entregue fora do repositório); conta antiga desativada e dados preservados.

## 2026-12-12 (3) — Atualização completa
- **Entrada direta no acesso**: `/` redireciona para `/login` (sem página institucional; chunk `Home-*.js` removido). Tela única com abas **Acesso da equipe** / **Acesso do cliente** (mesma autenticação e permissões de antes).
- **Marca**: nome oficial apenas **SOUZA GOURMET** (login, sidebar, título da aba). Texto "gestão para confeitarias artesanais" removido.
- **Central de Arquivos e Códigos** (`/api/central-arquivos/pagina`, só administrador; menu "Arquivos e códigos"): envio de arquivos e códigos, categorias, busca/filtros, recentes, versões (substituir, restaurar, baixar), exclusão com senha, auditoria. Armazenamento protegido e nunca executado; "Preparar publicação" gera pacote na Central de Atualizações (análise, aprovação, backup, reversão). Migração 011. Doc: `docs/CENTRAL-ARQUIVOS.md`.
