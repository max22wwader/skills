#!/usr/bin/env bash
# Testes do trabalhador em modo Cron. Exigem MySQL/MariaDB de TESTE (nunca o de produção) e as extensões do PHP do sistema.
# Uso: VDC_CONFIG=/caminho/config-teste.php ./tests/cron-trabalhador.sh      (config apontando para um banco de teste já instalado)
set -u
cd "$(dirname "$0")/.."
: "${VDC_CONFIG:?defina VDC_CONFIG com o config.php do banco de TESTE}"
SQL() { php -r 'require "app/nucleo.php"; $p = Db::pdo(); foreach (array_slice($argv, 1) as $q) { $s = $p->query($q); if ($s && $s->columnCount()) echo implode("\n", array_map(fn($r) => implode("|", $r), $s->fetchAll(PDO::FETCH_NUM))), "\n"; }' -- "$@"; }
falhas=0
ok() { echo "[OK]    $1"; }
falha() { echo "[FALHA] $1"; falhas=$((falhas + 1)); }
esperar() { [ "$2" = "$3" ] && ok "$1" || falha "$1 (esperado '$3', obtido '$2')"; }

SQL "DELETE FROM ia_tarefas" "DELETE FROM ia_execucoes" "DELETE FROM sistema WHERE chave LIKE 'ia_ag_%'" >/dev/null
CID=$(SQL "SELECT id FROM confeitarias LIMIT 1" | head -1)
[ -n "$CID" ] || { echo "Crie uma confeitaria de teste antes (php app/administrador.php --nova-confeitaria=...)"; exit 2; }

# 1. Tarefas normais, uma tarefa com nova tentativa no futuro e uma órfã (processo que morreu)
SQL "INSERT INTO ia_tarefas (id,confeitaria_id,agente,origem,tipo,titulo,dados,prioridade) SELECT UUID(),'$CID','financeira','admin','analise',CONCAT('Análise ',n),'{}',3 FROM (SELECT 1 n UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6) x" \
    "INSERT INTO ia_tarefas (id,confeitaria_id,agente,origem,tipo,titulo,dados,prioridade,proxima_tentativa_em) VALUES (UUID(),'$CID','financeira','admin','analise','FUTURA','{}',1,UTC_TIMESTAMP()+INTERVAL 1 HOUR)" \
    "INSERT INTO ia_tarefas (id,confeitaria_id,agente,origem,tipo,titulo,dados,status,tentativas,iniciado_em) VALUES (UUID(),'$CID','financeira','admin','analise','ORFA','{}','em_execucao',1,UTC_TIMESTAMP()-INTERVAL 10 MINUTE)" >/dev/null

# 2. Cinco execuções simultâneas (cron sobreposto): só uma pode trabalhar
for i in 1 2 3 4 5; do php app/ia/trabalhador.php --duracao=30 > "/tmp/cron-teste-$i.log" 2>&1 & done
wait
esperar "apenas 1 das 5 execuções simultâneas trabalhou" "$(grep -l 'trabalhador iniciado' /tmp/cron-teste-*.log | wc -l | tr -d ' ')" 1
esperar "4 execuções encerraram na hora sem duplicar" "$(grep -l 'já existe uma execução' /tmp/cron-teste-*.log | wc -l | tr -d ' ')" 4
esperar "nenhuma tarefa executada mais de uma vez" "$(SQL "SELECT COUNT(*) FROM ia_tarefas WHERE tentativas > 1 AND titulo <> 'ORFA'")" 0
esperar "tarefas normais concluídas" "$(SQL "SELECT COUNT(*) FROM ia_tarefas WHERE titulo LIKE 'Análise%' AND status = 'concluida'")" 6
esperar "tarefa órfã recuperada e concluída" "$(SQL "SELECT CONCAT(status,'/',tentativas) FROM ia_tarefas WHERE titulo = 'ORFA'")" "concluida/2"
esperar "tarefa com nova tentativa no futuro não foi executada" "$(SQL "SELECT CONCAT(status,'/',tentativas) FROM ia_tarefas WHERE titulo = 'FUTURA'")" "pendente/0"
esperar "execução registrada (1 em andamento→concluída)" "$(SQL "SELECT COUNT(*) FROM ia_execucoes WHERE status = 'concluida' AND motivo_fim = 'tempo'")" 1
esperar "duração respeitada (até 50 s no Cron real; aqui 30 s)" "$(SQL "SELECT IF(TIMESTAMPDIFF(SECOND, iniciado_em, finalizado_em) BETWEEN 25 AND 40, 'ok', 'fora')  FROM ia_execucoes ORDER BY id DESC LIMIT 1")" ok

# Repetição por falha temporária (1, 2 e 4 min, até 3 tentativas): testada à parte com um gatilho SQL que simula deadlock
# (ver docs/CRON-HOSTINGER.md, seção "Testes executados"). Não faz parte deste script para não exigir permissão de gatilho no banco.

[ "$falhas" -eq 0 ] && { echo "TODOS OS TESTES PASSARAM"; exit 0; } || { echo "$falhas FALHA(S)"; exit 1; }
