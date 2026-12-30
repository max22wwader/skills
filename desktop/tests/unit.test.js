'use strict';
const test = require('node:test'), A = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const C = require('../src/config');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-'));
const S = n => JSON.stringify({ coins: n, weapons: {} });

test('config invalida volta ao padrao campo a campo', () => {
  A.deepEqual(C.validar('x'), C.PADRAO);
  const c = C.validar({ modo: 'hack', fps: 60, sensibilidade: 99, janela: { x: 0, y: 0, width: 5, height: 5 }, extra: 1 });
  A.equal(c.modo, 'janela'); A.equal(c.fps, 60); A.equal(c.sensibilidade, 3); A.equal(c.janela, null); A.ok(!('extra' in c));
});
test('teclas repetidas ou malformadas sao recusadas', () => {
  A.deepEqual(C.validar({ teclas: { KeyF: 'KeyU', KeyR: 'KeyU' } }).teclas, {});
  A.deepEqual(C.validar({ teclas: { KeyF: '<x>' } }).teclas, {});
  A.deepEqual(C.validar({ teclas: { KeyF: 'KeyU' } }).teclas, { KeyF: 'KeyU' });
});
test('config corrompida em disco nao derruba o app', () => {
  const f = path.join(tmp(), 'config.json'); fs.writeFileSync(f, '{quebrado'); A.deepEqual(C.lerConfig(f), C.PADRAO);
});
test('save: recusa lixo, mantem copia anterior e recupera dela', () => {
  const f = path.join(tmp(), 'saves', 'save.json');
  A.ok(!C.gravarSave(f, 'lixo')); A.ok(!C.gravarSave(f, '[]')); A.equal(C.lerSave(f), null);
  A.ok(C.gravarSave(f, S(1))); A.ok(C.gravarSave(f, S(2))); A.equal(C.lerSave(f), S(2));
  fs.writeFileSync(f, '{cortado'); A.equal(C.lerSave(f), S(1));
});
test('save adulterado e recusado; copias diarias ficam limitadas a 7 e servem de recuperacao', () => {
  const f = path.join(tmp(), 'saves', 'save.json');
  A.ok(!C.gravarSave(f, '{"coins":1,"weapons":{},"__proto__":{"x":1}}')); A.ok(!C.gravarSave(f, '{"coins":1,"weapons":{"\\u005f_proto__":{}}}'));
  A.ok(!C.gravarSave(f, JSON.stringify({ coins: 1, weapons: {}, x: 'a'.repeat(9e6) })));
  C.gravarSave(f, S(1)); C.gravarSave(f, S(2));
  for (let d = 1; d <= 9; d++) C.copiaDiaria(f, S(100 + d), '2020-01-0' + d);
  const l = fs.readdirSync(path.join(path.dirname(f), 'copias')); A.equal(l.length, 7); A.ok(!l.includes('save-2020-01-01.json'));
  fs.writeFileSync(f, '{x'); fs.writeFileSync(f + '.bak', '{x'); A.equal(C.lerSave(f), S(1));
  A.ok(C.gravarSave(f, S(3))); A.equal(fs.readFileSync(f + '.corrompido', 'utf8'), '{x');
});
test('janela cabe na area util em todas as resolucoes e densidades', () => {
  for (const [w, h] of [[1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440], [3840, 2160]]) for (const f of [1, 1.25, 1.5, 2])
    for (const t of C.OPCOES.tamanho) {
      const area = { width: Math.round(w / f), height: Math.round(h / f) - 40 }, r = C.tamanhoJanela(t, area, f);
      A.ok(r.width <= area.width && r.height <= area.height && r.width > 300, `${w}x${h}@${f} ${t}`);
    }
});
test('posicao salva fora dos monitores e ignorada', () => {
  const a = [{ x: 0, y: 0, width: 1920, height: 1040 }];
  A.ok(C.visivel({ x: 100, y: 100, width: 800, height: 450 }, a)); A.ok(!C.visivel({ x: 2500, y: 100, width: 800, height: 450 }, a));
});
test('caminhos nao escapam da pasta do jogo', () => {
  const r = path.resolve('/x/jogo');
  A.equal(C.resolverArquivo(r, '/index.html'), path.join(r, 'index.html'));
  for (const p of ['/..%5c..%5cwin.ini', '/C:%5cx', '/%00', '/%zz', '/']) A.equal(C.resolverArquivo(r, p), null);
  A.ok(C.resolverArquivo(r, '/%2e%2e/%2e%2e/etc/passwd').startsWith(r));
});
test('loja: entre a copia em Documentos e o save da versao comum, vale o mais novo', () => {
  const a = path.join(tmp(), 'a.json'), b = path.join(tmp(), 'b.json'), T = (c, t) => JSON.stringify({ coins: c, weapons: {}, _t: t });
  A.equal(C.saveMaisNovo([a, b]), null);
  C.gravarSave(b, T(2, 20)); A.equal(C.saveMaisNovo([a, b]), T(2, 20));
  C.gravarSave(a, T(1, 30)); A.equal(C.saveMaisNovo([a, b]), T(1, 30));
  fs.writeFileSync(a, 'lixo'); A.equal(C.saveMaisNovo([a, b]), T(2, 20));
});
