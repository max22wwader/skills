<?php
/**
 * IA DE TESTES E QUALIDADE — bateria automática num AMBIENTE SEPARADO da produção:
 * banco próprio (<banco>_vdcteste_ia, recriado a cada execução) e um servidor PHP só para os testes,
 * com o mesmo código da versão ativa (ou de uma correção em validação). Nunca escreve no banco de produção.
 */
declare(strict_types=1);

/** Telas do aplicativo (rotas da interface) verificadas a cada execução. */
const IA_TELAS = ['/', '/login', '/cadastro', '/recuperar', '/privacidade', '/painel', '/visao-geral', '/pedidos', '/pdv', '/produtos', '/cardapio', '/precificacao', '/fichas',
  '/estoque', '/estoque-produtos', '/compras', '/producao', '/clientes', '/marketing', '/relatorios', '/metas', '/metas-vendas', '/escola', '/seguranca', '/configuracoes',
  '/financeiro', '/financeiro/completo', '/equipe', '/administracao', '/auditoria', '/recados', '/ponto', '/atendimento', '/backups', '/loja-online', '/cliente', '/ia'];

final class SandboxTeste {
  public string $base;
  private $proc = null;
  private string $dir;
  private array $cookies = [];
  public string $banco;

  public function __construct(public string $pastaVersao, private int $porta = 18790) {
    $this->dir = sys_get_temp_dir() . '/vdc-ia-teste-' . getmypid();
    $this->base = "http://127.0.0.1:{$this->porta}";
    $this->banco = substr(nomeBanco(), 0, 40) . '_vdcteste_ia';
  }

  /** Cria o banco de testes do zero (esquema + migrações + aulas) e sobe o servidor de testes. */
  public function preparar(): void {
    @mkdir($this->dir . '/uploads', 0700, true); @mkdir($this->dir . '/backups', 0700, true);
    $db = config()['db'];
    $srv = conexaoBackup();
    $srv->exec("DROP DATABASE IF EXISTS `{$this->banco}`");
    require_once RAIZ_APP . '/instalacao.php';
    instalarBanco(['host' => $db['host'], 'porta' => $db['porta'] ?? 3306, 'nome' => $this->banco, 'usuario' => $db['usuario'], 'senha' => $db['senha']]);
    $cfg = ['db' => ['host' => $db['host'], 'porta' => $db['porta'] ?? 3306, 'nome' => $this->banco, 'usuario' => $db['usuario'], 'senha' => $db['senha']], 'ambiente' => 'desenvolvimento', 'app_url' => $this->base];
    file_put_contents($this->dir . '/config.php', '<?php return ' . var_export($cfg, true) . ';');
    chmod($this->dir . '/config.php', 0600);
    $env = ['VDC_CONFIG' => $this->dir . '/config.php', 'VDC_UPLOADS' => $this->dir . '/uploads', 'VDC_BACKUP_DIR' => $this->dir . '/backups',
      'VDC_CHAVE_BACKUP_ARQUIVO' => $this->dir . '/chave.php', 'VDC_PERMITIR_NOVAS_CONFEITARIAS' => '1', 'PATH' => getenv('PATH') ?: '/usr/local/bin:/usr/bin:/bin', 'TZ' => 'UTC'];
    $cmd = [PHP_BINARY, '-d', 'display_errors=0', '-S', "127.0.0.1:{$this->porta}", '-t', $this->pastaVersao, $this->pastaVersao . '/app/ia/roteador-teste.php'];
    if (!is_file($this->pastaVersao . '/app/ia/roteador-teste.php')) $cmd[count($cmd) - 1] = __DIR__ . '/../roteador-teste.php';
    $this->proc = proc_open($cmd, [0 => ['pipe', 'r'], 1 => ['file', $this->dir . '/servidor.log', 'a'], 2 => ['file', $this->dir . '/servidor.log', 'a']], $pipes, $this->pastaVersao, $env);
    if (!is_resource($this->proc)) throw new RuntimeException('Não foi possível iniciar o servidor de testes.');
    for ($i = 0; $i < 50; $i++) { usleep(200000); if ($this->req('GET', '/api/saude')['status'] === 200) return; }
    throw new RuntimeException('O servidor de testes não respondeu: ' . mb_substr((string)@file_get_contents($this->dir . '/servidor.log'), -500));
  }

  public function encerrar(): void {
    if (is_resource($this->proc)) { proc_terminate($this->proc); proc_close($this->proc); }
    try { conexaoBackup()->exec("DROP DATABASE IF EXISTS `{$this->banco}`"); } catch (Throwable) {}
    if (is_dir($this->dir)) { foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($this->dir, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) $f->isDir() ? @rmdir((string)$f) : @unlink((string)$f); @rmdir($this->dir); }
  }

  /** Requisição HTTP ao servidor de testes, com sessão por "ator" (admin, operador, cliente...). */
  public function req(string $m, string $caminho, mixed $corpo = null, string $ator = 'anonimo'): array {
    $ch = curl_init($this->base . $caminho);
    $cab = ['Accept: application/json'];
    if ($corpo !== null) { $cab[] = 'Content-Type: application/json'; $cab[] = 'Origin: ' . $this->base; }
    if (isset($this->cookies[$ator])) $cab[] = 'Cookie: ' . $this->cookies[$ator];
    $hdr = [];
    curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $m, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 30, CURLOPT_HTTPHEADER => $cab, CURLOPT_PROXY => '',
      CURLOPT_POSTFIELDS => $corpo === null ? null : json_encode($corpo, JSON_UNESCAPED_UNICODE),
      CURLOPT_HEADERFUNCTION => function ($c, $l) use (&$hdr) { if (stripos($l, 'set-cookie: vdc_sessao=') === 0) $hdr[] = trim(explode(';', substr($l, 12))[0]); return strlen($l); }]);
    $t0 = microtime(true);
    $b = curl_exec($ch);
    $st = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if ($hdr) $this->cookies[$ator] = end($hdr);
    $j = is_string($b) ? json_decode($b, true) : null;
    return ['status' => $st, 'json' => $j, 'corpo' => is_string($b) ? $b : '', 'ms' => (int)round((microtime(true) - $t0) * 1000)];
  }
}

/** Executa a bateria completa. Devolve a lista de resultados [modulo, nome, ok, detalhe, ms]. */
function iaTestesExecutar(string $pastaVersao): array {
  $s = new SandboxTeste($pastaVersao);
  $res = [];
  $t = function (string $modulo, string $nome, callable $fn) use (&$res) {
    $t0 = microtime(true);
    try { [$ok, $det] = $fn(); }
    catch (Throwable $e) { $ok = false; $det = 'exceção: ' . $e->getMessage(); }
    $res[] = ['modulo' => $modulo, 'nome' => $nome, 'ok' => (bool)$ok, 'detalhe' => mb_substr((string)$det, 0, 500), 'ms' => (int)round((microtime(true) - $t0) * 1000)];
    return $ok;
  };
  try {
    $s->preparar();
    $res[] = ['modulo' => 'Ambiente', 'nome' => 'Banco de testes separado criado e servidor de testes no ar', 'ok' => true, 'detalhe' => "banco {$s->banco}, produção intocada", 'ms' => 0];
    $hoje = hojeSP();
    $ids = [];

    $t('API', 'Saúde da API', fn() => [($r = $s->req('GET', '/api/saude'))['status'] === 200 && ($r['json']['ok'] ?? false), "HTTP {$r['status']}"]);
    $html = '';
    $t('Interface', 'Página inicial carrega o aplicativo', function () use ($s, &$html) { $r = $s->req('GET', '/'); $html = $r['corpo']; return [$r['status'] === 200 && str_contains($html, 'id="root"'), "HTTP {$r['status']}"]; });
    $t('Interface', 'Arquivos e links internos da interface (JavaScript, CSS e telas carregadas sob demanda)', function () use ($s, $html) {
      preg_match_all('#(?:src|href)="\.?/?(assets/[^"]+)"#', $html, $m);
      $arqs = array_unique($m[1]); $falhas = [];
      foreach ($arqs as $a) {
        $r = $s->req('GET', '/' . $a);
        if ($r['status'] !== 200) $falhas[] = "$a (HTTP {$r['status']})";
        if (str_ends_with($a, '.js') && preg_match_all('#"(?:\./|/)?(?:assets/)?([A-Za-z0-9_-]+-[A-Za-z0-9_-]{6,}\.(?:js|css))"#', $r['corpo'], $mm))
          foreach (array_unique($mm[1]) as $chunk) $arqs[] = 'assets/' . $chunk;
      }
      $arqs = array_unique($arqs);
      foreach (array_slice($arqs, 0, 200) as $a) if ($s->req('GET', '/' . $a)['status'] !== 200) $falhas[] = $a;
      return [!$falhas && count($arqs) > 1, count($arqs) . ' arquivo(s) verificado(s)' . ($falhas ? '; quebrados: ' . implode(', ', array_slice(array_unique($falhas), 0, 8)) : '')];
    });
    $t('Navegação', 'Todas as telas do aplicativo respondem (' . count(IA_TELAS) . ' rotas)', function () use ($s) {
      $f = [];
      foreach (IA_TELAS as $p) { $r = $s->req('GET', $p); if ($r['status'] !== 200 || !str_contains($r['corpo'], 'id="root"')) $f[] = "$p (HTTP {$r['status']})"; }
      return [!$f, $f ? 'com problema: ' . implode(', ', $f) : 'todas carregam'];
    });

    // Cadastro, login e formulários
    $t('Contas', 'Cadastro da administradora (1ª instalação de teste)', fn() => [($r = $s->req('POST', '/api/auth/registrar', ['nome' => 'Teste IA', 'email' => 'teste.ia@exemplo.com', 'senha' => 'SenhaTeste123', 'confeitaria' => 'Confeitaria de Teste', 'aceite_termos' => true], 'admin'))['status'] === 201, "HTTP {$r['status']}"]);
    $t('Contas', 'Login com senha errada é recusado', fn() => [($r = $s->req('POST', '/api/auth/login', ['email' => 'teste.ia@exemplo.com', 'senha' => 'errada000'], 'x'))['status'] === 401, "HTTP {$r['status']}"]);
    $t('Contas', 'Sessão da administradora reconhecida', fn() => [($r = $s->req('GET', '/api/conta/me', null, 'admin'))['status'] === 200 && ($r['json']['usuario']['papel'] ?? '') === 'admin', "HTTP {$r['status']}"]);
    $t('Formulários', 'Formulário com dados inválidos mostra erro de validação (sem erro interno)', fn() => [($r = $s->req('POST', '/api/ingredientes', ['nome' => ''], 'admin'))['status'] === 400 && str_contains((string)($r['json']['erro'] ?? ''), 'inválid'), "HTTP {$r['status']} " . ($r['json']['erro'] ?? '')]);

    // Cálculos (valores conhecidos dos dados de exemplo: ficha do brigadeiro = R$ 13,40 / 25 un)
    $t('Fichas técnicas', 'Cálculo do custo da ficha técnica (R$ 13,40 → R$ 0,536 por unidade)', function () use ($s, &$ids) {
      $l = $s->req('GET', '/api/receitas', null, 'admin')['json'] ?? [];
      $ids['receita'] = $l[0]['id'] ?? null;
      $f = $s->req('GET', '/api/receitas/' . $ids['receita'], null, 'admin')['json'];
      return [abs(($f['calculo']['custo_ingredientes'] ?? -1) - 13.4) < 0.001 && abs(($f['calculo']['custo_unitario'] ?? -1) - 0.536) < 0.0001,
        'custo ingredientes ' . ($f['calculo']['custo_ingredientes'] ?? '?') . ', unitário ' . ($f['calculo']['custo_unitario'] ?? '?')];
    });
    $t('Estoque', 'Alteração de preço de ingrediente recalcula a ficha (chocolate → R$ 14,00 = R$ 13,70)', function () use ($s, &$ids) {
      $ing = array_values(array_filter($s->req('GET', '/api/ingredientes', null, 'admin')['json'] ?? [], fn($i) => str_starts_with($i['nome'], 'Chocolate em pó')))[0] ?? null;
      if (!$ing) return [false, 'ingrediente de exemplo não encontrado'];
      $u = $s->req('PUT', '/api/ingredientes/' . $ing['id'], ['preco_compra' => 14], 'admin');
      $f = $s->req('GET', '/api/receitas/' . $ids['receita'], null, 'admin')['json'];
      return [$u['status'] === 200 && abs(($f['calculo']['custo_ingredientes'] ?? -1) - 13.7) < 0.001, "alteração HTTP {$u['status']}, novo custo " . ($f['calculo']['custo_ingredientes'] ?? '?')];
    });
    $t('Clientes', 'Cadastro de cliente', function () use ($s, &$ids) { $r = $s->req('POST', '/api/clientes', ['nome' => 'Cliente Teste', 'telefone' => '11999990000', 'regiao' => 'Centro'], 'admin'); $ids['cliente'] = $r['json']['id'] ?? null; return [$r['status'] === 201, "HTTP {$r['status']}"]; });
    $t('Pedidos', 'Pedido: total = itens − desconto + entrega (10 × R$ 2,50 − 1 + 5 = R$ 29,00) e faturamento ao entregar', function () use ($s, &$ids, $hoje) {
      $prods = $s->req('GET', '/api/produtos', null, 'admin')['json'] ?? [];
      $br = array_values(array_filter($prods, fn($p) => $p['nome'] === 'Brigadeiro tradicional'))[0] ?? null;
      if (!$br) return [false, 'produto de exemplo não encontrado'];
      $s->req('PUT', '/api/produtos/' . $br['id'], ['preco_venda' => 2.5, 'status' => 'ativo'], 'admin');
      $p = $s->req('POST', '/api/pedidos', ['cliente_id' => $ids['cliente'], 'data' => $hoje, 'canal' => 'whatsapp', 'forma_pagamento' => 'pix', 'pago' => true, 'taxa_entrega' => 5, 'desconto' => 1,
        'itens' => [['produto_id' => $br['id'], 'quantidade' => 10, 'preco_unitario' => 2.5]]], 'admin');
      if ($p['status'] !== 201) return [false, "criação HTTP {$p['status']} " . ($p['json']['erro'] ?? '')];
      foreach (['confirmado', 'em_producao', 'pronto', 'saiu_entrega', 'entregue'] as $st) $s->req('POST', '/api/pedidos/' . $p['json']['id'] . '/status', ['status' => $st], 'admin');
      $d = $s->req('GET', '/api/pedidos/' . $p['json']['id'], null, 'admin')['json'];
      $ent = array_map(fn($e) => (float)$e['valor'], $d['entradas'] ?? []); sort($ent);
      return [abs(($d['total'] ?? 0) - 29) < 0.001 && $ent === [5.0, 24.0], 'total ' . ($d['total'] ?? '?') . ', entradas ' . implode(' + ', $ent)];
    });
    $t('Painel', 'Indicadores do painel refletem o pedido entregue (faturamento R$ 29,00)', fn() => [abs((($r = $s->req('GET', "/api/dashboard?de=$hoje&ate=$hoje", null, 'admin'))['json']['cards']['faturamento_dia'] ?? -1) - 29) < 0.001, 'faturamento ' . ($r['json']['cards']['faturamento_dia'] ?? '?')]);
    $t('Financeiro', 'Lançamento de despesa', fn() => [($r = $s->req('POST', '/api/despesas', ['descricao' => 'Energia teste', 'categoria' => 'Energia', 'valor' => 10, 'data_vencimento' => $hoje, 'status' => 'pago'], 'admin'))['status'] === 201, "HTTP {$r['status']}"]);

    // Permissões
    $t('Permissões', 'Funcionário não altera configurações (403)', function () use ($s) {
      $s->req('POST', '/api/usuarios', ['nome' => 'Operador Teste', 'email' => 'op.ia@exemplo.com', 'papel' => 'operador', 'senha' => 'SenhaTeste123'], 'admin');
      $s->req('POST', '/api/auth/login', ['email' => 'op.ia@exemplo.com', 'senha' => 'SenhaTeste123'], 'op');
      return [($r = $s->req('PUT', '/api/configuracoes', ['nome' => 'X'], 'op'))['status'] === 403, "HTTP {$r['status']}"];
    });
    $t('Permissões', 'Visitante sem login não acessa pedidos (401)', fn() => [($r = $s->req('GET', '/api/pedidos'))['status'] === 401, "HTTP {$r['status']}"]);
    $t('Permissões', 'Cliente cadastrado pela loja não acessa o painel (403)', function () use ($s) {
      $slug = $s->req('GET', '/api/auth/cadastro')['json']['loja']['slug'] ?? '';
      $c = $s->req('POST', '/api/auth/cadastro-cliente', ['nome' => 'Cliente Loja', 'email' => 'cli.ia@exemplo.com', 'senha' => 'SenhaTeste123', 'telefone' => '11988887777', 'aceite_termos' => true, 'loja' => $slug], 'cli');
      return [$c['status'] === 201 && ($r = $s->req('GET', '/api/dashboard', null, 'cli'))['status'] === 403, "cadastro HTTP {$c['status']}, painel HTTP " . ($r['status'] ?? '?')];
    });

    // Varredura de todas as APIs de consulta, agrupadas por módulo
    $rp = new ReflectionProperty('Rotas', 'rotas'); $rp->setAccessible(true);
    $porModulo = [];
    foreach ($rp->getValue() as [$m, $re]) {
      if ($m !== 'GET') continue;
      $cam = substr($re, 2, -2); // '#^/caminho$#' → '/caminho'
      if (!preg_match('#^/[a-z0-9/_-]*$#', $cam) || str_contains($cam, '(') || str_starts_with($cam, '/plataforma') || in_array($cam, ['/auth/cadastro'], true)) continue;
      $mod = explode('/', trim($cam, '/'))[0] ?: 'raiz';
      $porModulo[$mod][] = $cam;
    }
    ksort($porModulo);
    foreach ($porModulo as $mod => $caminhos) {
      $t('Módulo ' . $mod, 'APIs de consulta do módulo (' . count($caminhos) . ')', function () use ($s, $caminhos) {
        $f = [];
        foreach ($caminhos as $c) { $r = $s->req('GET', "/api$c", null, 'admin'); if ($r['status'] >= 500 || $r['status'] === 0) $f[] = "$c (HTTP {$r['status']}: " . mb_substr((string)($r['json']['erro'] ?? ''), 0, 80) . ')'; elseif ($r['ms'] > 3000) $f[] = "$c lenta ({$r['ms']} ms)"; }
        return [!$f, $f ? implode('; ', $f) : 'todas responderam sem erro'];
      });
    }
  } catch (Throwable $e) {
    $res[] = ['modulo' => 'Ambiente', 'nome' => 'Preparação do ambiente de testes', 'ok' => false, 'detalhe' => $e->getMessage(), 'ms' => 0];
  } finally {
    $s->encerrar();
  }
  return $res;
}

/** Tarefas "suite_completa" e "reteste". As falhas viram ocorrências para a gerente. */
function iaTestesTarefa(array $t, array $d): array {
  if (!iaPode(IA_PLATAFORMA, 'testes', 'executar_testes') || !iaPode(IA_PLATAFORMA, 'testes', 'ambiente_teste')) return ['status' => 'falhou', 'resumo' => 'Permissões de teste desligadas pelo administrador.'];
  if (!function_exists('proc_open')) {
    // Hospedagem compartilhada: sem proc_open nem permissão para criar um banco de testes separado. Não é falha do sistema.
    iaLog(IA_PLATAFORMA, 'testes', $t['tipo'], 'Bateria isolada indisponível nesta hospedagem (proc_open bloqueado); use o ambiente de testes local antes de publicar.', $t['id'], true);
    return ['status' => 'concluida', 'resumo' => 'Bateria isolada indisponível nesta hospedagem (proc_open bloqueado).'];
  }
  $pasta = $d['pasta_versao'] ?? dirname(RAIZ_APP);
  $res = iaTestesExecutar($pasta);
  $falhas = array_values(array_filter($res, fn($r) => !$r['ok']));
  $ok = count($res) - count($falhas);
  iaLog(IA_PLATAFORMA, 'testes', $t['tipo'], "$ok de " . count($res) . ' verificações OK' . ($falhas ? '; falhas: ' . implode(' | ', array_map(fn($f) => "{$f['modulo']}: {$f['nome']}", $falhas)) : '.'), $t['id'], true);
  $origemCid = $d['confeitaria'] ?? IA_PLATAFORMA;
  if ($falhas && empty($d['pasta_versao']) && iaPode(IA_PLATAFORMA, 'testes', 'reportar')) {
    foreach ($falhas as $f) {
      $eid = iaRegistrarErro('teste', "{$f['modulo']}: {$f['nome']} — {$f['detalhe']}", null, $f['modulo']);
      iaMsg(IA_PLATAFORMA, 'testes', 'gerente', 'ocorrencia', "Falha nos testes: {$f['modulo']} — {$f['nome']}", ['erro_id' => $eid, 'detalhe' => $f['detalhe']], $t['id']);
    }
  }
  return ['status' => 'aguardando_auditoria', 'resumo' => "$ok de " . count($res) . ' verificações OK' . ($falhas ? ', ' . count($falhas) . ' falha(s).' : '.'), 'resultado' => ['testes' => $res, 'falhas' => count($falhas), 'total' => count($res), 'origem' => $origemCid]];
}
