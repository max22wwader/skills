<?php
/** Painel de backups (somente o administrador principal da instalação). Funções em app/backup.php. */
declare(strict_types=1);

function exigirAdministradorPrincipal(): void {
  exigirPapel('admin');
  if (!administradorPrincipal()) erro(403, 'Somente o administrador principal da instalação gerencia os backups (eles contêm os dados de todas as contas deste servidor).');
}
function backupPorId(string $id): array {
  $b = Db::um('SELECT * FROM backups WHERE id = :id', ['id' => $id]);
  if (!$b) erro(404, 'Backup não encontrado.');
  return $b;
}

Rotas::get('/backups', function () {
  exigirAdministradorPrincipal();
  $erroPasta = null;
  try { $dir = pastaBackups(); } catch (Throwable $e) { $dir = null; $erroPasta = $e->getMessage(); }
  $lista = Db::todos('SELECT b.*, u.nome AS usuario_nome FROM backups b LEFT JOIN usuarios u ON u.id = b.usuario_id ORDER BY b.iniciado_em DESC LIMIT 200');
  foreach ($lista as &$b) $b['arquivo_existe'] = $dir !== null && !$b['removido_em'] && is_file($dir . DIRECTORY_SEPARATOR . $b['arquivo']);
  $cfgArq = config();
  return [
    'configuracao' => configBackup(),
    'pasta' => $dir, 'erro_pasta' => $erroPasta, 'pasta_publica' => $dir !== null && backupNaPastaPublica($dir),
    'copia_externa' => ($cfgArq['backup_externo'] ?? '') ?: null,
    'chave' => !empty($cfgArq['chave_backup']) ? 'config.php' : (is_file(RAIZ_APP . '/chave-backup.php') ? 'app/chave-backup.php' : 'será criada no primeiro backup'),
    'criptografia_disponivel' => function_exists('openssl_encrypt') && in_array('aes-256-gcm', openssl_get_cipher_methods(), true),
    'ultimo_valido' => Db::um("SELECT * FROM backups WHERE status IN ('verificado','integro') AND removido_em IS NULL ORDER BY iniciado_em DESC LIMIT 1"),
    'pendente_semanal' => backupSemanalPendente(),
    'ultima_execucao_agendador' => Db::valor("SELECT valor FROM sistema WHERE chave = 'agendador'"),
    'historico' => $lista,
  ];
});

Rotas::put('/backups/configuracao', function () {
  exigirAdministradorPrincipal();
  $d = validar(['ativo' => ['bool'], 'dia_semana' => ['inteiro', 'min' => 0, 'max' => 6], 'hora' => ['hora'], 'retencao' => ['inteiro', 'min' => 1, 'max' => 520]], Req::$corpo);
  gravarOpcaoSistema('backup_ativo', $d['ativo'] ? '1' : '0');
  gravarOpcaoSistema('backup_dia', (string)$d['dia_semana']);
  gravarOpcaoSistema('backup_hora', substr($d['hora'], 0, 5));
  gravarOpcaoSistema('backup_retencao', (string)$d['retencao']);
  auditar('alterar_config_backup', 'backups', null, null, $d);
  return configBackup();
});

Rotas::post('/backups', function () {
  exigirAdministradorPrincipal();
  try { $b = executarBackup('manual', Ctx::$uid); }
  catch (Throwable $e) { erro(500, $e->getMessage()); }
  auditar('backup_manual', 'backups', $b['id'], null, ['arquivo' => $b['arquivo'], 'status' => $b['status']]);
  criado();
  return $b;
});

Rotas::post('/backups/{id}/verificar', function ($a) {
  exigirAdministradorPrincipal();
  $b = backupPorId($a['id']);
  $arq = pastaBackups() . DIRECTORY_SEPARATOR . $b['arquivo'];
  if ($b['removido_em'] || !is_file($arq)) erro(404, 'O arquivo deste backup não existe mais.');
  try { [$status, $texto] = verificarArquivoBackup($arq, chaveBackup()); }
  catch (Throwable $e) { $status = 'falhou'; $texto = mb_substr('Verificação falhou: ' . $e->getMessage(), 0, 255); }
  Db::exec('UPDATE backups SET status = :s, verificacao = :v, verificado_em = UTC_TIMESTAMP() WHERE id = :id', ['id' => $b['id'], 's' => $status, 'v' => $texto]);
  auditar('verificar_backup', 'backups', $b['id'], null, ['status' => $status]);
  return ['status' => $status, 'verificacao' => $texto];
});

Rotas::get('/backups/{id}/download', function ($a) {
  exigirAdministradorPrincipal();
  $b = backupPorId($a['id']);
  $arq = pastaBackups() . DIRECTORY_SEPARATOR . $b['arquivo'];
  if ($b['removido_em'] || !is_file($arq)) erro(404, 'O arquivo deste backup não existe mais.');
  auditar('download_backup', 'backups', $b['id'], null, ['arquivo' => $b['arquivo']]);
  return new RespostaArquivo($arq, 'application/octet-stream', $b['arquivo']);
});

Rotas::post('/backups/{id}/restaurar', function ($a) {
  exigirAdministradorPrincipal();
  $c = Req::$corpo;
  if (($c['confirmacao'] ?? '') !== 'RESTAURAR') erro(400, 'Digite RESTAURAR para confirmar.');
  if (!password_verify((string)($c['senha'] ?? ''), (string)Db::valor('SELECT senha_hash FROM usuarios WHERE id = @uid'))) erro(400, 'Senha incorreta.');
  $b = backupPorId($a['id']);
  if (!in_array($b['status'], ['verificado', 'integro'], true)) erro(409, 'Só é possível restaurar backups verificados.');
  if ($b['removido_em']) erro(404, 'O arquivo deste backup não existe mais.');
  $uid = Ctx::$uid; $cid = Ctx::$cid;
  auditar('restaurar_backup_inicio', 'backups', $b['id'], null, ['arquivo' => $b['arquivo']]);
  Db::confirmar(); // libera as tabelas desta requisição antes da troca
  try { $r = restaurarBackup($b['arquivo'], $uid); }
  catch (Throwable $e) { Db::iniciar(); error_log('[backup] restauração: ' . $e->getMessage()); erro(500, 'Restauração não concluída: ' . $e->getMessage() . ' Os dados atuais não foram alterados.'); }
  Db::iniciar();
  try {
    Db::exec('SET @cid = :c, @uid = :u', ['c' => $cid, 'u' => $uid]);
    if (Db::valor('SELECT 1 FROM usuarios WHERE id = :u', ['u' => $uid])) auditar('restaurar_backup', 'backups', $b['id'], null, $r);
  } catch (Throwable $e) { error_log('[backup] auditoria pós-restauração: ' . $e->getMessage()); }
  return ['ok' => true] + $r;
});
