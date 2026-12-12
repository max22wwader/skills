<?php
/**
 * Núcleo da API: configuração, banco (PDO/MySQL), contexto da sessão,
 * conversão de tipos para JSON, validação de dados, datas e aritmética decimal.
 */
declare(strict_types=1);

const RAIZ_APP = __DIR__;
date_default_timezone_set('UTC');

function config(): array {
  static $c = null;
  if ($c === null) {
    $arq = getenv('VDC_CONFIG') ?: RAIZ_APP . '/config.php';
    if (!is_file($arq)) {
      throw new HttpErro(503, 'Sistema não instalado. Abra /instalar.php para configurar o banco de dados.');
    }
    $c = require $arq;
  }
  return $c;
}
function producao(): bool { return (config()['ambiente'] ?? 'desenvolvimento') === 'producao'; }

// ===================================================================== ERROS
final class HttpErro extends Exception {
  public int $status;
  public mixed $detalhes;
  public function __construct(int $status, string $mensagem, mixed $detalhes = null) {
    parent::__construct($mensagem);
    $this->status = $status;
    $this->detalhes = $detalhes;
  }
}
function erro(int $status, string $msg, mixed $detalhes = null): never { throw new HttpErro($status, $msg, $detalhes); }

// ===================================================================== CONTEXTO DA SESSÃO
final class Ctx {
  public static ?string $cid = null;      // confeitaria
  public static ?string $uid = null;      // usuário
  public static ?string $sessaoId = null; // sessão registrada (Central de Segurança)
  public static string $papel = 'nenhum'; // admin | operador (funcionário) | visualizador | cliente
  public static array $usuario = [];

  public static function definir(string $cid, string $uid, string $papel): void {
    self::$cid = $cid; self::$uid = $uid; self::$papel = $papel;
    Db::exec('SET @cid = :c, @uid = :u, @papel = :p', ['c' => $cid, 'u' => $uid, 'p' => $papel]);
  }
}

function exigirPapel(string ...$papeis): void {
  if (!in_array(Ctx::$papel, $papeis, true)) erro(403, 'Seu perfil não tem permissão para esta ação.');
}
const EQUIPE = ['admin', 'operador'];
const TODOS = ['admin', 'operador', 'visualizador'];

// ===================================================================== PERMISSÕES CONFIGURÁVEIS DO FUNCIONÁRIO
const PERMISSOES_PADRAO = [
  'cancelar_venda' => false,          // cancelar vendas/pedidos sem autorização do administrador
  'desconto_maximo' => 0.10,          // desconto máximo (fração do valor dos produtos) sem autorização
  'ajustar_estoque' => false,         // ajustes, perdas e avarias sem aprovação (senão viram solicitação)
  'vender_sem_estoque' => false,      // vender acima do estoque pronto sem autorização
  'alterar_status_pedido' => true,    // mudar status na central de pedidos
  'ver_financeiro' => true,           // acesso às telas financeiras já existentes
];
function permissoesFuncionario(): array {
  static $cache = [];
  $cid = Ctx::$cid ?? '';
  if (!isset($cache[$cid])) {
    $j = Db::valor('SELECT permissoes_funcionario FROM confeitarias WHERE id = @cid');
    $cache[$cid] = array_merge(PERMISSOES_PADRAO, is_array($j) ? array_intersect_key($j, PERMISSOES_PADRAO) : []);
  }
  return $cache[$cid];
}
/** O administrador pode tudo; o funcionário depende da configuração da confeitaria. */
function permitido(string $chave): bool {
  if (Ctx::$papel === 'admin') return true;
  if (Ctx::$papel !== 'operador') return false;
  return (bool)(permissoesFuncionario()[$chave] ?? false);
}

/** Registro de auditoria (quem, quando, o quê, justificativa). Nunca é editado ou apagado pela aplicação. */
function auditar(string $acao, string $entidade, ?string $entidadeId = null, ?string $justificativa = null, mixed $dados = null): void {
  Db::inserir('auditoria', [
    'usuario_id' => Ctx::$uid, 'acao' => $acao, 'entidade' => $entidade, 'entidade_id' => $entidadeId,
    'justificativa' => $justificativa, 'dados' => $dados === null ? null : json_encode($dados, JSON_UNESCAPED_UNICODE),
    'ip' => $_SERVER['REMOTE_ADDR'] ?? null,
  ]);
}

// ===================================================================== BANCO
final class Db {
  private static ?PDO $pdo = null;
  /** Colunas devolvidas como booleanas e como JSON na resposta. */
  private const BOOL = ['ativo', 'exemplo', 'pago', 'entrega', 'automatica', 'destaque', 'por_unidade', 'consentimento_contato',
    'relatorio_automatico', 'onboarding_concluido', 'usado', 'automatico', 'concluida', 'custo_conhecido', 'suficiente',
    'anulado', 'importante', 'especial', 'publicado', 'fixado', 'devolveu_estoque', 'lida_cliente', 'lida_equipe', 'loja_ativa',
    'fechado_temporariamente', 'retirada_disponivel', 'fechado', 'lido', 'aberto'];
  private const JSON = ['preferencias', 'checklist', 'checklist_marcado', 'itens', 'dados', 'itens_anteriores', 'itens_novos',
    'permissoes_funcionario', 'formas_pagamento', 'contagens', 'aparencia_padrao'];

  public static function pdo(): PDO {
    if (self::$pdo === null) {
      $c = config()['db'];
      $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], $c['porta'] ?? 3306, $c['nome']);
      self::$pdo = new PDO($dsn, $c['usuario'], $c['senha'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => true,
      ]);
      self::$pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
      self::$pdo->exec("SET time_zone = '+00:00', sql_mode = 'STRICT_ALL_TABLES,NO_ZERO_DATE,NO_ENGINE_SUBSTITUTION'");
    }
    return self::$pdo;
  }
  public static function reiniciar(): void { self::$pdo = null; }

  public static function q(string $sql, array $p = []): PDOStatement {
    $st = self::pdo()->prepare($sql);
    foreach ($p as $k => $v) {
      $nome = is_int($k) ? $k + 1 : ':' . $k;
      if (is_bool($v)) $st->bindValue($nome, $v ? 1 : 0, PDO::PARAM_INT);
      elseif ($v === null) $st->bindValue($nome, null, PDO::PARAM_NULL);
      elseif (is_int($v)) $st->bindValue($nome, $v, PDO::PARAM_INT);
      else $st->bindValue($nome, is_float($v) ? num_str($v) : (string)$v, PDO::PARAM_STR);
    }
    $st->execute();
    return $st;
  }
  public static function exec(string $sql, array $p = []): int { return self::q($sql, $p)->rowCount(); }

  /** Linhas com tipos convertidos (DECIMAL → número, TINYINT(1) → booleano, DATETIME → ISO, JSON → array). */
  public static function todos(string $sql, array $p = []): array {
    $st = self::q($sql, $p);
    $tipos = [];
    for ($i = 0; $i < $st->columnCount(); $i++) {
      $m = $st->getColumnMeta($i);
      $tipos[$m['name']] = [$m['native_type'] ?? '', (int)($m['len'] ?? 0)];
    }
    $out = [];
    while ($r = $st->fetch()) $out[] = self::converter($r, $tipos);
    return $out;
  }
  public static function um(string $sql, array $p = []): ?array { return self::todos($sql, $p)[0] ?? null; }
  public static function valor(string $sql, array $p = []): mixed {
    $r = self::um($sql, $p);
    return $r === null ? null : array_values($r)[0];
  }

  private static function converter(array $r, array $tipos): array {
    foreach ($r as $k => $v) {
      if ($v === null) continue;
      [$t, $len] = $tipos[$k] ?? ['', 0];
      if (in_array($k, self::JSON, true) && is_string($v)) {
        // Só decodifica JSON estruturado (clientes.preferencias, por exemplo, é texto livre)
        $t0 = ltrim($v)[0] ?? '';
        if ($t0 === '{' || $t0 === '[') { $dec = json_decode($v, true); if ($dec !== null) { $r[$k] = $dec; continue; } }
        continue;
      }
      if (in_array($k, self::BOOL, true) || ($t === 'TINY' && $len === 1)) { $r[$k] = (bool)(int)$v; continue; }
      switch ($t) {
        case 'NEWDECIMAL': case 'DECIMAL': case 'DOUBLE': case 'FLOAT': $r[$k] = (float)$v; break;
        case 'LONG': case 'LONGLONG': case 'SHORT': case 'INT24': case 'TINY': $r[$k] = (int)$v; break;
        case 'DATETIME': case 'TIMESTAMP': $r[$k] = str_replace(' ', 'T', substr($v, 0, 23)) . 'Z'; break;
      }
    }
    return $r;
  }

  /** INSERT com id (UUID) e confeitaria_id da sessão. Retorna o id. */
  public static function inserir(string $tabela, array $dados, bool $comConfeitaria = true): string {
    $dados['id'] ??= uuid();
    if ($comConfeitaria) $dados['confeitaria_id'] = Ctx::$cid ?? erro(500, 'Contexto da confeitaria ausente.');
    $cols = array_keys($dados);
    foreach ($cols as $c) ident($c);
    $vals = [];
    foreach ($dados as $k => $v) $vals[$k] = is_array($v) ? json_encode($v, JSON_UNESCAPED_UNICODE) : $v;
    self::exec('INSERT INTO ' . ident($tabela) . ' (' . implode(', ', array_map('ident', $cols)) . ') VALUES (:' . implode(', :', $cols) . ')', $vals);
    return $dados['id'];
  }

  /** UPDATE restrito à confeitaria da sessão. */
  public static function atualizar(string $tabela, string $id, array $dados): int {
    if (!$dados) return 0;
    $sets = [];
    $vals = ['__id' => $id];
    foreach ($dados as $k => $v) { $sets[] = ident($k) . ' = :' . $k; $vals[$k] = is_array($v) ? json_encode($v, JSON_UNESCAPED_UNICODE) : $v; }
    return self::exec('UPDATE ' . ident($tabela) . ' SET ' . implode(', ', $sets) . ' WHERE id = :__id AND confeitaria_id = @cid', $vals);
  }

  public static function iniciar(): void { self::pdo()->beginTransaction(); }
  public static function confirmar(): void { if (self::pdo()->inTransaction()) self::pdo()->commit(); }
  public static function desfazer(): void { if (self::$pdo && self::$pdo->inTransaction()) self::$pdo->rollBack(); }
}

function ident(string $s): string {
  if (!preg_match('/^[a-z_][a-z0-9_]*$/', $s)) throw new RuntimeException('identificador inválido');
  return '`' . $s . '`';
}

function uuid(): string {
  $b = random_bytes(16);
  $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
  $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
  return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
}

/** Confere se um registro referenciado pertence à confeitaria da sessão. */
const TABELA_REF = [
  'fornecedor_id' => 'fornecedores', 'categoria_id' => 'categorias', 'receita_id' => 'receitas', 'produto_id' => 'produtos',
  'campanha_id' => 'campanhas', 'cliente_id' => 'clientes', 'ingrediente_id' => 'ingredientes', 'orcamento_item_id' => 'orcamento_itens',
  'pedido_id' => 'pedidos', 'lote_id' => 'lotes_estoque',
  'usuario_id' => 'usuarios', 'vendedor_id' => 'usuarios', 'destinatario_id' => 'usuarios', 'regiao_entrega_id' => 'regioes_entrega',
  'atendimento_id' => 'atendimentos',
];
function checarReferencias(array $dados): void {
  foreach (TABELA_REF as $campo => $tabela) {
    if (!empty($dados[$campo]) && !Db::valor('SELECT 1 FROM ' . ident($tabela) . ' WHERE id = :id AND confeitaria_id = @cid', ['id' => $dados[$campo]])) {
      erro(400, 'Registro relacionado não encontrado (' . $campo . ').');
    }
  }
}

/** Traduz erros do banco para mensagens compreensíveis. */
function traduzirErroBanco(PDOException $e): HttpErro {
  $cod = (int)($e->errorInfo[1] ?? 0);
  return match ($cod) {
    1451, 1452 => new HttpErro(409, 'Este registro está vinculado a outros cadastros e não pode ser excluído. Desative-o ou remova os vínculos primeiro.'),
    1062 => new HttpErro(409, 'Já existe um registro com estes dados (duplicado).'),
    4025, 3819 => new HttpErro(400, 'Algum valor não atende às regras de validação (ex.: valores negativos ou fora do intervalo).'),
    1264, 1406, 1292, 1366 => new HttpErro(400, 'Valor fora do formato ou do tamanho permitido.'),
    default => new HttpErro(500, 'Erro interno. Tente novamente; se persistir, contate o suporte.'),
  };
}

// ===================================================================== ARITMÉTICA DECIMAL (bcmath)
const ESCALA = 12;
function num_str(mixed $v): string {
  if ($v === null || $v === '' || $v === false) return '0';
  if ($v === true) return '1';
  if (is_int($v)) return (string)$v;
  if (is_float($v)) {
    if (!is_finite($v)) return '0';
    $s = rtrim(rtrim(sprintf('%.12F', $v), '0'), '.');
    return $s === '-0' || $s === '' ? '0' : $s;
  }
  $s = trim((string)$v);
  return is_numeric($s) ? $s : '0';
}
function d_add(mixed $a, mixed $b): string { return bcadd(num_str($a), num_str($b), ESCALA); }
function d_sub(mixed $a, mixed $b): string { return bcsub(num_str($a), num_str($b), ESCALA); }
function d_mul(mixed $a, mixed $b): string { return bcmul(num_str($a), num_str($b), ESCALA); }
function d_div(mixed $a, mixed $b): string {
  $b = num_str($b);
  if (bccomp($b, '0', ESCALA) === 0) return '0';
  return bcdiv(num_str($a), $b, ESCALA);
}
function d_cmp(mixed $a, mixed $b): int { return bccomp(num_str($a), num_str($b), ESCALA); }
/** Arredondamento "meio para cima" (como Decimal.js), devolvendo string. */
function d_round(mixed $v, int $casas = 2): string {
  $v = num_str($v);
  $f = '0.' . str_repeat('0', $casas) . '5';
  $r = str_starts_with($v, '-') ? bcsub($v, $f, $casas) : bcadd($v, $f, $casas);
  return $r === '-0' || preg_match('/^-0\.?0*$/', $r) ? ltrim($r, '-') : $r;
}
function d_ceil(mixed $v): string {
  $v = num_str($v);
  $i = bcadd($v, '0', 0);
  return bccomp($v, $i, ESCALA) > 0 ? bcadd($i, '1', 0) : $i;
}
function f(mixed $v, int $casas = 4): float { return (float)d_round($v, $casas); }
function n(mixed $v): float { return ($v === null || $v === '') ? 0.0 : (float)$v; }
/** Arredonda em 2 casas (valores monetários na resposta). */
function m2(mixed $v): float { return (float)d_round($v, 2); }

// ===================================================================== DATAS (America/Sao_Paulo)
function hojeSP(): string {
  return (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
}
function addDias(string $d, int $dias): string {
  return (new DateTime($d . ' 12:00:00', new DateTimeZone('UTC')))->modify(($dias >= 0 ? '+' : '') . $dias . ' days')->format('Y-m-d');
}
function diaSemana(string $d): int { return (int)(new DateTime($d . ' 12:00:00'))->format('w'); }
function inicioSemana(string $d): string { $ds = diaSemana($d); return addDias($d, $ds === 0 ? -6 : 1 - $ds); }
function inicioMes(string $d): string { return substr($d, 0, 8) . '01'; }
function fimMes(string $d): string { return (new DateTime(inicioMes($d)))->format('Y-m-t'); }
function diasEntre(string $a, string $b): int {
  return (int)round(((new DateTime($b . ' 12:00:00'))->getTimestamp() - (new DateTime($a . ' 12:00:00'))->getTimestamp()) / 86400);
}
function dataBR(?string $d): string { return $d ? implode('/', array_reverse(explode('-', substr($d, 0, 10)))) : ''; }
function agoraUTC(): string { return gmdate('Y-m-d H:i:s'); }
function dataValida(mixed $s): bool {
  if (!is_string($s) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $s)) return false;
  [$a, $m, $d] = array_map('intval', explode('-', $s));
  return checkdate($m, $d, $a);
}

/** Variação entre períodos. Sem base (anterior = 0) não calcula percentual, para não enganar. */
function variacao(float $atual, float $anterior): array {
  $abs = $atual - $anterior;
  if ($anterior == 0.0) return ['absoluta' => $abs, 'percentual' => null, 'semBase' => true];
  return ['absoluta' => $abs, 'percentual' => $abs / abs($anterior), 'semBase' => false];
}

// ===================================================================== VALIDAÇÃO
/**
 * Esquemas declarativos. Cada campo: ['tipo', opções...]
 *  tipo: texto | textoOpc | email | emailOpc | data | dataOpc | uuid | uuidOpc | dinheiro | dinheiroOpc | numero | numeroOpc
 *        inteiro | inteiroOpc | bool | enum | hora | lista | json
 *  opções: obrig, padrao, min, max, positivo, valores (enum), item (esquema da lista), msg, opcional (ausente = não enviado)
 */
function validar(array $esquema, mixed $entrada, bool $parcial = false): array {
  if (!is_array($entrada)) $entrada = [];
  $out = [];
  $erros = [];
  foreach ($esquema as $campo => $regra) {
    $presente = array_key_exists($campo, $entrada);
    if (!$presente) {
      if ($parcial || !empty($regra['opcional'])) continue;
      if (array_key_exists('padrao', $regra)) { $out[$campo] = $regra['padrao']; continue; }
      if (str_ends_with($regra[0], 'Opc')) { $out[$campo] = null; continue; }
      $erros[] = "$campo: " . ($regra['msg'] ?? 'obrigatório');
      continue;
    }
    $v = $entrada[$campo];
    // Campo numérico enviado vazio (null ou "") com valor padrão: assume o padrão
    if (($v === null || $v === '') && array_key_exists('padrao', $regra) && !str_ends_with($regra[0], 'Opc')
        && in_array($regra[0], ['dinheiro', 'numero', 'inteiro', 'perc', 'bool', 'lista'], true)) {
      $out[$campo] = $regra['padrao'];
      continue;
    }
    try {
      $out[$campo] = validarValor($regra, $v, $campo);
    } catch (InvalidArgumentException $e) {
      $erros[] = "$campo: " . $e->getMessage();
    }
  }
  if ($erros) erro(400, 'Dados inválidos. ' . implode('; ', $erros), $erros);
  return $out;
}

function validarValor(array $r, mixed $v, string $campo): mixed {
  $tipo = $r[0];
  $msg = $r['msg'] ?? null;
  $falha = fn(string $m) => throw new InvalidArgumentException($msg ?? $m);
  $vazio = $v === null || (is_string($v) && trim($v) === '');
  if (str_ends_with($tipo, 'Opc') && $vazio) return null;
  switch ($tipo) {
    case 'texto':
      if (!is_scalar($v)) $falha('texto inválido');
      $s = trim((string)$v);
      if (mb_strlen($s) < ($r['min'] ?? 1)) $falha('obrigatório');
      if (mb_strlen($s) > ($r['max'] ?? 5000)) $falha('texto muito longo');
      return $s;
    case 'textoOpc':
      if (!is_scalar($v)) $falha('texto inválido');
      $s = trim((string)$v);
      if (mb_strlen($s) > ($r['max'] ?? 5000)) $falha('texto muito longo');
      return $s;
    case 'urlOpc':
      // Só endereços http(s) ou caminhos do próprio sistema: bloqueia javascript:, data:, vbscript: etc. (XSS em links)
      if (!is_scalar($v)) $falha('endereço inválido');
      $s = trim((string)$v);
      if (mb_strlen($s) > ($r['max'] ?? 500)) $falha('endereço muito longo');
      if (preg_match('/[\x00-\x20<>"\'`]/', $s)) $falha('endereço inválido');
      if (!preg_match('#^https?://[^/]#i', $s) && !preg_match('#^/(?!/)#', $s)) $falha('use um endereço que comece com https:// (ou envie o arquivo)');
      return $s;
    case 'email': case 'emailOpc':
      $s = mb_strtolower(trim((string)$v));
      if (!filter_var($s, FILTER_VALIDATE_EMAIL)) $falha('e-mail inválido');
      return $s;
    case 'data': case 'dataOpc':
      if (!dataValida($v)) $falha('data inválida (use AAAA-MM-DD)');
      return $v;
    case 'hora': case 'horaOpc':
      if (!is_string($v) || !preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $v)) $falha('horário inválido');
      return $v;
    case 'uuid': case 'uuidOpc':
      if (!is_string($v) || !preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $v)) $falha('identificador inválido');
      return strtolower($v);
    case 'dinheiro': case 'dinheiroOpc': case 'numero': case 'numeroOpc': case 'inteiro': case 'inteiroOpc':
      if ($vazio || is_bool($v) || !is_numeric(is_string($v) ? trim($v) : $v)) $falha('valor numérico obrigatório');
      $n = (float)$v;
      if (!is_finite($n)) $falha('número inválido');
      if (str_starts_with($tipo, 'inteiro')) {
        if (floor($n) != $n) $falha('deve ser um número inteiro');
        $n = (int)$n;
      }
      $min = $r['min'] ?? (str_starts_with($tipo, 'dinheiro') ? 0 : null);
      if ($min !== null && $n < $min) $falha('não pode ser negativo');
      if (!empty($r['positivo']) && $n <= 0) $falha('deve ser maior que zero');
      $max = $r['max'] ?? (str_starts_with($tipo, 'dinheiro') ? 1e10 : null);
      if ($max !== null && $n > $max) $falha($r['msgMax'] ?? 'valor acima do permitido');
      return $n;
    case 'perc':
      if ($vazio || !is_numeric($v)) $falha('valor numérico obrigatório');
      $n = (float)$v;
      if ($n < 0) $falha('não pode ser negativo');
      if ($n > ($r['max'] ?? 0.9999)) $falha('deve ser menor que 100%');
      return $n;
    case 'bool':
      if (is_bool($v)) return $v;
      if ($v === 1 || $v === '1' || $v === 'true' || $v === 'on') return true;
      if ($v === 0 || $v === '0' || $v === 'false' || $v === '' || $v === null) return false;
      return (bool)$v;
    case 'enum':
      if (!in_array($v, $r['valores'], true)) $falha('opção inválida');
      return $v;
    case 'lista':
      if (!is_array($v) || !array_is_list($v)) $falha('lista inválida');
      if (count($v) < ($r['min'] ?? 0)) $falha($r['msgMin'] ?? 'lista vazia');
      if (!isset($r['item'])) return $v;
      $res = [];
      foreach ($v as $i => $item) {
        try { $res[] = validar($r['item'], $item); }
        catch (HttpErro $e) { throw new InvalidArgumentException("item " . ($i + 1) . ': ' . implode('; ', (array)$e->detalhes)); }
      }
      return $res;
    case 'json':
      return $v;
  }
  throw new RuntimeException('tipo de validação desconhecido: ' . $tipo);
}

// Atalhos de esquema
function T(int $max = 5000, int $min = 1, ?string $msg = null): array { return ['texto', 'max' => $max, 'min' => $min, 'msg' => $msg]; }
function TO(int $max = 5000): array { return ['textoOpc', 'max' => $max]; }
/** Endereço (link ou imagem) opcional e seguro. */
function URLO(int $max = 500): array { return ['urlOpc', 'max' => $max]; }
const DATA = ['data'];
const DATAO = ['dataOpc'];
const UUIDO = ['uuidOpc'];
function UUIDR(string $msg = 'identificador inválido'): array { return ['uuid', 'msg' => $msg]; }
const DIN = ['dinheiro'];
const PERC = ['perc'];
