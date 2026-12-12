<?php
/** Carrega todos os módulos da API (usado pelo ponto de entrada, pelo agendador e pelo instalador). */
declare(strict_types=1);

require_once __DIR__ . '/nucleo.php';
require_once __DIR__ . '/http.php';
require_once __DIR__ . '/migracoes.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/modulos/servicos.php';
require_once __DIR__ . '/modulos/seed.php';
require_once __DIR__ . '/modulos/arquivos.php';
require_once __DIR__ . '/modulos/pedidos_cliente.php';
require_once __DIR__ . '/modulos/loja.php';
require_once __DIR__ . '/backup.php';
require_once __DIR__ . '/agendador.php';
require_once __DIR__ . '/seguranca.php';

/** Configurações globais aplicadas por pacotes de atualização (seção "configuracoes" do manifesto). */
function configGlobal(string $chave, mixed $padrao = null): mixed {
  static $cache = null;
  if ($cache === null) {
    $cache = [];
    try {
      foreach (Db::pdo()->query("SELECT chave, valor FROM plataforma_estado WHERE chave LIKE 'global.%'")->fetchAll() as $r) $cache[substr($r['chave'], 7)] = $r['valor'];
    } catch (Throwable) {}
  }
  return $cache[$chave] ?? $padrao;
}
