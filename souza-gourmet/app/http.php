<?php
/** Roteamento, respostas JSON e CRUD genérico com permissões e ganchos. */
declare(strict_types=1);

final class Rotas {
  private static array $rotas = [];
  public static function add(string $metodo, string $padrao, callable $fn, bool $publica = false): void {
    $re = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $padrao) . '$#';
    self::$rotas[] = [$metodo, $re, $fn, $publica];
  }
  public static function get(string $p, callable $f): void { self::add('GET', $p, $f); }
  public static function post(string $p, callable $f): void { self::add('POST', $p, $f); }
  public static function put(string $p, callable $f): void { self::add('PUT', $p, $f); }
  public static function del(string $p, callable $f): void { self::add('DELETE', $p, $f); }
  public static function publica(string $m, string $p, callable $f): void { self::add($m, $p, $f, true); }

  /** @return array{0: callable, 1: array, 2: bool}|null */
  public static function achar(string $metodo, string $caminho): ?array {
    $existe = false;
    foreach (self::$rotas as [$m, $re, $fn, $pub]) {
      if (preg_match($re, $caminho, $mm)) {
        $existe = true;
        if ($m !== $metodo) continue;
        return [$fn, array_filter($mm, 'is_string', ARRAY_FILTER_USE_KEY), $pub];
      }
    }
    return $existe ? [fn() => erro(405, 'Método não permitido.'), [], true] : null;
  }
}

final class Req {
  public static array $corpo = [];
  public static array $query = [];
  public static int $status = 200;
  public static function q(string $k, mixed $padrao = null): mixed {
    $v = self::$query[$k] ?? null;
    return ($v === null || $v === '') ? $padrao : $v;
  }
}
function criado(): void { Req::$status = 201; }

// ===================================================================== CRUD GENÉRICO
/**
 * Recurso: [
 *   'tabela', 'esquema', 'ler' => papéis, 'escrever' => papéis, 'excluir' => papéis, 'ordem',
 *   'busca' => colunas, 'filtros' => colunas, 'select' (alias t), 'somenteCriacao' => colunas,
 *   'antesSalvar' => fn(&$dados, ?$id), 'depoisSalvar' => fn($row, ?$anterior), 'antesExcluir' => fn($id)
 * ]
 */
function crudListar(array $r, array $q): array {
  $where = ['t.confeitaria_id = @cid'];
  $p = [];
  $base = $r['select'] ?? 'SELECT t.* FROM ' . ident($r['tabela']) . ' t';
  if (!empty($q['busca']) && !empty($r['busca'])) {
    $p['busca'] = '%' . $q['busca'] . '%';
    $where[] = '(' . implode(' OR ', array_map(fn($c) => 't.' . ident($c) . ' LIKE :busca', $r['busca'])) . ')';
  }
  foreach ($r['filtros'] ?? [] as $f) {
    if (isset($q[$f]) && $q[$f] !== '') { $p['f_' . $f] = $q[$f]; $where[] = 't.' . ident($f) . ' = :f_' . $f; }
  }
  $cd = (string)($q['campoData'] ?? 'data');
  if (!preg_match('/^[a-z_][a-z0-9_]{0,40}$/', $cd)) erro(400, 'Filtro de data inválido.');
  $campoData = ident($cd);
  if (!empty($q['de'])) { $p['de'] = $q['de']; $where[] = "t.$campoData >= :de"; }
  if (!empty($q['ate'])) { $p['ate'] = $q['ate']; $where[] = "t.$campoData <= :ate"; }
  $sql = $base . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY ' . $r['ordem'] . ' LIMIT 2000';
  $linhas = Db::todos($sql, $p);
  return isset($r['depoisListar']) ? array_map($r['depoisListar'], $linhas) : $linhas;
}

function crudBuscar(array $r, string $id): array {
  $base = $r['select'] ?? 'SELECT t.* FROM ' . ident($r['tabela']) . ' t';
  $row = Db::um($base . ' WHERE t.id = :id AND t.confeitaria_id = @cid', ['id' => $id]);
  if (!$row) erro(404, 'Registro não encontrado.');
  return isset($r['depoisListar']) ? ($r['depoisListar'])($row) : $row;
}

function crudSalvar(array $r, array $corpo, ?string $id = null): array {
  $dados = validar($r['esquema'], $corpo, $id !== null);
  $anterior = null;
  if ($id !== null) {
    foreach ($r['somenteCriacao'] ?? [] as $c) unset($dados[$c]);
    $anterior = Db::um('SELECT * FROM ' . ident($r['tabela']) . ' WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $id]);
    if (!$anterior) erro(404, 'Registro não encontrado.');
  }
  if (isset($r['antesSalvar'])) ($r['antesSalvar'])($dados, $id);
  checarReferencias($dados);
  if ($id !== null) {
    if ($dados) Db::atualizar($r['tabela'], $id, $dados);
  } else {
    $id = Db::inserir($r['tabela'], $dados);
  }
  if (isset($r['depoisSalvar'])) {
    $row = Db::um('SELECT * FROM ' . ident($r['tabela']) . ' WHERE id = :id AND confeitaria_id = @cid', ['id' => $id]);
    ($r['depoisSalvar'])($row, $anterior);
  }
  return crudBuscar($r, $id);
}

function crudPermitir(array $lista): void {
  if (!in_array(Ctx::$papel, $lista, true)) erro(403, 'Seu perfil não tem permissão para esta ação.');
}

function registrarRecurso(string $caminho, array $r): void {
  Rotas::get($caminho, function () use ($r) { crudPermitir($r['ler']); return crudListar($r, Req::$query); });
  Rotas::get($caminho . '/{id}', function ($p) use ($r) { crudPermitir($r['ler']); return crudBuscar($r, $p['id']); });
  Rotas::post($caminho, function () use ($r) { crudPermitir($r['escrever']); criado(); return crudSalvar($r, Req::$corpo); });
  Rotas::put($caminho . '/{id}', function ($p) use ($r) { crudPermitir($r['escrever']); return crudSalvar($r, Req::$corpo, $p['id']); });
  Rotas::del($caminho . '/{id}', function ($p) use ($r) {
    crudPermitir($r['excluir'] ?? $r['escrever']);
    if (isset($r['antesExcluir'])) ($r['antesExcluir'])($p['id']);
    $n = Db::exec('DELETE FROM ' . ident($r['tabela']) . ' WHERE id = :id AND confeitaria_id = @cid', ['id' => $p['id']]);
    if ($n === 0) erro(404, 'Registro não encontrado.');
    return ['ok' => true];
  });
}

/** Período padrão (mês atual até hoje), validado. */
function periodo(): array {
  $hoje = hojeSP();
  $de = dataValida(Req::$query['de'] ?? null) ? Req::$query['de'] : inicioMes($hoje);
  $ate = dataValida(Req::$query['ate'] ?? null) ? Req::$query['ate'] : $hoje;
  if ($ate < $de) erro(400, 'A data final deve ser igual ou posterior à inicial.');
  return [$de, $ate];
}
