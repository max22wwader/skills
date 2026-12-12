<?php
/** Carrega todos os módulos da API (usado pelo ponto de entrada, pelo agendador e pelo instalador). */
declare(strict_types=1);

require_once __DIR__ . '/nucleo.php';
require_once __DIR__ . '/http.php';
require_once __DIR__ . '/migracoes.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/modulos/servicos.php';
require_once __DIR__ . '/modulos/seed.php';
require_once __DIR__ . '/modulos/recursos.php';
require_once __DIR__ . '/modulos/operacao.php';
require_once __DIR__ . '/modulos/comercial.php';
require_once __DIR__ . '/modulos/analise.php';
require_once __DIR__ . '/modulos/inteligencia.php';
require_once __DIR__ . '/modulos/equipe.php';
require_once __DIR__ . '/modulos/vendas.php';
require_once __DIR__ . '/modulos/loja.php';
require_once __DIR__ . '/modulos/financeiro_completo.php';
require_once __DIR__ . '/backup.php';
require_once __DIR__ . '/modulos/backups.php';
require_once __DIR__ . '/agendador.php';
require_once __DIR__ . '/ia/carregar.php';
require_once __DIR__ . '/modulos/ia.php';
require_once __DIR__ . '/modulos/aparencia.php';
require_once __DIR__ . '/seguranca.php';
require_once __DIR__ . '/modulos/central_seguranca.php';
require_once __DIR__ . '/modulos/posts.php';
require_once __DIR__ . '/modulos/atualizacoes.php';
require_once __DIR__ . '/modulos/arquivos_codigos.php';

/*
 * EXTENSÕES (módulos instalados por pacotes da Central de Atualizações, sem alterar este arquivo):
 *   app/extensoes/<nome>/extensao.json   {"nome": "...", "versao": "1.0.0", "contrato": 1, "ativa": true, "descricao": "..."}
 *   app/extensoes/<nome>/modulo.php      rotas (Rotas::get/post/...) e funções do módulo
 * Uma extensão só é carregada se declarar um contrato compatível com este programa. Para desativar sem remover: "ativa": false.
 */
const CONTRATO_MODULOS = 1;
function extensoesCarregadas(): array {
  static $lista = null;
  if ($lista !== null) return $lista;
  $lista = [];
  foreach (glob(__DIR__ . '/extensoes/*/extensao.json') ?: [] as $arq) {
    $dir = dirname($arq);
    $info = json_decode((string)file_get_contents($arq), true);
    $nome = basename($dir);
    if (!is_array($info) || !preg_match('/^[a-z0-9_-]{1,60}$/', $nome)) { error_log("[extensoes] $nome: extensao.json inválido"); continue; }
    if (($info['ativa'] ?? true) !== true) continue;
    if ((int)($info['contrato'] ?? 0) !== CONTRATO_MODULOS) { error_log("[extensoes] $nome: contrato incompatível"); continue; }
    if (!is_file("$dir/modulo.php")) continue;
    require_once "$dir/modulo.php";
    $lista[] = ['nome' => $nome, 'versao' => (string)($info['versao'] ?? ''), 'descricao' => (string)($info['descricao'] ?? '')];
  }
  return $lista;
}
extensoesCarregadas();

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
