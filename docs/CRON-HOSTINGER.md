# Equipe de IA no Cron do hPanel (Hostinger compartilhada)

Sem Docker e sem SSH. O Cron chama o trabalhador a cada minuto; ele trabalha ~50 s e encerra sozinho.

## Comando para cadastrar (hPanel → Avançado → Cron Jobs)
- Frequência: **a cada minuto** (`* * * * *`)
- Comando (conferido no servidor, ver "Validação" abaixo):

```
/usr/bin/php /home/u972804799/domains/souzagourmet.com/public_html/app/ia/trabalhador.php --duracao=50
```

Não use redirecionamento (`>`): a saída fica disponível no hPanel/API como "última execução do cron".

## Como funciona
1. Cada execução pega a trava MySQL `vdc_ia_proc`. Se a execução anterior ainda roda, a nova encerra na hora (nunca duplica).
2. Ao iniciar, devolve à fila (ou marca como falha após 3 tentativas) tarefas "em execução" de um processo que morreu.
3. A cada 3 s: agenda (monitoramento, supervisão, relatórios), depois fila por prioridade. Reserva atômica da tarefa (`UPDATE ... WHERE status='pendente'`): nenhuma tarefa roda duas vezes.
4. Falha temporária (rede, HTTP 429/5xx da API, deadlock, conexão perdida): volta à fila com espera de 1, 2 e 4 min; máximo 3 tentativas. Chave ausente, orçamento esgotado e erros de lógica não repetem.
5. Nenhuma tarefa nova começa nos últimos 5 s; ao fim, grava a execução em `ia_execucoes`.
6. Chamadas ao modelo: limite de 120 s (`IA_TIMEOUT`) no modo cron.

## Chave da Anthropic (você mesmo coloca; nunca envie a chave em chat)
No hPanel → Gerenciador de Arquivos → `public_html/app/`: copie `chave-ia.exemplo.php` para `chave-ia.php`, troque `COLE_AQUI_A_CHAVE` e salve (permissão 640). A pasta `app/` é bloqueada ao navegador; o arquivo não é enviado em pacotes e a chave nunca aparece em tela, log ou API.
Depois: Monitoramento da Equipe de IA → **Testar conexão com a Anthropic**.
Opcional no mesmo arquivo: `'VDC_URL_INTERNA' => 'https://souzagourmet.com'` (sondagem de disponibilidade), `'IA_TESTES_INTERVALO' => '0'`.

## Tela
`https://souzagourmet.com/api/ia/monitoramento/pagina` (administrador logado). Também há o link na Central de IA.

## Limites da hospedagem
`disable_functions` bloqueia `exec/proc_open/shell_exec`: a bateria de testes isolada e a validação de correções em cópia não rodam aqui (o sistema registra "indisponível", sem alarme falso). Rode os testes localmente antes de publicar.

## Testes executados (ambiente local, MariaDB 10.11, PHP 8.3)
- 5 execuções simultâneas: 1 trabalhou, 4 encerraram em <0,1 s; 8 tarefas, todas com `tentativas=1`.
- Tarefa órfã (`em_execucao` há 10 min): recuperada e concluída; execução órfã marcada `interrompida`.
- Tarefa com `proxima_tentativa_em` futuro: não executada.
- Deadlock simulado (gatilho SQL, errno 1213): tentativa 1 → +1 min, tentativa 2 → +2 min, tentativa 3 → `falhou`; 4ª execução não a reprocessa.
- Modo restrito (`disable_functions` idêntico ao da Hostinger): sem erros, sem alarme falso.
- API `/ia/monitoramento` e página (Playwright): estado, última/próxima execução, filas, agentes, atividade; sem acesso sem login (401); chave nunca presente nas respostas, banco ou logs.
- Script: `tests/cron-trabalhador.sh`.
