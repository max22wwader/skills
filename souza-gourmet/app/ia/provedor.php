<?php
/**
 * Integração com o modelo de IA (Claude, da Anthropic) pela Messages API, em HTTPS direto (curl).
 * O projeto não usa Composer (instala no XAMPP e no Docker sem dependências), por isso não usa o SDK oficial.
 *
 * Configuração (nunca na tela, no navegador, em logs ou no banco). Ordem de busca:
 *   1. variável de ambiente do servidor (Docker/.env);
 *   2. 'ia' => [...] no app/config.php;
 *   3. app/chave-ia.php (hospedagem compartilhada, sem .env: arquivo pequeno só com a chave; ver chave-ia.exemplo.php).
 * Variáveis:
 *   IA_ANTHROPIC_CHAVE (ou ANTHROPIC_API_KEY)   chave da API
 *   IA_MODELO                                   modelo padrão (padrão: claude-opus-5-5)
 *   IA_URL                                      endereço da API (padrão: https://api.anthropic.com)
 *   IA_ORCAMENTO_MENSAL_USD                     teto de gasto por confeitaria no mês (padrão: 20)
 *   IA_TIMEOUT                                  segundos máximos por chamada (padrão 300; o modo cron usa até 120)
 * Sem chave, nenhuma chamada é feita e a Central informa "IA não configurada" — nada é simulado.
 */
declare(strict_types=1);

const IA_VERSAO_API = '2026-10-21';
const IA_MODELO_PADRAO = 'claude-opus-5-5';
/** Preços por milhão de tokens (US$): entrada, saída, leitura de cache. Escrita de cache = 1,25 × entrada. */
const IA_PRECOS = [
  'claude-opus-5-5' => [4.00, 20.00, 0.20],
  'claude-sonnet-5-5' => [2.00, 10.00, 0.10],
  'claude-haiku-5-5' => [0.10, 0.50, 0.01],
];
const IA_MODELOS_COM_FALLBACK = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-fable-5-2'];

final class IAErro extends RuntimeException {}
final class IANaoConfigurada extends RuntimeException {}
final class IAOrcamentoEsgotado extends RuntimeException {}

final class IA {
  public static function env(string $n, string $padrao = ''): string {
    $v = getenv($n);
    if ($v !== false && $v !== '') return $v;
    // XAMPP (sem variáveis de ambiente): config.php pode ter 'ia' => ['IA_ANTHROPIC_CHAVE' => '...', ...]
    try { $c = config()['ia'] ?? []; } catch (Throwable) { $c = []; }
    if (is_array($c) && isset($c[$n]) && (string)$c[$n] !== '') return (string)$c[$n];
    // Hospedagem compartilhada: app/chave-ia.php devolve ['IA_ANTHROPIC_CHAVE' => '...'] (bloqueado ao navegador pela pasta app/)
    static $arq = null;
    if ($arq === null) { $f = dirname(__DIR__) . '/chave-ia.php'; $arq = is_file($f) ? (@include $f) : []; if (!is_array($arq)) $arq = []; }
    if (isset($arq[$n]) && is_string($arq[$n]) && trim($arq[$n]) !== '' && !str_starts_with(trim($arq[$n]), 'COLE_AQUI')) return trim($arq[$n]);
    $f = getenv($n . '_FILE');
    return ($f !== false && $f !== '' && is_readable($f)) ? trim((string)file_get_contents($f)) : $padrao;
  }
  public static function chave(): string { return self::env('IA_ANTHROPIC_CHAVE', self::env('ANTHROPIC_API_KEY')); }
  public static function configurada(): bool { return self::chave() !== ''; }
  public static function modeloPadrao(): string { return self::env('IA_MODELO', IA_MODELO_PADRAO); }
  public static function orcamentoPadrao(): float { return (float)self::env('IA_ORCAMENTO_MENSAL_USD', '20'); }

  /**
   * Situação da integração para a tela. A chave fica só no serviço da equipe de IA (container "ia"); o servidor web
   * não precisa dela: o serviço informa a cada ciclo se tem chave e qual modelo usa (nunca a chave em si).
   */
  public static function situacao(): array {
    $conf = self::configurada(); $modelo = self::modeloPadrao();
    if (!$conf && PHP_SAPI !== 'cli') {
      $v = (string)(Db::valor("SELECT valor FROM sistema WHERE chave = 'ia_modelo'") ?? '');
      [$tem, $mod, $quando] = array_pad(explode('|', $v), 3, '');
      if ($tem === '1' && $quando && strtotime($quando . ' UTC') > time() - 600) { $conf = true; $modelo = $mod ?: $modelo; }
    }
    return ['configurada' => $conf, 'provedor' => 'Anthropic (Claude)', 'modelo_padrao' => $modelo,
      'mensagem' => $conf ? 'Integração com o modelo de IA ativa.' :
        'IA não configurada: a chave da Anthropic (IA_ANTHROPIC_CHAVE) não foi encontrada no servidor. Em hospedagem compartilhada, crie o arquivo app/chave-ia.php (modelo: app/chave-ia.exemplo.php); em Docker, defina-a no .env e reinicie. A chave nunca é exibida no navegador. Sem ela, as verificações automáticas continuam, mas nenhuma análise, resposta ou interpretação por IA é feita.'];
  }

  /**
   * Testa a chave e a conectividade com a API da Anthropic (consulta a lista de modelos: não gera texto, não gasta tokens).
   * Nunca devolve nem registra a chave; mensagens de erro da API são encurtadas.
   */
  public static function testarConexao(): array {
    $chave = self::chave();
    if ($chave === '') return ['ok' => false, 'etapa' => 'configuracao', 'mensagem' => self::situacao()['mensagem']];
    $url = rtrim(self::env('IA_URL', 'https://api.anthropic.com'), '/') . '/v1/models?limit=1';
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_CONNECTTIMEOUT => 8,
      CURLOPT_HTTPHEADER => ['x-api-key: ' . $chave, 'anthropic-version: ' . IA_VERSAO_API]]);
    $t0 = microtime(true);
    $bruto = curl_exec($ch);
    $st = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $erro = curl_error($ch);
    curl_close($ch);
    $ms = (int)round((microtime(true) - $t0) * 1000);
    if ($bruto === false) return ['ok' => false, 'etapa' => 'conexao', 'ms' => $ms, 'mensagem' => 'Sem conexão com a API da Anthropic: ' . mb_substr(str_replace($chave, '***', $erro), 0, 200)];
    if ($st === 401 || $st === 403) return ['ok' => false, 'etapa' => 'chave', 'http' => $st, 'ms' => $ms, 'mensagem' => 'A API recusou a chave (HTTP ' . $st . '). Confira o valor de IA_ANTHROPIC_CHAVE.'];
    if ($st !== 200) return ['ok' => false, 'etapa' => 'api', 'http' => $st, 'ms' => $ms, 'mensagem' => 'A API respondeu HTTP ' . $st . '.'];
    return ['ok' => true, 'etapa' => 'ok', 'http' => 200, 'ms' => $ms, 'mensagem' => 'Conexão e chave válidas.'];
  }

  /** Gasto no mês corrente (US$) da confeitaria ('*' = plataforma). */
  public static function gastoMes(string $cid): float {
    return (float)Db::valor("SELECT COALESCE(SUM(custo_usd),0) FROM ia_uso WHERE confeitaria_id = :c AND criado_em >= :d", ['c' => $cid, 'd' => gmdate('Y-m-01 00:00:00')]);
  }

  /**
   * Uma chamada à Messages API. $p: system (string), messages, tools (opcional), max_tokens, effort, model.
   * Registra uso e custo. Lança IANaoConfigurada / IAOrcamentoEsgotado / IAErro.
   */
  public static function chamar(array $p, string $cid, string $agente, ?string $tarefaId = null): array {
    $chave = self::chave();
    if ($chave === '') throw new IANaoConfigurada(self::situacao()['mensagem']);
    $limite = (float)(Db::valor('SELECT orcamento_mensal_usd FROM ia_agentes WHERE confeitaria_id = :c AND agente = :a', ['c' => $cid, 'a' => 'gerente']) ?? self::orcamentoPadrao());
    if ($limite > 0 && self::gastoMes($cid) >= $limite) throw new IAOrcamentoEsgotado(sprintf('Orçamento mensal de IA atingido (US$ %.2f). Aumente o limite na Central de IA ou aguarde o próximo mês.', $limite));

    $modelo = $p['model'] ?? self::modeloPadrao();
    $corpo = [
      'model' => $modelo,
      'max_tokens' => $p['max_tokens'] ?? 16000,
      // Instruções fixas primeiro e marcadas para cache (economia: a parte repetida custa 5% nas chamadas seguintes)
      'system' => [['type' => 'text', 'text' => $p['system'], 'cache_control' => ['type' => 'ephemeral']]],
      'messages' => $p['messages'],
      'output_config' => ['effort' => $p['effort'] ?? 'low'],
    ];
    if (!empty($p['tools'])) $corpo['tools'] = $p['tools'];
    $cab = ['Content-Type: application/json', 'x-api-key: ' . $chave, 'anthropic-version: ' . IA_VERSAO_API];
    if (in_array($modelo, IA_MODELOS_COM_FALLBACK, true)) {
      // Se o filtro de segurança recusar, a própria API repete a chamada num modelo alternativo
      $corpo['fallbacks'] = 'default';
      $cab[] = 'anthropic-beta: server-side-fallback-2026-07-01';
    }
    $url = rtrim(self::env('IA_URL', 'https://api.anthropic.com'), '/') . '/v1/messages';
    $json = json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    $tentativa = 0;
    while (true) {
      $tentativa++;
      $ch = curl_init($url);
      $cabResp = [];
      curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $json, CURLOPT_HTTPHEADER => $cab, CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => max(20, (int)self::env('IA_TIMEOUT', '300')), CURLOPT_CONNECTTIMEOUT => 15,
        CURLOPT_HEADERFUNCTION => function ($c, $l) use (&$cabResp) { $p = explode(':', $l, 2); if (count($p) === 2) $cabResp[strtolower(trim($p[0]))] = trim($p[1]); return strlen($l); }]);
      $bruto = curl_exec($ch);
      $st = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
      $erroRede = curl_error($ch);
      curl_close($ch);
      $r = is_string($bruto) ? json_decode($bruto, true) : null;
      // 429 (limite), 500/529 (sobrecarga) e falhas de rede: até 2 novas tentativas, respeitando retry-after
      if (($bruto === false || $st === 429 || $st >= 500) && $tentativa <= 2) { sleep(min(30, max(1, (int)($cabResp['retry-after'] ?? 2 ** $tentativa)))); continue; }
      if ($bruto === false) { self::registrarUso($cid, $agente, $modelo, [], $tarefaId, false); throw new IAErro('Sem conexão com o provedor de IA: ' . $erroRede); }
      if ($st !== 200 || !is_array($r)) {
        self::registrarUso($cid, $agente, $modelo, [], $tarefaId, false);
        $msg = is_array($r) ? ($r['error']['message'] ?? 'erro desconhecido') : 'resposta inválida';
        if ($st === 401 || $st === 403) $msg = 'chave da API recusada (confira IA_ANTHROPIC_CHAVE): ' . $msg;
        throw new IAErro("Provedor de IA respondeu HTTP $st: $msg");
      }
      break;
    }
    self::registrarUso($cid, $agente, (string)($r['model'] ?? $modelo), $r['usage'] ?? [], $tarefaId, true);
    if (($r['stop_reason'] ?? '') === 'refusal') throw new IAErro('O modelo recusou a solicitação (filtro de segurança).');
    return $r;
  }

  private static function registrarUso(string $cid, string $agente, string $modelo, array $u, ?string $tarefaId, bool $ok): void {
    $pr = IA_PRECOS[$modelo] ?? IA_PRECOS[IA_MODELO_PADRAO];
    $in = (int)($u['input_tokens'] ?? 0); $out = (int)($u['output_tokens'] ?? 0);
    $cr = (int)($u['cache_read_input_tokens'] ?? 0); $cw = (int)($u['cache_creation_input_tokens'] ?? 0);
    $custo = ($in * $pr[0] + $out * $pr[1] + $cr * $pr[2] + $cw * $pr[0] * 1.25) / 1e6;
    try {
      Db::exec('INSERT INTO ia_uso (confeitaria_id, agente, modelo, tokens_entrada, tokens_saida, tokens_cache_leitura, tokens_cache_escrita, custo_usd, tarefa_id, sucesso) VALUES (:c,:a,:m,:i,:o,:cr,:cw,:v,:t,:s)',
        ['c' => $cid, 'a' => $agente, 'm' => $modelo, 'i' => $in, 'o' => $out, 'cr' => $cr, 'cw' => $cw, 'v' => round($custo, 6), 't' => $tarefaId, 's' => $ok]);
    } catch (Throwable $e) { error_log('[ia] uso não registrado: ' . $e->getMessage()); }
  }

  /** Texto final da resposta (blocos de texto). */
  public static function texto(array $r): string {
    $t = '';
    foreach ($r['content'] ?? [] as $b) if (($b['type'] ?? '') === 'text') $t .= $b['text'];
    return trim($t);
  }

  /**
   * Conversa com ferramentas (o modelo consulta dados reais do sistema chamando funções do próprio programa).
   * $ferramentas: nome => ['descricao' => ..., 'parametros' => [nome => [tipo, descricao]], 'executar' => callable(array): mixed]
   * Todas as ferramentas oferecidas aqui são de CONSULTA ou geram RASCUNHO — a IA nunca recebe ferramenta que pague,
   * apague ou altere permissões. Devolve ['texto' => ..., 'chamadas' => [...]].
   */
  public static function comFerramentas(string $system, string $pedido, array $ferramentas, string $cid, string $agente, ?string $tarefaId = null, string $effort = 'low', int $maxVoltas = 8): array {
    $tools = [];
    foreach ($ferramentas as $nome => $f) {
      $props = []; $req = [];
      foreach ($f['parametros'] ?? [] as $pn => [$tipo, $desc]) {
        $props[$pn] = ['type' => $tipo, 'description' => $desc];
        $req[] = $pn;
      }
      $tools[] = ['name' => $nome, 'description' => $f['descricao'], 'strict' => true,
        'input_schema' => ['type' => 'object', 'properties' => (object)$props, 'required' => $req, 'additionalProperties' => false]];
    }
    $msgs = [['role' => 'user', 'content' => $pedido]];
    $chamadas = [];
    for ($volta = 0; $volta < $maxVoltas; $volta++) {
      $r = self::chamar(['system' => $system, 'messages' => $msgs, 'tools' => $tools, 'effort' => $effort], $cid, $agente, $tarefaId);
      $msgs[] = ['role' => 'assistant', 'content' => $r['content']]; // devolvido sem alterações (inclusive blocos de raciocínio)
      $stop = $r['stop_reason'] ?? '';
      if ($stop !== 'tool_use') {
        if ($stop === 'max_tokens') throw new IAErro('Resposta da IA cortada (limite de tamanho).');
        return ['texto' => self::texto($r), 'chamadas' => $chamadas];
      }
      $resultados = [];
      foreach ($r['content'] as $b) {
        if (($b['type'] ?? '') !== 'tool_use') continue;
        $f = $ferramentas[$b['name']] ?? null;
        try {
          if (!$f) throw new IAErro('ferramenta inexistente');
          $entrada = is_array($b['input'] ?? null) ? $b['input'] : [];
          $saida = ($f['executar'])($entrada);
          $resultados[] = ['type' => 'tool_result', 'tool_use_id' => $b['id'], 'content' => json_encode($saida, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)];
          $chamadas[] = ['ferramenta' => $b['name'], 'entrada' => $entrada, 'saida' => $saida];
        } catch (Throwable $e) {
          $resultados[] = ['type' => 'tool_result', 'tool_use_id' => $b['id'], 'content' => 'Erro: ' . $e->getMessage(), 'is_error' => true];
          $chamadas[] = ['ferramenta' => $b['name'], 'erro' => $e->getMessage()];
        }
      }
      $msgs[] = ['role' => 'user', 'content' => $resultados]; // todos os resultados numa única mensagem
    }
    throw new IAErro('A IA não concluiu a tarefa no número máximo de etapas.');
  }
}
