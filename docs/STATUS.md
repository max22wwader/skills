# Status do Souza Gourmet

## Funcionalidades
- Produção (souzagourmet.com, Hostinger hospedagem compartilhada): PHP + MySQL, front React/Vite já compilado. Módulos em app/modulos (ia, loja, vendas, operacao, equipe, backups, central_seguranca etc.).
- Equipe de IA existe: app/ia/{nucleo,provedor,trabalhador}.php.

## Problemas confirmados (diagnóstico somente leitura, nada alterado)
1. "IA não configurada": app/ia/provedor.php lê IA_ANTHROPIC_CHAVE de variável de ambiente, config.php ('ia' => [...]) ou arquivo *_FILE. Em hospedagem compartilhada não há .env/Docker; a mensagem é fixa para Docker. A chave não pode ser lida nem inventada.
2. "Serviço da equipe de IA parado": app/ia/trabalhador.php é um processo contínuo CLI pensado para o container Docker "ia". A Hostinger compartilhada não tem docker compose, então nada o executa. Sinal de vida = linha 'ia_trabalhador' na tabela sistema.

## Pendências (bloqueios)
- Código-fonte completo do projeto (inclui fonte React e docker-compose.yml) não está neste repositório.
- Sem SSH/shell/cron na Hostinger via conector: não há como rodar testes nem manter o trabalhador ativo.
- Chave Anthropic: precisa ser fornecida pelo administrador.

## Última atualização
- 2026-12-12 — diagnóstico (Fase 1). Nenhuma alteração em produção.

## Cron do hPanel (2026-12-12)
- Cron ativo (a cada minuto): `/usr/bin/php /home/u972804799/domains/souzagourmet.com/public_html/app/ia/trabalhador.php --duracao=50`
- Validado em produção: execução real às 14:31 (tarefas processadas, encerra em ~50 s), 14:32 iniciou nova execução sem sobreposição.
- Pendente: chave Anthropic (`app/chave-ia.php`, criada pelo usuário); Central de Manutenção; ZIP final.
