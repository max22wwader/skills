'use strict';
const { app, BaseWindow, WebContentsView, Menu, protocol, session, ipcMain, screen, shell, dialog } = require('electron');
const fs = require('fs'), path = require('path');
const C = require('./config');

const LOJA = !!process.windowsStore; // instalado pela Microsoft Store
const NOME = LOJA ? 'Aetherion: As Cinzas da Trama' : 'Aetherion Soulknight';
const RAIZ = path.join(__dirname, '..', 'jogo');
const ORIGEM = 'jogo://app', INICIO = ORIGEM + '/index.html';
const ICONE = path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };
const CSP = `default-src 'none'; script-src 'self' ${JSON.parse(fs.readFileSync(path.join(RAIZ, 'csp.json'), 'utf8')).join(' ')}; style-src 'unsafe-inline'; img-src 'self' data: blob:; media-src data: blob:; connect-src data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;

if (!LOJA) app.setAppUserModelId('com.aetherion.jogo'); // igual ao appId do instalador: agrupa janela e atalho na barra de tarefas
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
for (const s of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability']) app.commandLine.appendSwitch(s); // jogo offline: nenhum trafego de fundo
protocol.registerSchemesAsPrivileged([{ scheme: 'jogo', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

// pasta fixa, independente do nome comercial: os saves sobrevivem a mudancas de nome
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), LOJA ? 'Aetherion Loja' : 'Aetherion'));
// O Windows apaga os dados de um app da Loja ao desinstalar. Por isso ha uma copia do save em Documentos, e a primeira
// abertura aproveita essa copia ou o save da versao comum, que so e lido.
const COPIA = LOJA ? path.join(app.getPath('documents'), 'Aetherion As Cinzas da Trama', 'save.json') : null;
const dados = app.getPath('userData');
const ARQ = { config: path.join(dados, 'config.json'), save: path.join(dados, 'saves', 'save.json'), log: path.join(dados, 'logs', 'aetherion.log') };
let cfg, win = null, view = null, trocando = false, saindo = false, prontoParaSair = false, quedas = 0, tGravar = null;

function registrar(...m) {
  try {
    fs.mkdirSync(path.dirname(ARQ.log), { recursive: true });
    if (fs.existsSync(ARQ.log) && fs.statSync(ARQ.log).size > 512 * 1024) fs.renameSync(ARQ.log, ARQ.log + '.1');
    fs.appendFileSync(ARQ.log, new Date().toISOString() + ' ' + m.map(x => (x && x.stack) || String(x)).join(' ').slice(0, 2000) + '\n');
  } catch {}
}
process.on('uncaughtException', e => registrar('ERRO', e));
process.on('unhandledRejection', e => registrar('ERRO', e));

function gravarConfig() { clearTimeout(tGravar); tGravar = null; try { C.gravarAtomico(ARQ.config, JSON.stringify(cfg, null, 1)); } catch (e) { registrar('config', e); } }
const agendar = () => { clearTimeout(tGravar); tGravar = setTimeout(gravarConfig, 400); };
const enviar = (canal, v) => { if (view && !view.webContents.isDestroyed()) view.webContents.send(canal, v); };

function lembrarJanela() {
  if (!win || win.isDestroyed() || trocando || cfg.modo !== 'janela' || win.isFullScreen() || win.isMinimized()) return;
  cfg.janela = { ...win.getNormalBounds(), max: win.isMaximized() }; agendar();
}
function ajustarView() {
  if (!win || win.isDestroyed()) return;
  const { width, height } = win.getContentBounds(); view.setBounds({ x: 0, y: 0, width, height });
}
const monitorAtual = () => win && !win.isDestroyed() ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay();

// O conteudo (view) e reaproveitado: trocar de modo nao recarrega o jogo nem perde a partida.
function criarJanela() {
  const tela = monitorAtual(), semBordas = cfg.modo === 'semBordas', antiga = win, areas = screen.getAllDisplays().map(d => d.workArea);
  const o = { title: NOME, icon: ICONE, backgroundColor: '#0d0c10', show: false, frame: !semBordas, minWidth: 640, minHeight: 360 };
  const guardada = cfg.janela && C.visivel(cfg.janela, areas) ? cfg.janela : null;
  if (semBordas) Object.assign(o, tela.bounds, { resizable: false, thickFrame: false });
  else if (guardada) { const { max, ...b } = guardada; Object.assign(o, b); }
  else Object.assign(o, C.tamanhoJanela(cfg.tamanho, tela.workArea, tela.scaleFactor), { useContentSize: true });
  trocando = true;
  const nova = new BaseWindow(o);
  if (!semBordas && !guardada) centralizar(nova, tela);
  if (antiga) antiga.contentView.removeChildView(view);
  nova.contentView.addChildView(view);
  win = nova;
  if (!semBordas && guardada && guardada.max) nova.maximize();
  if (cfg.modo === 'telaCheia') nova.setFullScreen(true);
  for (const ev of ['resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'restore', 'show'])
    nova.on(ev, () => { if (nova === win) { ajustarView(); setTimeout(ajustarView, 60); lembrarJanela(); } });
  nova.on('move', lembrarJanela);
  nova.on('focus', () => { view.webContents.focus(); enviar('foco', true); });
  nova.on('blur', () => { if (!trocando) enviar('foco', false); });
  nova.on('minimize', () => view.webContents.setAudioMuted(true));
  nova.on('restore', () => view.webContents.setAudioMuted(false));
  nova.on('close', e => { if (nova === win && !prontoParaSair) { e.preventDefault(); sair(); } });
  ajustarView();
  // na criacao o Windows limita a janela a area util; so depois de visivel ela pode cobrir a barra de tarefas
  const cobrir = () => { if (semBordas && nova === win && !nova.isDestroyed()) { nova.setBounds(tela.bounds); ajustarView(); } };
  nova.once('show', () => { cobrir(); setTimeout(cobrir, 200); });
  if (antiga) { nova.show(); antiga.destroy(); }
  nova.focus(); trocando = false;
}
function centralizar(w, tela) {
  const b = w.getBounds(), a = tela.workArea;
  w.setPosition(Math.round(a.x + (a.width - b.width) / 2), Math.max(a.y, Math.round(a.y + (a.height - b.height) / 2)));
}

function aplicar(antes) {
  if (antes.modo !== cfg.modo) {
    if (antes.modo === 'semBordas' || cfg.modo === 'semBordas') criarJanela();
    else win.setFullScreen(cfg.modo === 'telaCheia');
  } else if (antes.tamanho !== cfg.tamanho && cfg.modo === 'janela') {
    if (win.isMaximized()) win.unmaximize();
    const t = monitorAtual(), s = C.tamanhoJanela(cfg.tamanho, t.workArea, t.scaleFactor);
    win.setContentSize(s.width, s.height); centralizar(win, t);
  }
  ajustarView();
}
function definir(parcial) {
  const antes = cfg, p = parcial && typeof parcial === 'object' ? parcial : {};
  cfg = C.validar({ ...antes, ...p, janela: antes.janela });
  if (antes.tamanho !== cfg.tamanho) cfg.janela = null;
  aplicar(antes); gravarConfig();
  return estado();
}
function estado() {
  const t = monitorAtual(), { janela, ...c } = cfg;
  return { ...c, resolucoes: C.resolucoesPara(t.workArea, t.scaleFactor), versao: app.getVersion() };
}

// Fechamento: pede o ultimo save a pagina, espera a confirmacao (ou 2 s) e grava tudo em disco.
function sair() {
  if (saindo) return; saindo = true; lembrarJanela(); gravarConfig();
  const fim = () => {
    if (prontoParaSair) return; prontoParaSair = true;
    try { session.defaultSession.flushStorageData(); } catch {}
    app.quit();
  };
  ipcMain.on('encerrado', e => { if (doJogo(e)) fim(); }); setTimeout(fim, 2000); enviar('encerrar');
}

// so a pagina principal do jogo fala com o sistema
const doJogo = e => !!e.senderFrame && !!view && e.senderFrame === view.webContents.mainFrame && e.senderFrame.url.startsWith(ORIGEM + '/');
function ligarIpc() {
  ipcMain.on('estado', e => { e.returnValue = doJogo(e) ? estado() : null; });
  ipcMain.on('save:ler', e => { e.returnValue = doJogo(e) ? C.lerSave(ARQ.save) || (LOJA ? C.saveMaisNovo([COPIA, path.join(app.getPath('appData'), 'Aetherion', 'saves', 'save.json')]) : null) : null; });
  ipcMain.on('save:gravar', (e, t) => { if (doJogo(e)) try { if (!C.gravarSave(ARQ.save, t)) registrar('save recusado (formato invalido)'); else if (COPIA) C.gravarSave(COPIA, t); } catch (x) { registrar('save', x); } });
  // so le o arquivo que o jogador escolher na janela do sistema
  ipcMain.handle('save:importar', async (e, atual) => {
    if (!doJogo(e)) return null;
    const r = await dialog.showOpenDialog(win, { title: 'Escolha o arquivo de save', filters: [{ name: 'Save do Aetherion', extensions: ['json'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    const t = C.lerTexto(r.filePaths[0]);
    if (!C.saveValido(t)) { await dialog.showMessageBox(win, { type: 'error', title: NOME, message: 'Este arquivo não é um save do Aetherion.' }); return null; }
    const q = await dialog.showMessageBox(win, { type: 'warning', title: NOME, message: 'Trocar o progresso atual pelo do arquivo?', detail: 'O progresso atual fica guardado na pasta de saves, em "antes-de-importar.json".', buttons: ['Trocar', 'Cancelar'], defaultId: 1, cancelId: 1 });
    if (q.response !== 0) return null;
    try { if (C.saveValido(atual)) C.gravarAtomico(path.join(path.dirname(COPIA || ARQ.save), 'antes-de-importar.json'), atual); } catch (x) { registrar('importar', x); return null; }
    return t;
  });
  ipcMain.on('recarregar', e => { if (doJogo(e)) view.webContents.reload(); });
  ipcMain.handle('definir', (e, p) => doJogo(e) ? definir(p) : null);
  ipcMain.on('sair', e => { if (doJogo(e)) sair(); });
  ipcMain.on('pasta', e => { if (doJogo(e)) { const d = path.dirname(COPIA || ARQ.save); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); } });
}
async function servir(req) {
  const u = new URL(req.url), arq = u.host === 'app' ? C.resolverArquivo(RAIZ, u.pathname) : null, tipo = arq && MIME[path.extname(arq)];
  if (!tipo || req.method !== 'GET') return new Response('', { status: 404 });
  try { return new Response(await fs.promises.readFile(arq), { headers: { 'Content-Type': tipo, 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } }); }
  catch (e) { registrar('arquivo', u.pathname, e); return new Response('', { status: 404 }); }
}
function criarView() {
  view = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !app.isPackaged, spellcheck: false } });
  view.setBackgroundColor('#0d0c10');
  const wc = view.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  for (const ev of ['will-navigate', 'will-frame-navigate', 'will-redirect']) wc.on(ev, e => e.preventDefault());
  wc.on('will-attach-webview', e => e.preventDefault());
  wc.on('console-message', d => { if (d.level === 'error') registrar('pagina', d.message, d.sourceId + ':' + d.lineNumber); });
  wc.on('did-fail-load', (e, cod, desc) => { registrar('falha ao carregar', cod, desc); if (cod !== -3) falha('Não foi possível carregar os arquivos do jogo. Reinstale o aplicativo.'); });
  wc.on('render-process-gone', (e, d) => {
    if (saindo || d.reason === 'clean-exit') return; registrar('processo do jogo caiu', d.reason, d.exitCode);
    if (++quedas <= 2) wc.reload(); else falha('O jogo fechou de forma inesperada mais de uma vez.');
  });
  wc.once('did-finish-load', () => { win.show(); win.focus(); wc.focus(); });
}
function falha(msg) { dialog.showErrorBox(NOME, msg + '\n\nDetalhes: ' + ARQ.log); prontoParaSair = saindo = true; app.quit(); }

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); });
  app.on('window-all-closed', () => { if (!trocando) app.quit(); });
  app.on('before-quit', e => { if (!prontoParaSair && win) { e.preventDefault(); sair(); } });
  app.whenReady().then(async () => {
    cfg = C.lerConfig(ARQ.config);
    Menu.setApplicationMenu(null);
    session.defaultSession.setSpellCheckerDictionaryDownloadURL(ORIGEM + '/nada/'); // sem download de dicionarios
    session.defaultSession.setSpellCheckerEnabled(false);
    session.defaultSession.setPermissionRequestHandler((w, p, ok) => ok(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    // segunda barreira alem da CSP: nada sai para a rede, nem consulta de proxy, e nada e baixado
    session.defaultSession.webRequest.onBeforeRequest((d, ok) => ok({ cancel: !/^(jogo:\/\/app\/|data:|blob:jogo:\/\/app|devtools:)/.test(d.url) }));
    session.defaultSession.on('will-download', e => e.preventDefault());
    await session.defaultSession.setProxy({ mode: 'direct' });
    protocol.handle('jogo', servir);
    ligarIpc(); criarView(); criarJanela();
    screen.on('display-removed', () => { if (cfg.modo === 'janela' && !C.visivel(win.getBounds(), screen.getAllDisplays().map(d => d.workArea))) centralizar(win, screen.getPrimaryDisplay()); });
    return view.webContents.loadURL(INICIO);
  }).catch(e => { registrar('inicio', e); falha('O jogo não pôde ser iniciado.'); });
}
