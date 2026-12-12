<?php
/**
 * Aparência e personalização: cada usuário escolhe o próprio tema (salvo no banco, em usuarios.preferencias);
 * o administrador define o tema padrão da confeitaria para quem ainda não escolheu.
 */
declare(strict_types=1);

const TEMAS = ['original', 'azul', 'azul_escuro', 'escuro', 'preto', 'cinza', 'automatico'];

function validarAparencia(mixed $a): array {
  if (!is_array($a)) erro(400, 'Dados inválidos. aparencia: formato inválido');
  $cor = function (string $k) use ($a): ?string {
    $v = $a[$k] ?? null;
    if ($v === null || $v === '') return null;
    if (!is_string($v) || !preg_match('/^#[0-9a-fA-F]{6}$/', $v)) erro(400, "Dados inválidos. $k: use uma cor no formato #RRGGBB");
    return strtoupper($v);
  };
  $op = function (string $k, array $vals, string $padrao) use ($a): string {
    $v = $a[$k] ?? $padrao;
    if (!in_array($v, $vals, true)) erro(400, "Dados inválidos. $k: valor inválido");
    return $v;
  };
  return [
    'tema' => $op('tema', TEMAS, 'original'),
    'cor_principal' => $cor('cor_principal'),
    'cor_secundaria' => $cor('cor_secundaria'),
    'botoes' => $op('botoes', ['arredondados', 'pilula', 'retos'], 'arredondados'),
    'menu' => $op('menu', ['padrao', 'destacado', 'compacto'], 'padrao'),
    'paineis' => $op('paineis', ['sombra', 'borda', 'plano'], 'sombra'),
    'fundo' => $op('fundo', ['padrao', 'suave', 'liso'], 'padrao'),
    'contraste' => $op('contraste', ['normal', 'alto'], 'normal'),
    'fonte' => $op('fonte', ['normal', 'grande'], 'normal'),
  ];
}

Rotas::get('/aparencia', function () {
  $pref = iaArr(Db::valor('SELECT preferencias FROM usuarios WHERE id = @uid'));
  $padrao = (iaArr(Db::valor('SELECT aparencia_padrao FROM confeitarias WHERE id = @cid')) ?: null);
  return ['propria' => $pref['aparencia'] ?? null, 'padrao' => $padrao, 'temas' => TEMAS];
});

Rotas::put('/aparencia', function () {
  $c = Req::$corpo;
  $pref = iaArr(Db::valor('SELECT preferencias FROM usuarios WHERE id = @uid'));
  if (($c['aparencia'] ?? null) === null) unset($pref['aparencia']); // volta a seguir o padrão da confeitaria
  else $pref['aparencia'] = validarAparencia($c['aparencia']);
  Db::exec('UPDATE usuarios SET preferencias = :p WHERE id = @uid', ['p' => json_encode((object)$pref, JSON_UNESCAPED_UNICODE)]);
  return ['aparencia' => $pref['aparencia'] ?? null];
});

Rotas::put('/aparencia/padrao', function () {
  exigirPapel('admin');
  $a = Req::$corpo['aparencia'] ?? null;
  $v = $a === null ? null : validarAparencia($a);
  Db::exec('UPDATE confeitarias SET aparencia_padrao = :a WHERE id = @cid', ['a' => $v === null ? null : json_encode($v)]);
  auditar('aparencia_padrao', 'confeitarias', Ctx::$cid, null, $v);
  return ['padrao' => $v];
});
