# Remoção da área de gestão — relatório (2026-12-12)
Restou **somente a área do cliente**. Backup prévio: `dist/Souza-Gourmet-BACKUP-ANTES-REMOCAO-GESTAO.zip` (+ tag git `backup-pre-remocao-gestao`, local).

## Removido (aplicação)
- **Telas** (63 arquivos em `assets/`): painel, PDV, pedidos, produtos, cardápio, fichas, estoque, compras, produção, financeiro, clientes, marketing, relatórios, metas, escola, ponto, equipe, administração, auditoria, IA, backups, central de segurança, aparência, configurações, loja-admin, atendimento da equipe, onboarding; menu lateral/alertas; botão "Entrar", "Entrar no painel", aba "Equipe" do login, `/login` (redireciona p/ `/cliente`), cadastro de administrador.
- **Backend**: módulos recursos, operacao, comercial, analise, inteligencia (rotas), equipe, vendas, financeiro_completo, backups (rotas), ia + `app/ia/`, aparencia, central_seguranca, posts + `app/posts/`, atualizacoes (Central) + `app/paginas/`, extensões; rotas `/usuarios*`, `/auth/registrar`, `/atendimentos*` (equipe), `/loja-admin/*`, `/pedidos/{id}/confirmar-pagamento`, `/arquivos*`; `app/administrador.php`.
- **Login** só aceita contas de cliente; sessões antigas de equipe deixam de valer (401). Rotas de gestão respondem 404.
- Cron do trabalhador de IA removido; relatório automático semanal deixa de rodar (agendador mantém só retenção de segurança e backup).

## Mantido
- Home (identidade visual) só com "Sou cliente"; login/cadastro/recuperação/redefinição de senha de cliente; loja (cardápio, novidades, sacola, pedidos, cancelamento, histórico, recados, atendimento, conta, exportar/excluir dados); privacidade; webhook de pagamento; `/saude`, `/versao`.
- Código de apoio dos pedidos (`pedidos_cliente.php`, `arquivos.php`), `backup.php`, `seguranca.php`, migrações, `schema.sql`, `config.php`.
- **Todos os dados**: nenhuma tabela, registro, pedido, cadastro ou financeiro foi apagado; domínio/DNS/e-mail/hospedagem intactos.

## Consequências
Sem interface para a equipe: produtos, cardápio do dia, horários, pedidos recebidos e atendimentos não podem mais ser geridos pela aplicação (dados ficam no banco). Reversão: restaurar o ZIP de backup.
