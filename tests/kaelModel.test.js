'use strict';
const test = require('node:test');
const assert = require('node:assert');
const K = require('../src/kaelModel');

// Cabeçalho glTF 2.0 mínimo: magic "glTF", versão 2, tamanho total.
function header(size, { magic = K.GLB_MAGIC, version = 2, declared = size } = {}) {
  const b = new ArrayBuffer(12), dv = new DataView(b);
  dv.setUint32(0, magic, true); dv.setUint32(4, version, true); dv.setUint32(8, declared, true);
  return b;
}
const ok = (name = 'kael.glb', size = 1000) => ({ name, size, header: header(size) });

test('aceita um .glb válido (glTF 2.0, tamanho declarado bate)', () => {
  assert.deepEqual(K.checkGlbFile(ok()), { ok: true });
  assert.equal(K.checkGlbFile({ name: 'KAEL.GLB', size: 1000, header: header(1000) }).ok, true);
});

test('recusa extensão que não é .glb', () => {
  const r = K.checkGlbFile({ name: 'kael.fbx', size: 1000, header: header(1000) });
  assert.equal(r.ok, false);
  assert.match(r.reason, /\.glb/);
});

test('recusa arquivo vazio e arquivo acima de 25 MB', () => {
  assert.equal(K.checkGlbFile({ name: 'a.glb', size: 0, header: header(0) }).ok, false);
  const big = K.GLB_MAX_BYTES + 1;
  const r = K.checkGlbFile({ name: 'a.glb', size: big, header: header(big) });
  assert.equal(r.ok, false);
  assert.match(r.reason, /25 MB/);
  assert.equal(K.checkGlbFile({ name: 'a.glb', size: K.GLB_MAX_BYTES, header: header(K.GLB_MAX_BYTES) }).ok, true);
});

test('recusa magic errado, versão diferente de 2 e cabeçalho incompleto', () => {
  assert.equal(K.checkGlbFile({ name: 'a.glb', size: 1000, header: header(1000, { magic: 0x12345678 }) }).ok, false);
  const v1 = K.checkGlbFile({ name: 'a.glb', size: 1000, header: header(1000, { version: 1 }) });
  assert.equal(v1.ok, false);
  assert.match(v1.reason, /2\.0/);
  assert.equal(K.checkGlbFile({ name: 'a.glb', size: 1000, header: new ArrayBuffer(4) }).ok, false);
  assert.equal(K.checkGlbFile({ name: 'a.glb', size: 1000, header: null }).ok, false);
});

test('recusa arquivo truncado (tamanho declarado diferente do real)', () => {
  const r = K.checkGlbFile({ name: 'a.glb', size: 1000, header: header(1000, { declared: 4000 }) });
  assert.equal(r.ok, false);
  assert.match(r.reason, /incompleto/);
});

test('entrada inválida não lança exceção', () => {
  assert.equal(K.checkGlbFile(null).ok, false);
  assert.equal(K.checkGlbFile({}).ok, false);
});

test('status do modelo: procedural por padrão e nome do arquivo quando carregado', () => {
  assert.deepEqual(K.kaelModelStatus(undefined), { text: 'Modelo de blocos (procedural). Você pode carregar um .glb.', active: 'procedural' });
  assert.equal(K.kaelModelStatus({ source: 'procedural' }).active, 'procedural');
  assert.deepEqual(K.kaelModelStatus({ source: 'glb', name: 'kael.glb' }), { text: 'Modelo carregado: kael.glb', active: 'glb' });
  // glb sem nome não deve aparecer como carregado sem identificação
  assert.equal(K.kaelModelStatus({ source: 'glb' }).active, 'procedural');
});
