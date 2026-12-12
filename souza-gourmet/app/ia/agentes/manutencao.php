<?php
/**
 * IA DE MANUTENÇÃO — monitoramento contínuo (24 h, sem depender de ninguém logado) e preparação de correções.
 * Monitoramento: disponibilidade da aplicação e da API, latência, banco, recursos (disco, memória, carga),
 * lentidão, erros do servidor e da interface, serviços em segundo plano e configuração de segurança.
 * Correções: com o modelo de IA configurado, propõe a alteração, aplica numa CÓPIA da versão e roda a bateria
 * de testes nessa cópia (ambiente de testes). Nunca publica: a publicação passa pela Central de Atualizações.
 */
declare(strict_types=1);

/** Arquivos que nenhuma IA pode alterar (segurança, permissões e a própria equipe de IA). */
const IA_ARQUIVOS_PROTEGIDOS = ['app/auth.php', 'app/nucleo.php', 'app/http.php', 'app/backup.php', 'app/migracoes.php', 'api/index.php', 'index.php'];
function iaArquivoProtegido(string $rel): bool {
  return in_array($rel, IA_ARQUIVOS_PROTEGIDOS, true) || str_starts_with($rel, 'app/ia/') || str_starts_with($rel, 'app/migracoes/') || str_starts_with($rel, 'app/modulos/backups');
}

function iaMetrica(string $tipo, float $valor, ?string $det = null): void {
  Db::exec('INSERT INTO ia_metricas (tipo, valor, detalhe) VALUES (:t, :v, :d)', ['t' => $tipo, 'v' => $valor, 'd' => $det]);
}

function iaHttp(string $url, int $timeout = 10): array {
  $ch = curl_init($url);
  // "Host: localhost" só na rede interna do Docker; em hospedagem compartilhada a requisição vai ao domínio real
  $cab = str_starts_with($url, 'http://app') ? ['Host: localhost', 'User-Agent: vdc-ia-monitor'] : ['User-Agent: vdc-ia-monitor'];
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_PROXY => '', CURLOPT_HTTPHEADER => $cab]);
  $t0 = microtime(true); $b = curl_exec($ch);
  $r = ['status' => (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE), 'ms' => round((microtime(true) - $t0) * 1000, 1), 'corpo' => is_string($b) ? $b : '', 'erro' => curl_error($ch)];
  curl_close($ch);
  return $r;
}

/** Um ciclo de monitoramento (a cada minuto). Devolve os alertas novos. */
function iaMonitorar(): array {
  $alertas = [];
  $alerta = function (string $tipo, string $msg, string $nivel = 'alerta') use (&$alertas) {
    $id = iaRegistrarErro('monitor', $msg, null, $tipo, $nivel);
    $alertas[] = ['tipo' => $tipo, 'mensagem' => $msg, 'erro_id' => $id];
  };
  // Disponibilidade da aplicação (de dentro da rede, como um visitante)
  // Endereço da própria aplicação: VDC_URL_INTERNA; senão o app_url do config.php; senão a rede do Docker (http://app) se houver Docker.
  // Sem nenhum dos três (cron em hospedagem compartilhada sem app_url), a sondagem HTTP é pulada em vez de gerar falso alarme.
  $base = rtrim(IA::env('VDC_URL_INTERNA', (string)((config()['app_url'] ?? '') ?: (is_file('/.dockerenv') ? 'http://app' : ''))), '/');
  if ($base !== '') {
    $s = iaHttp("$base/api/saude");
    iaMetrica('disponibilidade', $s['status'] === 200 ? 1 : 0, (string)$s['status']);
    iaMetrica('latencia_api_ms', $s['ms']);
    if ($s['status'] !== 200) $alerta('disponibilidade', "Aplicação indisponível: /api/saude respondeu HTTP {$s['status']} {$s['erro']}", 'critico');
    elseif ($s['ms'] > 1500) $alerta('lentidao', "API lenta: /api/saude levou {$s['ms']} ms.");
    $p = iaHttp("$base/");
    if ($s['status'] === 200 && ($p['status'] !== 200 || !str_contains($p['corpo'], 'id="root"'))) $alerta('interface', "Página inicial não carregou o aplicativo (HTTP {$p['status']}).", 'critico');
  }

  // Banco de dados
  $t0 = microtime(true);
  try {
    Db::valor('SELECT 1');
    $ms = round((microtime(true) - $t0) * 1000, 1);
    iaMetrica('latencia_banco_ms', $ms);
    if ($ms > 500) $alerta('banco', "Banco de dados lento: consulta simples em $ms ms.");
    $con = Db::um("SHOW GLOBAL STATUS LIKE 'Threads_connected'");
    $max = Db::um("SHOW VARIABLES LIKE 'max_connections'");
    if ($con && $max) { iaMetrica('conexoes_banco', (float)$con['Value']); if ((float)$con['Value'] > 0.8 * (float)$max['Value']) $alerta('banco', "Conexões do banco perto do limite ({$con['Value']} de {$max['Value']})."); }
    $tam = (float)Db::valor('SELECT COALESCE(SUM(data_length + index_length),0) FROM information_schema.tables WHERE table_schema = DATABASE()');
    iaMetrica('tamanho_banco_mb', round($tam / 1048576, 1));
    if (versaoAtualBanco(Db::pdo()) < versaoMaisRecente()) $alerta('banco', 'Há migrações do banco pendentes.');
  } catch (Throwable $e) { $alerta('banco', 'Banco de dados com erro: ' . $e->getMessage(), 'critico'); }

  // Recursos do servidor
  foreach (['/var/www/backups' => 'backups', '/var/www/storage/uploads' => 'arquivos', sys_get_temp_dir() => 'temporarios'] as $dir => $nome) {
    if (!is_dir($dir)) continue;
    $livre = @disk_free_space($dir); $total = @disk_total_space($dir);
    if ($livre && $total) { $pct = $livre / $total; iaMetrica('disco_livre_' . $nome, round($pct * 100, 1)); if ($pct < 0.1) $alerta('disco', sprintf('Pouco espaço em disco (%s): %.1f%% livre.', $nome, $pct * 100), $pct < 0.03 ? 'critico' : 'alerta'); }
  }
  if (function_exists('sys_getloadavg') && ($l = sys_getloadavg())) { $cpus = max(1, function_exists('shell_exec') ? ((int)@shell_exec('nproc') ?: 1) : 1); iaMetrica('carga_cpu', round($l[0] / $cpus, 2)); if ($l[0] / $cpus > 2) $alerta('cpu', sprintf('Processador sobrecarregado (carga %.2f por núcleo).', $l[0] / $cpus)); }
  if (is_readable('/proc/meminfo') && preg_match('/MemTotal:\s+(\d+).*?MemAvailable:\s+(\d+)/s', (string)file_get_contents('/proc/meminfo'), $mm)) {
    $pct = $mm[2] / $mm[1]; iaMetrica('memoria_livre', round($pct * 100, 1));
    if ($pct < 0.1) $alerta('memoria', sprintf('Pouca memória livre: %.1f%%.', $pct * 100));
  }

  // Serviços em segundo plano (últimos sinais)
  try {
    $atu = Db::valor("SELECT valor FROM plataforma_estado WHERE chave = 'trabalhador_visto'");
    if ($atu && strtotime($atu . ' UTC') < time() - 300) $alerta('servicos', 'O serviço "atualizador" não dá sinal há mais de 5 minutos.');
  } catch (Throwable) {}
  $bk = Db::um("SELECT max(iniciado_em) ultimo FROM backups WHERE status IN ('verificado','integro')");
  if (!$bk || !$bk['ultimo'] || strtotime((string)$bk['ultimo']) < time() - 8 * 86400) $alerta('backup', 'Nenhum backup verificado nos últimos 8 dias.');

  // Erros novos (servidor e interface) nos últimos 5 minutos
  $novos = Db::todos("SELECT origem, count(*) n, SUM(ocorrencias) oc FROM ia_erros WHERE ultimo_em > UTC_TIMESTAMP() - INTERVAL 5 MINUTE AND origem IN ('backend','frontend') GROUP BY origem");
  foreach ($novos as $n) iaMetrica('erros_' . $n['origem'], (float)$n['oc']);
  $lentas = (int)Db::valor("SELECT count(*) FROM ia_metricas WHERE tipo = 'requisicao_lenta' AND criado_em > UTC_TIMESTAMP() - INTERVAL 5 MINUTE");
  if ($lentas >= 10) $alerta('lentidao', "$lentas requisições lentas (> 2 s) nos últimos 5 minutos.");

  // Limpeza: métricas com mais de 30 dias
  Db::exec('DELETE FROM ia_metricas WHERE criado_em < UTC_TIMESTAMP() - INTERVAL 30 DAY LIMIT 5000');
  return $alertas;
}

/** Verificação de configuração e segurança (vulnerabilidades comuns de instalação). */
function iaVerificarSeguranca(): array {
  $r = [];
  $add = fn(bool $ok, string $item, string $det) => $r[] = ['ok' => $ok, 'item' => $item, 'detalhe' => $det];
  $add(producao(), 'Ambiente de produção', producao() ? 'APP_AMBIENTE=producao' : 'O sistema não está em modo de produção: links de teste podem aparecer.');
  $url = (string)(config()['app_url'] ?? '');
  $add(str_starts_with($url, 'https://'), 'HTTPS no endereço público', $url !== '' ? $url : 'APP_URL não definido');
  $add(!is_writable(dirname(RAIZ_APP)), 'Código somente leitura para o servidor', is_writable(dirname(RAIZ_APP)) ? 'O processo pode gravar na pasta do código.' : 'ok');
  $add(!ini_get('display_errors') || PHP_SAPI === 'cli', 'Erros não exibidos na tela', 'display_errors desligado');
  $add(IA::chave() === '' || !str_contains((string)@file_get_contents(RAIZ_APP . '/../index.php'), IA::chave()), 'Chave da IA fora do código', 'lida do ambiente do servidor');
  try { $n = (int)Db::valor('SELECT count(*) FROM plataforma_administradores'); $add($n > 0, 'Administrador da plataforma definido', "$n administrador(es)"); } catch (Throwable) {}
  $semUso = (int)Db::valor("SELECT count(*) FROM usuarios WHERE papel = 'admin' AND ativo = 1 AND (ultimo_acesso IS NULL OR ultimo_acesso < UTC_TIMESTAMP() - INTERVAL 180 DAY)");
  $add($semUso === 0, 'Contas de administrador inativas', $semUso ? "$semUso conta(s) de administrador sem acesso há mais de 180 dias: desative se não forem usadas." : 'nenhuma');
  $tent = (int)Db::valor("SELECT count(*) FROM tentativas_acesso WHERE n >= 5 AND ate > UTC_TIMESTAMP()");
  $add($tent < 20, 'Tentativas de login bloqueadas', "$tent bloqueio(s) ativo(s) por excesso de tentativas" . ($tent >= 20 ? ' — possível ataque de força bruta' : ''));
  return $r;
}

/** Tarefa "verificar_modulos": monitoramento + segurança + erros abertos, num relatório técnico. */
function iaManutVerificar(array $t, array $d): array {
  if (!iaPode(IA_PLATAFORMA, 'manutencao', 'monitorar')) return ['status' => 'falhou', 'resumo' => 'Monitoramento desligado pelo administrador.'];
  $alertas = iaMonitorar();
  $seg = iaVerificarSeguranca();
  $erros = Db::todos("SELECT id, origem, nivel, mensagem, rota, ocorrencias, ultimo_em, status FROM ia_erros WHERE status IN ('novo','reaberto','em_analise') ORDER BY ultimo_em DESC LIMIT 30");
  $falhasSeg = array_values(array_filter($seg, fn($x) => !$x['ok']));
  iaLog(IA_PLATAFORMA, 'manutencao', 'verificacao', count($alertas) . ' alerta(s), ' . count($erros) . ' erro(s) aberto(s), ' . count($falhasSeg) . ' ponto(s) de segurança a revisar.', $t['id'], true);
  return ['status' => 'aguardando_auditoria', 'resumo' => count($alertas) . ' alerta(s) agora, ' . count($erros) . ' erro(s) em aberto, ' . count($falhasSeg) . ' ponto(s) de segurança a revisar.',
    'resultado' => ['alertas' => $alertas, 'seguranca' => $seg, 'erros_abertos' => $erros]];
}

/**
 * Tarefa "analisar_erro": diagnóstico e, com IA configurada, uma correção validada no ambiente de testes.
 * Resultado sempre passa pela auditora; publicar exige pacote assinado pela Central de Atualizações.
 */
function iaManutAnalisarErro(array $t, array $d): array {
  $erro = Db::um('SELECT * FROM ia_erros WHERE id = :id', ['id' => $d['erro_id'] ?? '']);
  if (!$erro) return ['status' => 'cancelada', 'resumo' => 'Erro não encontrado.'];
  Db::exec("UPDATE ia_erros SET status = 'em_analise', tarefa_id = :t WHERE id = :id", ['t' => $t['id'], 'id' => $erro['id']]);
  $diag = ['erro' => $erro, 'arquivos_relacionados' => []];
  $raiz = dirname(RAIZ_APP);
  if (preg_match_all('#/(?:app|api)/[A-Za-z0-9_/.-]+\.php#', (string)$erro['contexto'] . ' ' . $erro['mensagem'], $mm)) {
    foreach (array_unique($mm[0]) as $p) { $rel = ltrim(preg_replace('#^.*?/((?:app|api)/)#', '$1', $p), '/'); if (is_file("$raiz/$rel")) $diag['arquivos_relacionados'][] = $rel; }
  }
  if (!iaPode(IA_PLATAFORMA, 'manutencao', 'preparar_correcoes') || !IA::configurada()) {
    $motivo = !IA::configurada() ? IA::situacao()['mensagem'] : 'Permissão "preparar correções" desligada.';
    iaLog(IA_PLATAFORMA, 'manutencao', 'diagnostico', "Erro analisado sem correção automática: $motivo", $t['id']);
    return ['status' => 'aguardando_auditoria', 'resumo' => 'Diagnóstico registrado; correção automática não preparada (' . $motivo . ').', 'resultado' => $diag + ['correcao' => null]];
  }
  $arquivos = [];
  foreach (array_slice($diag['arquivos_relacionados'], 0, 3) as $rel) if (!iaArquivoProtegido($rel)) $arquivos[$rel] = (string)file_get_contents("$raiz/$rel");
  if (!$arquivos) return ['status' => 'aguardando_auditoria', 'resumo' => 'Diagnóstico registrado; o erro está em arquivo protegido ou sem arquivo identificado — precisa de um desenvolvedor.', 'resultado' => $diag + ['correcao' => null]];
  try {
    $r = IA::chamar(['system' => 'Você é a IA de Manutenção de um sistema PHP 8.3 (sem frameworks). Recebe um erro e os arquivos envolvidos. Proponha a MENOR correção possível, sem mudar comportamento além do necessário, sem remover funcionalidades e sem tocar em autenticação, permissões ou segurança. Responda SOMENTE com JSON: {"explicacao": "causa e correção em português", "arquivos": {"caminho/relativo.php": "conteúdo COMPLETO do arquivo corrigido"}}. Se não for possível corrigir com segurança, responda {"explicacao": "motivo", "arquivos": {}}.',
      'messages' => [['role' => 'user', 'content' => json_encode(['erro' => $erro['mensagem'], 'contexto' => $erro['contexto'], 'rota' => $erro['rota'], 'arquivos' => $arquivos], JSON_UNESCAPED_UNICODE)]],
      'max_tokens' => 32000, 'effort' => 'high'], IA_PLATAFORMA, 'manutencao', $t['id']);
  } catch (IAErro|IAOrcamentoEsgotado $e) { return ['status' => 'falhou', 'resumo' => 'IA indisponível: ' . $e->getMessage()]; }
  $j = json_decode(trim(preg_replace('/^```(json)?|```$/m', '', IA::texto($r))), true);
  $prop = is_array($j['arquivos'] ?? null) ? $j['arquivos'] : [];
  foreach (array_keys($prop) as $rel) if (!isset($arquivos[$rel]) || iaArquivoProtegido((string)$rel)) unset($prop[$rel]); // só os arquivos enviados e não protegidos
  $correcaoId = uuid();
  $val = $prop ? iaManutValidarCorrecao($prop) : ['ok' => false, 'detalhe' => 'A IA não propôs alteração.'];
  Db::exec('INSERT INTO ia_correcoes (id, erro_id, tarefa_id, explicacao, arquivos, status, validacao) VALUES (:id,:e,:t,:x,:a,:s,:v)',
    ['id' => $correcaoId, 'e' => $erro['id'], 't' => $t['id'], 'x' => (string)($j['explicacao'] ?? ''), 'a' => json_encode($prop, JSON_UNESCAPED_UNICODE), 's' => $val['ok'] ? 'validada' : 'reprovada', 'v' => json_encode($val, JSON_UNESCAPED_UNICODE)]);
  iaLog(IA_PLATAFORMA, 'manutencao', 'correcao_preparada', ($val['ok'] ? 'Correção validada no ambiente de testes: ' : 'Correção NÃO passou na validação: ') . $val['detalhe'], $t['id'], true);
  return ['status' => 'aguardando_auditoria', 'resumo' => $val['ok'] ? 'Correção preparada e validada no ambiente de testes.' : 'Correção preparada, mas reprovada na validação.', 'resultado' => $diag + ['correcao_id' => $correcaoId, 'explicacao' => $j['explicacao'] ?? '', 'arquivos' => array_keys($prop), 'validacao' => $val]];
}

/** Aplica a correção numa CÓPIA da versão ativa, confere a sintaxe e roda a bateria de testes nela. */
function iaManutValidarCorrecao(array $arquivos): array {
  $raiz = dirname(RAIZ_APP);
  $copia = sys_get_temp_dir() . '/vdc-ia-correcao-' . bin2hex(random_bytes(4));
  $out = []; $cod = 0;
  if (!function_exists('exec')) return ['ok' => false, 'detalhe' => 'Esta hospedagem bloqueia a execução de comandos (exec); a validação de correções em cópia isolada não está disponível aqui.'];
  exec('cp -a ' . escapeshellarg($raiz) . ' ' . escapeshellarg($copia) . ' 2>&1', $out, $cod);
  if ($cod !== 0) return ['ok' => false, 'detalhe' => 'Não foi possível copiar a versão para o ambiente de testes.'];
  try {
    foreach ($arquivos as $rel => $conteudo) {
      if (!preg_match('#^(app|api)/[A-Za-z0-9_/.-]+\.php$#', (string)$rel) || str_contains((string)$rel, '..')) return ['ok' => false, 'detalhe' => "Caminho recusado: $rel"];
      @chmod($copia . '/' . dirname($rel), 0700);
      file_put_contents($copia . '/' . $rel, (string)$conteudo);
      $o = []; exec(escapeshellarg(PHP_BINARY) . ' -l ' . escapeshellarg($copia . '/' . $rel) . ' 2>&1', $o, $c);
      if ($c !== 0) return ['ok' => false, 'detalhe' => "Erro de sintaxe em $rel: " . implode(' ', $o)];
    }
    $res = iaTestesExecutar($copia);
    $f = array_values(array_filter($res, fn($r) => !$r['ok']));
    return ['ok' => !$f, 'detalhe' => (count($res) - count($f)) . ' de ' . count($res) . ' testes OK na cópia corrigida' . ($f ? ': ' . implode(' | ', array_map(fn($x) => $x['nome'], $f)) : ''), 'testes' => $res];
  } finally { exec('rm -rf ' . escapeshellarg($copia)); }
}
