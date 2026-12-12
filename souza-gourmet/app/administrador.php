<?php
/**
 * Procedimento seguro para criar ou promover ADMINISTRADORES. Roda somente no terminal do servidor
 * (a pasta app/ é bloqueada para o navegador e o script recusa qualquer execução fora do terminal).
 * Não existe tela nem rota da API que crie administradores.
 *
 * Uso (na pasta do sistema, ex.: C:\xampp\htdocs\viver-de-confeitaria):
 *   Listar confeitarias:      php app/administrador.php --listar
 *   Criar administrador:      php app/administrador.php --email=ana@exemplo.com --nome="Ana" [--loja=slug-da-loja]
 *   Promover conta existente: php app/administrador.php --email=ana@exemplo.com --promover
 *   Nova confeitaria + admin: php app/administrador.php --email=... --nome=... --nova-confeitaria="Doces da Ana"
 * A senha é pedida no terminal (sem aparecer). Para automação: variável de ambiente VDC_SENHA_ADMIN.
 * Toda criação/promoção fica registrada na auditoria da confeitaria.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(403); exit('Acesso negado.'); }
require __DIR__ . '/carregar.php';

function sair(string $msg, int $codigo = 1): never { fwrite($codigo ? STDERR : STDOUT, $msg . "\n"); exit($codigo); }
function pedirSenha(): string {
  $s = getenv('VDC_SENHA_ADMIN');
  if (is_string($s) && $s !== '') return $s;
  echo 'Senha do administrador: ';
  if (DIRECTORY_SEPARATOR === '/') { system('stty -echo'); $s = trim((string)fgets(STDIN)); system('stty echo'); echo "\n"; }
  else $s = trim((string)fgets(STDIN)); // Windows: o terminal não oculta a digitação
  return $s;
}

$o = getopt('', ['email::', 'nome::', 'loja::', 'promover', 'listar', 'nova-confeitaria::']);
try {
  garantirMigracoes();
  if (isset($o['listar'])) {
    foreach (Db::todos('SELECT c.nome, c.slug, (SELECT count(*) FROM usuarios u WHERE u.confeitaria_id = c.id AND u.papel = \'admin\' AND u.ativo = 1) AS admins FROM confeitarias c ORDER BY c.created_at') as $c)
      echo "- {$c['nome']}  (loja: {$c['slug']}, administradores ativos: {$c['admins']})\n";
    exit(0);
  }
  $email = mb_strtolower(trim((string)($o['email'] ?? '')));
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) sair('Informe --email=endereco@valido');

  Db::iniciar();
  $existente = Db::um('SELECT id, nome, papel, confeitaria_id, removido_em FROM usuarios WHERE email = :e', ['e' => $email]);
  if (isset($o['promover'])) {
    if (!$existente || $existente['removido_em']) sair('Não existe conta ativa com este e-mail.');
    if ($existente['papel'] === 'admin') sair('Esta conta já é de administrador.', 0);
    Ctx::$cid = $existente['confeitaria_id']; Db::exec('SET @cid = :c', ['c' => Ctx::$cid]);
    Db::exec("UPDATE usuarios SET papel = 'admin', ativo = 1 WHERE id = :id", ['id' => $existente['id']]);
    auditar('promover_administrador', 'usuarios', $existente['id'], 'Procedimento do sistema (terminal)', ['papel_anterior' => $existente['papel']]);
    Db::confirmar();
    sair("{$existente['nome']} agora é administrador(a).", 0);
  }
  if ($existente) sair('Já existe uma conta com este e-mail. Para torná-la administradora use --promover.');
  $nome = trim((string)($o['nome'] ?? ''));
  if (mb_strlen($nome) < 2) sair('Informe --nome="Nome do administrador"');
  $senha = validarSenha(pedirSenha());

  if (isset($o['nova-confeitaria'])) {
    $nc = trim((string)$o['nova-confeitaria']);
    if (mb_strlen($nc) < 2) sair('Informe o nome em --nova-confeitaria="..."');
    $cid = uuid();
    Db::exec('INSERT INTO confeitarias (id, nome, slug) VALUES (:id, :n, :s)', ['id' => $cid, 'n' => $nc, 's' => gerarSlug($nc) . '-' . substr($cid, 0, 6)]);
    $nova = true;
  } else {
    $c = isset($o['loja']) ? Db::um('SELECT id FROM confeitarias WHERE slug = :s', ['s' => $o['loja']]) : null;
    if (!isset($o['loja'])) { $l = Db::todos('SELECT id FROM confeitarias LIMIT 2'); $c = count($l) === 1 ? $l[0] : null; }
    if (!$c) sair('Informe a confeitaria com --loja=slug (veja: php app/administrador.php --listar) ou use --nova-confeitaria="Nome".');
    $cid = $c['id']; $nova = false;
  }
  $uid = uuid();
  Db::exec("INSERT INTO usuarios (id, confeitaria_id, nome, email, senha_hash, papel, preferencias) VALUES (:id, :c, :n, :e, :h, 'admin', '{}')",
    ['id' => $uid, 'c' => $cid, 'n' => $nome, 'e' => $email, 'h' => password_hash($senha, PASSWORD_BCRYPT, ['cost' => 12])]);
  Ctx::definir($cid, $uid, 'admin');
  if ($nova) semearConfeitaria();
  Ctx::$uid = null; // a ação é do sistema, não do próprio usuário criado
  auditar('criar_administrador', 'usuarios', $uid, 'Procedimento do sistema (terminal)', ['nome' => $nome]);
  Db::confirmar();
  sair("Administrador(a) $nome criado(a). Já pode entrar com $email.", 0);
} catch (HttpErro $e) {
  Db::desfazer();
  sair('Erro: ' . $e->getMessage());
} catch (Throwable $e) {
  Db::desfazer();
  sair('Erro: ' . $e->getMessage());
}
