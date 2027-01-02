(async function () {
'use strict';
const $ = id => document.getElementById(id), el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
const engine = () => { const x = {}; NUCLEO(x); return x; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, key = (x, z) => x + ',' + z;
const touch = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('toque');
const fatal = m => { $('falha').textContent = m; $('falha').classList.remove('oculto'); $('menu').classList.remove('oculto'); $('novo').disabled = true; };

// ---------- WebGL
const canvas = $('tela'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) return fatal('Este navegador não oferece WebGL 2, que o jogo usa para desenhar. Atualize o navegador ou ligue a aceleração por hardware nas configurações dele.');
// a placa de video pode ser tomada (celular, driver reiniciado): grava, recarrega e volta sozinho ao mesmo mundo
let lost = false;
canvas.addEventListener('webglcontextlost', async e => {
  e.preventDefault();
  if (lost) return;
  lost = true;
  const w = W, last = +sessionStorageGet('vortex.queda');
  if (w && open) { note('Placa de vídeo reiniciada', 'Gravando e voltando ao mundo…'); await flush(w); }
  if (Date.now() - last < 60000) return fatal('A placa de vídeo parou duas vezes seguidas. O mundo está gravado: recarregue a página e escolha a qualidade Leve.');
  try { sessionStorage.setItem('vortex.queda', Date.now()); if (w) sessionStorage.setItem('vortex.volta', w.id); location.reload(); } catch { fatal('O navegador liberou a placa de vídeo. Recarregue a página: o mundo está gravado.'); }
});
const sessionStorageGet = k => { try { return sessionStorage.getItem(k); } catch { return null; } };
const hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
gl.getExtension('OES_texture_float_linear');

let V;
try { V = engine(); V.openPage((k, x, y, z, vol, pitch, ui) => ui ? play(k, .6) : playAt(k, x, y, z, vol, pitch)); } catch (e) { return fatal('O núcleo do jogo não abriu: ' + e.message); }

const quads = gl.createBuffer(), card = placa(gl, quads);
const expand = n => SHADERS[n].replace(/#include (\S+)/g, (_, f) => expand(f));
class Shader {
  constructor(v, f, ...def) {
    const many = card.many && (v === 'bloco.vert' || v === 'sombra.vert');
    const top = t => '#version 300 es\n' + (many && t === gl.VERTEX_SHADER ? '#extension GL_ANGLE_multi_draw : require\n#define MANY ' + card.many + '\n' : ''), head = def.map(d => '#define ' + d + '\n').join('') + 'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler2DShadow;\n';
    this.p = gl.createProgram();
    this.u = {};
    this.old = {};
    this.src = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, n]) => {
      const s = gl.createShader(t);
      gl.shaderSource(s, top(t) + head + (SHADERS[n] ? expand(n) : n));
      gl.compileShader(s);
      gl.attachShader(this.p, s);
      return [s, n];
    });
    gl.linkProgram(this.p);
  }
  use() {
    if (this.src) {
      if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) throw new Error('shader ' + this.src.map(([s, n]) => n.slice(0, 12) + ': ' + (gl.getShaderInfoLog(s) || '')).join(' ') + gl.getProgramInfoLog(this.p));
      for (const [s] of this.src) gl.deleteShader(s);
      this.src = null;
      for (let i = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS); i--;) {
        const a = gl.getActiveUniform(this.p, i), n = a.name.replace('[0]', '');
        this.u[n] = [gl.getUniformLocation(this.p, a.name), a.type];
      }
    }
    gl.useProgram(this.p);
    return this;
  }
  set(n, ...v) {
    const u = this.u[n];
    if (!u) return this;
    const a = v.length === 1 ? v[0] : v;
    if (!card.changed(this.old, n, a)) return this;
    switch (u[1]) {
      case gl.FLOAT: gl.uniform1f(u[0], a); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u[0], a); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(u[0], a); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(u[0], a); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u[0], false, a); break;
      default: gl.uniform1i(u[0], a);
    }
    return this;
  }
}

function target(w, h, color, depth, compare) {
  const t = { w, h, fb: gl.createFramebuffer() }, tex = (i, f, e, y, at, filt) => {
    const x = gl.createTexture();
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, e, null);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, filt);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, x, 0);
    return x;
  };
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
  if (color) t.color = hdr ? tex(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, 0, gl.COLOR_ATTACHMENT0, gl.LINEAR) : tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 0, gl.COLOR_ATTACHMENT0, gl.LINEAR);
  if (depth) {
    t.depth = tex(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, 0, gl.DEPTH_ATTACHMENT, compare ? gl.LINEAR : gl.NEAREST);
    if (compare) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  }
  gl.drawBuffers([color ? gl.COLOR_ATTACHMENT0 : gl.NONE]);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('alvo de desenho incompleto');
  t.bind = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, w, h); };
  t.free = () => { gl.deleteFramebuffer(t.fb); gl.deleteTexture(t.color || null); gl.deleteTexture(t.depth || null); };
  return t;
}

function halfTex(p, s) {
  const h = s >> 1, o = new Int32Array(h * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
    let a = 0, r = 0, g = 0, b = 0;
    for (let k = 0; k < 4; k++) {
      const c = p[(y * 2 + (k >> 1)) * s + x * 2 + (k & 1)], q = c >>> 24;
      a += q; r += (c >> 16 & 255) * q; g += (c >> 8 & 255) * q; b += (c & 255) * q;
    }
    if (a) o[y * h + x] = Math.min(255, (a >> 2) + (a < 1020 ? 28 : 0)) << 24 | (r / a | 0) << 16 | (g / a | 0) << 8 | b / a | 0;
  }
  return o;
}
const pick = (p, s) => { const h = s >> 1, o = new Int32Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) o[y * h + x] = p[y * 2 * s + x * 2]; return o; };
const bytes = p => { const b = new Uint8Array(p.length * 4); for (let i = 0; i < p.length; i++) { const c = p[i]; b[i * 4] = c >> 16; b[i * 4 + 1] = c >> 8; b[i * 4 + 2] = c; b[i * 4 + 3] = c >>> 24; } return b; };
function texLayer(i, p, down) {
  for (let l = 0, s = 32; l < 5; l++, s >>= 1) {
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, i, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes(p));
    if (l < 4) p = down(p, s);
  }
}
/** Camadas dos icones 3D, que o menu nao usa: entram aos poucos depois que ele aparece, ou todas ao entrar num mundo. */
const waits = new Set();
for (let i = 0; i < V.layers(); i++) if (V.late(i)) waits.add(i);
function fillLayers(ms) {
  const end = performance.now() + ms;
  for (const i of waits) {
    if (performance.now() > end) { setTimeout(fillLayers, 30, 8); return; }
    gl.activeTexture(gl.TEXTURE0); texLayer(i, V.pixels(i), halfTex);
    if (matsOn) { gl.activeTexture(gl.TEXTURE4); texLayer(i, V.material(i), pick); }
    waits.delete(i);
  }
}
function texArray(unit, get, down) {
  const n = V.layers(), t = gl.createTexture(), G = gl.TEXTURE_2D_ARRAY;
  if (n > gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)) throw new Error('a placa de vídeo aceita poucas camadas de textura (são necessárias ' + n + ')');
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(G, t);
  gl.texStorage3D(G, 5, gl.RGBA8, 32, 32, n);
  for (let i = 0; i < n; i++) if (!waits.has(i)) texLayer(i, get(i), down);
  gl.texParameteri(G, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
  gl.texParameteri(G, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(G, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(G, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

const M = {
  mul(a, b) { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k]; return r; },
  persp(fov, asp, n, f) { const r = new Float32Array(16), t = 1 / Math.tan(fov / 2); r[0] = t / asp; r[5] = t; r[10] = (f + n) / (n - f); r[11] = -1; r[14] = 2 * f * n / (n - f); return r; },
  inv(m) {
    const a = [], o = new Float32Array(16);
    for (let r = 0; r < 4; r++) a.push([m[r], m[4 + r], m[8 + r], m[12 + r], +(r === 0), +(r === 1), +(r === 2), +(r === 3)]);
    for (let c = 0; c < 4; c++) {
      let p = c;
      for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
      [a[c], a[p]] = [a[p], a[c]];
      const d = a[c][c];
      for (let k = 0; k < 8; k++) a[c][k] /= d;
      for (let r = 0; r < 4; r++) if (r !== c) { const f = a[r][c]; for (let k = 0; k < 8; k++) a[r][k] -= f * a[c][k]; }
    }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c];
    return o;
  }
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

// ---------- configuracoes
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('vortex.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('vortex.' + k, JSON.stringify(v)); } catch { } } };
const BASE = { q: touch ? 0 : 1, r: touch ? 5 : 8, sens: 11, vol: 70, mapa: 1, nit: 1, mus: 55, fov: 75, bri: 50, px: 0, bob: 1, shake: 1, inv: 0, vib: 1, cam: 0, hud: 100, dedo: 85, bus: 1, mis: 1, med: 1, mira: 1, avi: 1, dano: 1, fps: 0, diag: 0, forte: 0, texto: 0, calmo: matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 0, pulo: touch ? 1 : 0, keys: {} };
// [chave, id, texto, tipo, extras]; tudo aqui age na hora
const PAGES = {
  Controles: [['sens', 'sens', 'Sensibilidade', 2, 30], ['inv', 'c_inv', 'Inverter olhar para cima e para baixo'], ['pulo', 'c_pulo', 'Subir degraus sozinho'], ['vib', 'c_vib', 'Vibrar ao levar dano (celular e controle)'], ['dedo', 'c_dedo', 'Opacidade dos botões de toque', 25, 100, '%'], 'teclas'],
  Tela: [['hud', 'c_hud', 'Tamanho do painel de jogo', 70, 140, '%'], ['bus', 'c_bus', 'Bússola'], ['mapa', 'c_mapa', 'Minimapa', { '-1': 'Escondido', 0: 'Perto', 1: 'Médio', 2: 'Longe' }], ['mis', 'c_mis', 'Missão e encomenda'], ['med', 'c_med', 'Vida, fome, sede e fôlego'], ['mira', 'c_mira', 'Mira'], ['avi', 'c_avi', 'Avisos e itens apanhados'], ['dano', 'c_dano', 'Vermelho ao levar dano'], ['fps', 'c_fps', 'Quadros por segundo'], ['diag', 'c_diag', 'Painel de diagnóstico']],
  Vídeo: [['q', 'qualidade', 'Qualidade', { 0: 'Leve', 1: 'Média', 2: 'Alta' }], ['r', 'alcance', 'Alcance', 3, 14], ['fov', 'c_fov', 'Campo de visão', 60, 105, '°'], ['cam', 'c_cam', 'Câmera', { 0: 'Pelos olhos', 1: 'Atrás do personagem', 2: 'De frente' }], ['bri', 'c_bri', 'Claridade no escuro', 0, 100, '%'], ['px', 'c_px', 'Resolução', { 0: 'Conforme a qualidade', 1: '1×', 1.5: '1,5×', 2: '2×' }], ['nit', 'nitidez', 'Baixar a nitidez quando o jogo ficar lento'], ['bob', 'c_bob', 'Balanço ao andar'], ['shake', 'c_shake', 'Tremor em golpes e explosões']],
  Som: [['vol', 'volume', 'Volume geral', 0, 100, '%'], ['mus', 'musica', 'Música', 0, 100, '%']],
  Acessibilidade: [['forte', 'c_forte', 'Contraste alto'], ['texto', 'c_texto', 'Texto maior'], ['calmo', 'c_calmo', 'Interface sem animações']]
};
/** Opcao guardada que falta, sobra ou esta fora do limite vale o padrao: nada guardado pode impedir a pagina de abrir. */
function readCfg() {
  const had = store.get('cfg', {}), c = { ...BASE, keys: {} };
  for (const l of Object.values(PAGES)) for (const [k, , , kind, max] of l) {
    const v = had[k];
    if (!(k in BASE) || typeof v !== 'number' && typeof v !== 'boolean') continue;
    c[k] = kind === undefined ? +!!v : typeof kind === 'number' ? Math.round(clamp(v, kind, max)) : String(v) in kind ? v : BASE[k];
  }
  for (const [k, v] of Object.entries(had.keys || {})) if (typeof v === 'string' && v.length < 24) c.keys[k] = v;
  return c;
}
const cfg = readCfg();

let S = {}, T = {}, sizeKey = '', matsOn = false;
const QUALITY = [{ scale: .75, shadow: 0, water: 1, clouds: 1, bloom: 0, pbr: 0, lights: 4, bits: 1 }, { scale: 1, shadow: 1024, water: 1, clouds: 2, bloom: 1, pbr: 0, lights: 10, bits: 2 }, { scale: 1, shadow: 2048, water: 2, clouds: 2, bloom: 1, pbr: 1, lights: 16, bits: 2 }];
let Q;
function applyQuality() {
  Q = QUALITY[cfg.q];
  for (const s of Object.values(S)) gl.deleteProgram(s.p);
  if (Q.pbr && !matsOn) { texArray(4, i => V.material(i), pick); matsOn = true; }
  const sh = 'SHADOW ' + (Q.shadow === 0 ? 0 : Q.shadow > 1024 ? 8 : 4), pbr = 'PBR ' + Q.pbr;
  S = {
    solid: new Shader('bloco.vert', 'bloco.frag', sh, pbr), cut: new Shader('bloco.vert', 'bloco.frag', sh, pbr, 'CUT'),
    water: new Shader('bloco.vert', 'agua.frag', sh, 'PBR 0', 'WATER ' + Q.water), sky: new Shader('tela.vert', 'ceu.frag', 'CLOUDS ' + Q.clouds),
    fin: new Shader('tela.vert', 'final.frag', ...(Q.bloom ? ['BLOOM'] : [])),
    line: new Shader('layout(location=0) in vec3 p;uniform mat4 viewProj;uniform vec3 origin;void main(){gl_Position=viewProj*vec4(p+origin,1.);gl_Position.z-=.0004*gl_Position.w;}', 'out vec4 c;uniform vec4 cor;void main(){c=cor;}'),
    ser: new Shader('ser.vert', 'ser.frag', sh, pbr), serBlend: new Shader('ser.vert', 'ser.frag', sh, 'PBR 0', 'BLEND'), hand: new Shader('ser.vert', 'ser.frag', 'SHADOW 0', pbr, 'HAND'), doll: new Shader('ser.vert', 'ser.frag', 'SHADOW 0', pbr, 'DOLL')
  };
  if (Q.bloom) { S.down = new Shader('tela.vert', 'reduz.frag'); S.up = new Shader('tela.vert', 'amplia.frag'); }
  if (Q.shadow) { S.shSolid = new Shader('sombra.vert', 'sombra.frag'); S.shCut = new Shader('sombra.vert', 'sombra.frag', 'CUT'); S.shSer = new Shader('sombraser.vert', 'sombra.frag', 'CUT'); }
  prefer();
  if (T.shadow) T.shadow.free();
  cast = null;
  T.shadow = Q.shadow ? target(Q.shadow, Q.shadow, false, true, true) : null;
  sizeKey = '';
}
/** Nitidez automatica: mede janelas de 1,5 s e muda so a resolucao da cena, nunca a dos textos. */
const crisp = { k: 1, t: 0, n: 0, was: 0, old: 1, rest: 6, hold: 12 };
function crispStep(f, secs) {
  const c = crisp;
  c.rest -= secs;
  if (c.was) {
    // a ultima mudanca valeu a pena?
    const down = c.k < c.old, was = c.was;
    c.was = 0;
    if (down && f < was * 1.08) { c.k = c.old; c.rest = 45; return; }
    if (!down && f < 50) { c.k = c.old; c.hold = Math.min(240, c.hold * 2); c.rest = c.hold; return; }
  }
  if (c.rest > 0) return;
  if (f < 45 && c.k > .5) { c.old = c.k; c.was = f; c.k = Math.max(.5, c.k * clamp(Math.sqrt(f / 58), .7, .9)); }
  else if (f > 56 && c.k < 1) { c.old = c.k; c.was = f; c.k = Math.min(1, c.k + .1); c.rest = c.hold; }
}
function crispTick(real) {
  if (!cfg.nit) { crisp.k = 1; return; }
  if (!open || paused || document.hidden || real > 1.2) { crisp.t = crisp.n = 0; return; }
  crisp.t += real; crisp.n++;
  if (crisp.t < 1.5) return;
  crispStep(crisp.n / crisp.t, crisp.t);
  crisp.t = crisp.n = 0;
}
function resize() {
  const d = Math.min(devicePixelRatio || 1, cfg.px || (cfg.q === 2 ? 2 : cfg.q === 1 ? 1.5 : 1)), w = Math.max(2, Math.round(innerWidth * d)), h = Math.max(2, Math.round(innerHeight * d)), n = Math.round(crisp.k * 20) / 20, k = w + 'x' + h + cfg.q + n;
  if (k === sizeKey) return;
  sizeKey = k;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  for (const t of [T.scene, T.copy, ...(T.mips || [])]) if (t) t.free();
  const sw = Math.max(2, Math.round(w * Q.scale * n)), sh = Math.max(2, Math.round(h * Q.scale * n));
  T.scene = target(sw, sh, true, true);
  T.copy = Q.water > 1 ? target(sw, sh, true, true) : null;
  T.mips = [];
  if (Q.bloom) for (let i = 1; i < 6 && sw >> i > 2 && sh >> i > 2; i++) T.mips.push(target(sw >> i, sh >> i, true, false));
}
const bindTex = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
const empty = gl.createVertexArray();
const full = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };

// ---------- malhas
const sections = new Map();
let quadCap = 0, landRev = 0, meshRev = 0;
function growQuads(n) {
  if (n <= quadCap) return;
  quadCap = Math.max(65536, 1 << Math.ceil(Math.log2(n)));
  const a = new Uint32Array(quadCap * 6);
  for (let i = 0, k = 0, v = 0; i < quadCap; i++, v += 4) { a[k++] = v; a[k++] = v + 1; a[k++] = v + 2; a[k++] = v + 2; a[k++] = v + 3; a[k++] = v; }
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quads);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW);
}
const geometry = a => { growQuads(a.length / 24); return card.geometry(a); }, freeGeo = card.release;
const lot = card.lot, tally = n => probe.draw(n);
const drawGeo = (g, from, n) => { gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, from * 24); probe.draw(n * 2); };
function dropColumn(k) {
  const c = sections.get(k);
  if (!c) return;
  for (const s of c.values()) { freeGeo(s.g); freeGeo(s.w); freeGeo(s.n); }
  sections.delete(k);
  landRev++;
  meshRev++;
}
function putMesh(cols) {
  for (const { x, z, parts } of cols) {
    const k = key(x, z);
    if (!sections.has(k)) { const m = new Map(); m.v = new Uint16Array(16).fill(32767); sections.set(k, m); landRev++; }
    meshRev++;
    const c = sections.get(k);
    c.born ??= performance.now();
    for (const p of parts) {
      const o = c.get(p.s);
      c.v[p.s] = p.v;
      if (o) { freeGeo(o.g); freeGeo(o.w); freeGeo(o.n); }
      if (!p.g.length && !p.w.length) { c.delete(p.s); continue; }
      c.set(p.s, { x, z, s: p.s, k: p.k, far: p.far, n: p.n ? geometry(p.n) : null, seen: true, lit: true, g: p.g.length ? geometry(p.g) : null, w: p.w.length ? geometry(p.w) : null });
    }
  }
}

/** Fruta fina das colunas que chegaram perto. */
function putFruit(cols) {
  for (const { x, z, parts } of cols) for (const p of parts) {
    const o = sections.get(key(x, z))?.get(p.s);
    if (!o) continue;
    freeGeo(o.n);
    o.n = geometry(p.n);
  }
}
function dropFruit(k) { const c = sections.get(k); if (c) for (const o of c.values()) { freeGeo(o.n); o.n = null; } }

/** Seres, itens soltos, particulas e mao: um lote refeito a cada quadro. */
function stream() {
  const vao = gl.createVertexArray(), b = gl.createBuffer();
  growQuads(1);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
  gl.vertexAttribPointer(2, 4, gl.BYTE, true, 36, 24);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 36, 28);
  gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 36, 32);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quads);
  gl.bindVertexArray(null);
  return { vao, b, q: 0 };
}
const batches = [0, 1, 2, 3, 4].map(stream);
function fill(i) {
  const g = batches[i], a = V.batch(i);
  g.q = a.length / 36;
  if (!g.q) return;
  growQuads(g.q);
  gl.bindBuffer(gl.ARRAY_BUFFER, g.b);
  gl.bufferData(gl.ARRAY_BUFFER, a, gl.STREAM_DRAW);
}

// ---------- oficina
let worker, onWork, apart = true, bootURL;
{
  const boot = 'const X={};(' + NUCLEO + ')(X);\n(' + OFICINA + ')(X,(m,t)=>postMessage(m,t||[]),f=>{onmessage=e=>f(e.data)});';
  const local = () => {
    apart = false;
    let h;
    const x = engine();
    OFICINA(x, m => setTimeout(() => onWork(m)), f => h = f);
    worker = { postMessage: m => setTimeout(() => h(m)) };
  };
  try {
    const w = new Worker(bootURL = URL.createObjectURL(new Blob([boot], { type: 'text/javascript' })));
    await new Promise((ok, no) => { w.onerror = no; w.onmessage = e => { if (e.data.t === 'som') ok(); }; w.postMessage({ t: 'som', k: 'passa', v: 0 }); setTimeout(no, 20000); });
    w.onmessage = e => onWork(e.data);
    w.onerror = e => { console.error('oficina', e.message, e.lineno); note('Falha ao gerar o mundo', e.message); };
    worker = w;
  } catch { local(); }
}

// ---------- blocos e icones
const blocks = V.blockList().map(l => { const p = l.split('|'); return { id: +p[0], key: p[1], name: p[2], shape: p[3], hard: +p[4], drop: p[5], tier: +p[6], mat: p[7], top: +p[8], side: +p[9], icon: +p[10], glow: +p[11], contact: +p[12], soft: p[13] === '1', stages: +p[14], green: [null, [.43, .71, .29], [.64, .61, .3]][p[15]] }; });
const C = JSON.parse(V.catalog()), items = C.itens;
const icons = new Map(), pictures = new Map();
// capim e samambaia sao cinza na textura: a cor vem do bioma
const grey = l => V.pixels(l).every(c => c >>> 24 < 128 || Math.max(c >> 16 & 255, c >> 8 & 255, c & 255) - Math.min(c >> 16 & 255, c >> 8 & 255, c & 255) < 26);
function picture(l, green) {
  const k = l + (green ? 'v' + green[0] : '');
  if (!pictures.has(k)) {
    const c = el('canvas'), d = bytes(V.pixels(l));
    c.width = c.height = 32;
    if (green) for (let i = 0; i < d.length; i += 4) { d[i] *= green[0]; d[i + 1] *= green[1]; d[i + 2] *= green[2]; }
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.buffer), 32, 32), 0, 0);
    pictures.set(k, c);
  }
  return pictures.get(k);
}
function icon(id) {
  if (!icons.has(id)) {
    const c = el('canvas'), b = blocks[id], g = c.getContext('2d');
    c.width = c.height = 64;
    g.imageSmoothingEnabled = false;
    const flat = b.icon >= 0 || !/^(CUBE|BOXES)$/.test(b.shape);
    if (flat) { const l = b.icon >= 0 ? b.icon : b.side; g.drawImage(picture(l, b.shape === 'CROSS' && grey(l) && [.43, .71, .29]), 0, 0, 64, 64); }
    else {
      // visto de quina, com a forma real do bloco, como na barra do programa
      const f = V.shapeOf(id), face = (l, m, k, u, v, a, d) => {
        g.setTransform(28 / 32, m[0], m[1], m[2], m[3], m[4]);
        g.drawImage(picture(l, (l === b.top || !/^grama/.test(b.key)) && b.green), u * 32, v * 32, a * 32, d * 32, u * 32, v * 32, a * 32, d * 32);
        if (k) { g.globalAlpha = k; g.fillStyle = '#000'; g.fillRect(u * 32, v * 32, a * 32, d * 32); g.globalAlpha = 1; }
      };
      for (let q = 0; q < f.length; q += 6) {
        const [x0, y0, z0, x1, y1, z1] = f.subarray(q, q + 6);
        face(b.side, [14 / 32, 0, 28 / 32, 32 - z1 * 28, 4 + z1 * 14], .32, x0, 1 - y1, x1 - x0, y1 - y0);
        face(b.side, [-14 / 32, 0, 28 / 32, 4 + x1 * 28, 18 + x1 * 14], .14, 1 - z1, 1 - y1, z1 - z0, y1 - y0);
        face(b.top, [14 / 32, -28 / 32, 14 / 32, 32, 4 + (1 - y1) * 28], 0, x0, z0, x1 - x0, z1 - z0);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    icons.set(id, c);
  }
  return icons.get(id);
}
const itemIcon = id => items[id].b >= 0 ? icon(items[id].b) : picture(items[id].i);
/** Quadro de um item: [item, quantos, desgaste, desgaste maximo, aprimoramento] ou 0. */
function paint(cell, s, more) {
  cell.textContent = '';
  if (!s) { cell.title = ''; return cell; }
  const c = el('canvas'), g = c.getContext('2d'), it = items[s[0]];
  c.width = c.height = 64;
  g.imageSmoothingEnabled = false;
  g.drawImage(itemIcon(s[0]), 0, 0, 64, 64);
  cell.append(c);
  if (more || s[1] > 1) { const n = el('b'); n.textContent = more || s[1]; cell.append(n); }
  if (s[4]) { const n = el('em'); n.textContent = '+' + s[4]; cell.append(n); }
  if (s[3] && s[2]) { const w = el('i'); w.style.width = (1 - s[2] / s[3]) * 76 + '%'; w.style.background = s[2] / s[3] > .75 ? '#e8604a' : '#7ac74f'; cell.append(w); }
  const x = [it.n + (s[4] ? ' +' + s[4] : '')];
  if (it.d) x.push(it.d);
  if (it.dano) x.push('Dano ' + it.dano);
  if (it.def) x.push('Defesa ' + it.def);
  if (it.come) x.push('Fome +' + it.come);
  if (it.bebe) x.push('Sede +' + it.bebe);
  if (it.cura) x.push('Vida +' + it.cura);
  if (s[3]) x.push('Resta ' + (s[3] - s[2]) + ' de ' + s[3]);
  cell.title = x.join('\n');
  cell.setAttribute('aria-label', it.n + (s[1] > 1 ? ', ' + s[1] : ''));
  return cell;
}

// ---------- gravacao
const connect = late => new Promise(ok => {
  try {
    const r = indexedDB.open('vortex', 1), t = setTimeout(() => { ok(null); r.onsuccess = () => late?.(r.result); }, 6000);
    r.onupgradeneeded = () => { r.result.createObjectStore('mundos', { keyPath: 'id' }); r.result.createObjectStore('chunks'); };
    r.onsuccess = () => { clearTimeout(t); ok(r.result); };
    r.onerror = r.onblocked = () => { clearTimeout(t); ok(null); };
  } catch { ok(null); }
});
// aparelho lento: se o banco responder depois e nada foi jogado ainda, vale o banco
let db = await connect(d => { if (!W && !mem.mundos.size) { db = d; listWorlds(); } });
const mem = { mundos: new Map(), chunks: new Map() };
async function ask(s, mode, f) {
  let t;
  // o navegador pode fechar o banco sozinho: abre de novo uma vez
  try { t = db.transaction(s, mode); } catch (e) { const d = e.name === 'InvalidStateError' && await connect(); if (!d) throw e; db = d; t = db.transaction(s, mode); }
  return new Promise((ok, no) => { const r = f(t.objectStore(s)); t.oncomplete = () => ok(Array.isArray(r) ? r.map(q => q.result) : r.result); t.onerror = t.onabort = () => no(t.error); });
}
/** O que o banco ainda nao confirmou, por mundo: vai junto na proxima gravacao e vale na leitura. */
const owed = new Map();
const disk = {
  worlds: () => db ? ask('mundos', 'readonly', s => s.getAll()) : Promise.resolve([...mem.mundos.values()]),
  put: w => db ? ask('mundos', 'readwrite', s => s.put(w)) : Promise.resolve(mem.mundos.set(w.id, w)),
  async files(id, l) {
    if (!db) { for (const [k, b] of l) mem.chunks.set(id + '/' + k, b); return; }
    const q = owed.get(id) || new Map();
    for (const [k, b] of l) q.set(k, b);
    if (!q.size) return;
    owed.set(id, q);
    const all = [...q];
    await ask('chunks', 'readwrite', s => { let r; for (const [k, b] of all) r = s.put(b, id + '/' + k); return r; });
    for (const [k, b] of all) if (q.get(k) === b) q.delete(k);
    if (!q.size && owed.get(id) === q) owed.delete(id);
  },
  /** Depois de convertido, some o formato da versao sem criaturas. */
  async clean(id, l) {
    if (!db) { for (const k of l) mem.chunks.delete(id + '/' + k); return; }
    if (l.length) await ask('chunks', 'readwrite', s => { let r; for (const k of l) r = s.delete(id + '/' + k); return r; });
  },
  async chunks(id) {
    const r = IDBKeyRangeOf(id);
    if (!db) return [...mem.chunks].filter(([k]) => k.startsWith(id + '/')).map(([k, b]) => [k.slice(id.length + 1), b]);
    const [k, b] = await ask('chunks', 'readonly', s => [s.getAllKeys(r), s.getAll(r)]);
    return [...new Map([...k.map((n, i) => [n.slice(id.length + 1), b[i]]), ...(owed.get(id) || [])])];
  },
  async remove(id) {
    owed.delete(id);
    if (!db) { mem.mundos.delete(id); for (const k of [...mem.chunks.keys()]) if (k.startsWith(id + '/')) mem.chunks.delete(k); return; }
    await ask('mundos', 'readwrite', s => s.delete(id));
    await ask('chunks', 'readwrite', s => s.delete(IDBKeyRangeOf(id)));
  }
};
/** Reserva o mundo para esta aba; null se outra aba esta com ele. Devolve a funcao que solta. */
async function claim(id) {
  if (!db || !navigator.locks) return () => { };
  for (let i = 0; ; i++) {
    const free = await new Promise(ok => navigator.locks.request('vortex.' + id, { ifAvailable: true }, l => l ? new Promise(done => ok(done)) : ok(null)).catch(() => ok(() => { })));
    // uma aba que acabou de fechar ou recarregar leva um instante para soltar
    if (free || i === 6) return free;
    await new Promise(ok => setTimeout(ok, 250));
  }
}
const elsewhere = w => worldName(w) + ' está aberto em outra aba. Saia dele por lá primeiro.';
const IDBKeyRangeOf = id => db ? IDBKeyRange.bound(id + '/', id + '0', false, true) : null;

// ---------- som
let ac = null, master, loops = {};
/** Sons feitos no menu, antes de o navegador liberar o audio. */
const early = new Map();
const sounds = new Map(), waiting = new Map(), VARIANTS = k => V.variants(k);
function wakeAudio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .15; master.connect(lim).connect(ac.destination); volume(); } catch { ac = null; } }
  if (ac && ac.state === 'suspended' && !document.hidden) ac.resume();
}
for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wakeAudio, { capture: true, passive: true });
const volume = () => { if (master) master.gain.value = (cfg.vol / 100) ** 1.6; };
function fetchSound(k, v, then, late) {
  const n = k + v;
  if (early.has(n)) {
    if (!ac) return;
    sounds.set(n, clip(early.get(n)));
    early.delete(n);
  }
  const b = sounds.get(n);
  if (b !== undefined) { if (b && then) then(b); return; }
  if (waiting.has(n)) { if (then) waiting.set(n, then); return; }
  waiting.set(n, then);
  worker.postMessage({ t: 'som', k, v, late });
}
const clip = a => { const b = ac.createBuffer(1, a.length, 44100); b.copyToChannel(a, 0); return b; };
/** No menu a oficina esta parada: adianta o que nao depende do mundo, um de cada vez, para quem clica logo nao esperar. */
const ahead = ['amb_dia', 'amb_vento', 'amb_rio', 'amb_noite'];
function soundAhead() {
  if (!apart || playing || !cfg.vol || !ahead.length) return;
  const k = ahead.shift();
  if (sounds.has(k + 0) || waiting.has(k + 0)) soundAhead();
  else fetchSound(k, 0, null);
}
function gotSound(m) {
  if (!playing) setTimeout(soundAhead, 30);
  if (!ac) { waiting.delete(m.k + m.v); if (m.a) early.set(m.k + m.v, m.a); return; }
  const b = m.a ? clip(m.a) : null;
  sounds.set(m.k + m.v, b);
  const f = waiting.get(m.k + m.v);
  waiting.delete(m.k + m.v);
  if (f && b) f(b);
}
function play(k, vol = 1, pitch = 1, side = 0) {
  if (!ac || !playing && !W) return;
  fetchSound(k, Math.floor(Math.random() * VARIANTS(k)), b => {
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = b; s.playbackRate.value = clamp(pitch, .5, 2); g.gain.value = vol;
    let out = s.connect(g);
    if (side && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = side; out = out.connect(p); }
    out.connect(master); s.start();
  });
}
/** Som no mundo: some com a distancia e vem do lado certo. */
function playAt(k, x, y, z, vol, pitch) {
  const dx = x - ear[0], dy = y - ear[1], dz = z - ear[2], d = Math.hypot(dx, dy, dz), f = Math.max(0, 1 - d / (18 + 26 * Math.max(0, vol - .4))), g = f * f * Math.min(1, vol);
  if (g < .004) return;
  play(k, g, pitch, d < 1.2 ? 0 : clamp((dx * ear[3] + dz * ear[5]) / d * .8, -1, 1));
}
let ear = [0, 0, 0, 1, 0, 0];
const BEDS = V.bedNames(), BED = .8;
function ambience(l) {
  BEDS.forEach((k, i) => {
    const t = l[i] * BED;
    if (loops[k]) loops[k].gain.setTargetAtTime(t, ac.currentTime, 1.5);
    else if (t > .004 && cfg.vol > 0) fetchSound(k, 0, b => {
      if (loops[k]) return;
      const s = ac.createBufferSource(), g = ac.createGain();
      s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(master); s.start();
      loops[k] = g;
    }, true);
  });
}
// ---------- musica
// cada peca e composta fora da pagina, numa linha de execucao que fecha ao terminar; sem ela, nao ha musica
const music = { mood: '', src: null, gain: null, rest: 1, piece: 0, busy: '', next: null };
function compose(mood, n) {
  const k = mood + n;
  if (music.busy || !apart) return;
  music.busy = k;
  const w = new Worker(bootURL), end = a => { w.terminate(); music.busy = ''; if (a) music.next = { k, mood, a }; else music.rest = 60; };
  w.onmessage = e => { if (e.data.t === 'musica') end(e.data.a); else if (e.data.t === 'erro') end(); };
  w.onerror = () => end();
  w.postMessage({ t: 'musica', m: mood, n });
}
function fade(s) {
  if (!music.src) return;
  music.src.onended = null;
  music.gain.gain.setTargetAtTime(0, ac.currentTime, s);
  music.src.stop(ac.currentTime + s * 5);
  music.src = null; music.mood = '';
}
const musicLevel = () => (cfg.mus / 100) * .8;
/** Escolhe a peca pelo momento. Entre uma e outra ha silencio. */
function score(mood, dt) {
  if (!cfg.mus) { fade(.3); return; }
  if (music.src) {
    if (music.mood !== mood) { fade(mood === 'CHEFE' ? .2 : .6); music.rest = mood === 'CHEFE' ? 0 : 3; }
    return;
  }
  if ((music.rest -= dt) > 0) return;
  const n = /DIA|NOITE/.test(mood) ? music.piece % 3 : 0;
  if (!music.next || music.next.k !== mood + n) { compose(mood, n); return; }
  const s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBuffer(1, music.next.a.length, 44100), loop = /CHEFE|MENU/.test(mood);
  b.copyToChannel(music.next.a, 0);
  s.buffer = b; s.loop = loop; g.gain.value = 0; g.gain.setTargetAtTime(musicLevel(), ac.currentTime, mood === 'CHEFE' ? .1 : .7);
  s.connect(g).connect(master); s.start();
  s.onended = () => { music.src = null; music.mood = ''; music.piece++; music.rest = 40; };
  Object.assign(music, { src: s, gain: g, mood, next: null });
}

// ---------- estado
// W e o mundo aberto; P guarda o ultimo retrato do jogador, B a mochila e I as barras e avisos que vem do nucleo.
let W = null, playing = false, open = false, yaw = 0, pitch = 0, exposure = 1, loadedR = 40, fps = 60, shown = true, debug = false, clock = 0, fresh = false;
let P = null, B = { vagas: [], cursor: 0, sel: 0, bau: [] }, I = null, bagText = '', stateText = '';
const hold = { hit: false, put: false, hitNow: false, putNow: false, tap: 0, copy: false }, keys = new Set();
let noteT;
function note(big, small = '') {
  const a = $('aviso');
  a.innerHTML = '';
  const b = el('big'); b.textContent = big; a.append(b, small);
  a.style.opacity = 1;
  clearTimeout(noteT);
  noteT = setTimeout(() => a.style.opacity = 0, 3200);
}
const send = () => { const b = V.sent(); if (b) worker.postMessage({ t: 'p', b }, apart ? [b.buffer] : undefined); };
onWork = m => {
  if (m.t === 'som') return gotSound(m);
  if (!W) return;
  if (m.t === 'p') {
    // o servidor pode virar o jogador (teletransporte, canoa): o olhar volta de la
    V.look(yaw, pitch);
    V.receive(m.b);
    P = V.me(); yaw = P[3]; pitch = P[4];
    fresh = true;
  } else if (m.t === 'chunk') V.chunk(m.d, m.x, m.z, m.b, m.m);
  else if (m.t === 'malha') { putMesh(m.cols); for (const c of m.cols) V.light(c.x, c.z, c.l); }
  else if (m.t === 'fruta') putFruit(m.cols);
  else if (m.t === 'longe') dropFruit(key(m.x, m.z));
  else if (m.t === 'solta') dropColumn(key(m.x, m.z));
  else if (m.t === 'limpa') { for (const k of [...sections.keys()]) dropColumn(k); }
  else if (m.t === 'salva') {
    if (W && m.dif !== undefined) W.dif = m.dif;
    const w = W, end = () => { if (m.asked && w.done) w.done(); };
    disk.files(w.id, m.l).then(async () => {
      if (w.old && m.l.length) { const o = w.old; delete w.old; w.v = 2; await disk.put(plain(w)); await disk.clean(w.id, o); }
    if (refused) { refused = 0; note('Gravação normal de novo', 'O que faltava foi gravado.'); }
    }).catch(() => { if (performance.now() - refused > 60000 || !refused) { refused = performance.now(); note('Não foi possível gravar', 'O navegador recusou. O jogo tenta de novo sozinho; não feche esta aba.'); } }).then(end);
  } else if (m.t === 'erro') { console.error('oficina', m.m); note('Falha no mundo', m.m); }
};

// ---------- mundos
const DIFF = ['Pacífico', 'Fácil', 'Normal', 'Difícil'];
const worldName = w => w.nome || 'Semente ' + w.seed;
function page(n) {
  $('menu').dataset.p = n;
  if (n !== 'mundos') copySay('');
  if (n === 'feitos') achievements();
  if (!touch && !PAD.on) $(n).querySelector('input,.abre,button')?.focus?.({ preventScroll: true });
}
for (const b of $('menu').querySelectorAll('[data-vai]')) b.onclick = () => { page(b.dataset.vai); };
let worlds = [], refused = 0;
addEventListener('beforeunload', e => { if (refused && owed.size && !lost) e.preventDefault(); });
/** Conquistas somadas de todos os mundos deste navegador. */
function achievements() {
  menuBoard.draw(null);
  $('feitosTopo').textContent = 'Somando todos os seus mundos.';
}
async function listWorlds() {
  const l = $('lista');
  try { worlds = await disk.worlds(); } catch { worlds = []; }
  for (const w of worlds) if (w.conq) V.wardrobeOld(w.conq);
  worlds.sort((a, b) => b.at - a.at);
  l.innerHTML = '';
  if (!db) { const p = el('p', 'ruim'); p.textContent = 'Este navegador não está deixando guardar: os mundos somem ao fechar a página. Guarde uma cópia antes de sair.'; l.append(p); }
  if (!worlds.length) { const p = el('p'); p.textContent = 'Nenhum mundo ainda.'; l.append(p); }
  $('jogaOnde').textContent = worlds.length ? 'Continuar em ' + worldName(worlds[0]) : 'Criar o primeiro mundo';
  $('joga').onclick = () => worlds.length ? enter(worlds[0]) : page('criarMundo');
  for (const w of worlds) {
    const r = el('div', 'mundo'), a = el('button', 'abre'), d = el('button', 'perigo'), t = el('div'), s = el('small');
    if (/^data:image\/jpeg;base64,/.test(w.foto || '')) { const i = el('img'); i.src = w.foto; i.alt = ''; a.append(i); }
    s.textContent = (w.mode === 'criar' ? 'Criar' : 'Sobreviver, ' + DIFF[w.dif ?? 2].toLowerCase()) + (w.nivel ? ', nível ' + w.nivel : '') + ', ' + new Date(w.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    t.append(worldName(w), s); a.append(t);
    a.onclick = () => enter(w);
    d.textContent = 'Apagar';
    let sure = false;
    d.onclick = async () => { if (!sure) { sure = true; d.textContent = 'Apagar mesmo?'; return; } const free = await claim(w.id); if (!free) { copySay(elsewhere(w), true); return; } try { await disk.remove(w.id); } catch { copySay('Não foi possível apagar ' + worldName(w) + '. Tente de novo.', true); } free(); listWorlds(); };
    const c = el('button'), side = el('div', 'lado');
    c.textContent = 'Guardar cópia';
    c.onclick = async () => { c.disabled = true; copySay('Guardando a cópia de ' + worldName(w) + '…'); try { await keepCopy(w); copySay('Cópia de ' + worldName(w) + ' entregue ao navegador. Procure em Downloads.'); } catch (e) { copySay(e.message, true); } c.disabled = false; };
    side.append(c, d); r.append(a, side);
    l.append(r);
  }
}

// ---------- copias: um zip igual a pasta de mundo do programa de computador
const GZIP = 0x56545832, DEFLATE = 0x56545831, COPY = /^(regras\.properties|mundo\.dat|dim[01]\/(estado\.dat|c\.-?\d{1,8}\.-?\d{1,8}\.vxc)|jogadores\/[\p{L}\p{N}_-]{1,32}\.dat|mapa-[\p{L}\p{N}_-]{1,32}\/d[01]\.-?\d{1,8}\.-?\d{1,8}\.map)$/u;
const OTHER = ['modo', 'sede', 'temperatura', 'manter_inventario', 'pvp', 'amigos_no_mapa', 'distancia_visao', 'max_jogadores', 'renascimento.itens', 'renascimento.descanso', 'operadores', 'banidos'];
const copySay = (t, bad) => { const p = $('copiaDiz'); p.textContent = t; p.classList.toggle('ruim', !!bad); };
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? i >>> 1 ^ 0xedb88320 : i >>> 1; return i; });
const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
const raw = b => new Uint8Array(b.buffer || b, b.byteOffset || 0, b.byteLength);
/** Passa os bytes por um compressor ou descompressor do navegador, sem deixar crescer alem do limite. */
async function pump(b, how, max = 1 << 26) {
  const r = new Blob([b]).stream().pipeThrough(how).getReader(), l = []; let n = 0;
  for (; ;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > max) { r.cancel(); throw Error('grande'); } l.push(value); }
  const o = new Uint8Array(n); n = 0; for (const p of l) { o.set(p, n); n += p.length; } return o;
}
function zip(files, at) {
  const d = new Date(at), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(), out = [], end = []; let pos = 0;
  if (files.length > 65535) throw Error('Este mundo é grande demais para uma cópia no navegador.');
  for (const [name, b] of files) {
    const n = new TextEncoder().encode(name), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), crc = crc32(b);
    h.setUint32(0, 0x04034b50, true); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true);
    for (const [v, o] of [[h, 4], [c, 6]]) { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, day, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, b.length, true); v.setUint32(o + 18, b.length, true); v.setUint16(o + 22, n.length, true); }
    c.setUint32(42, pos, true);
    out.push(h, n, b); end.push(c, n); pos += 30 + n.length + b.length;
  }
  const e = new DataView(new ArrayBuffer(22)), size = end.reduce((s, x) => s + x.byteLength, 0);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, pos, true);
  return new Blob([...out, ...end, e], { type: 'application/zip' });
}
async function unzip(b, step) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), out = new Map(); let e = b.length - 22, all = 0;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('zip');
  let p = v.getUint32(e + 16, true), count = v.getUint16(e + 10, true);
  // acima de 65535 arquivos o total fica em outro registro, antes deste
  if (count === 0xffff && e >= 20 && v.getUint32(e - 20, true) === 0x07064b50) {
    const q = Number(v.getBigUint64(e - 12, true)); if (v.getUint32(q, true) !== 0x06064b50) throw Error('zip');
    count = Number(v.getBigUint64(q + 32, true)); p = Number(v.getBigUint64(q + 48, true));
  }
  for (let i = 0; i < count; i++) {
    if (i % 500 === 499) step(i / count);
    if (v.getUint32(p, true) !== 0x02014b50) throw Error('zip');
    const how = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), day = v.getUint16(p + 14, true) * 65536 + v.getUint16(p + 12, true);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + n)); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!COPY.test(name)) continue;
    const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true); if (s + size > b.length) throw Error('zip');
    let f = b.slice(s, s + size);
    if (how === 8) f = await pump(f, new DecompressionStream('deflate-raw')); else if (how) throw Error('zip');
    if (crc32(f) !== crc) throw Error('crc');
    if ((all += f.length) > 1 << 29) throw Error('grande');
    out.set(name, [f, day]);
  }
  return out;
}
async function keepCopy(w) {
  const free = await claim(w.id); if (!free) throw Error(elsewhere(w));
  let files; try { files = await disk.chunks(w.id); } catch { throw Error('Não foi possível ler ' + worldName(w) + ' agora. Tente de novo.'); } finally { free(); }
  if (!files.some(f => f[0] === 'mundo.dat')) throw Error('Entre uma vez neste mundo e saia; depois guarde a cópia.');
  const esc = s => s.replace(/[\\=:#!]/g, '\\$&').replace(/[\r\n]/g, ' ').replace(/^ /, '\\ ');
  const l = [['regras.properties', new TextEncoder().encode(`nome=${esc(w.nome || 'Semente ' + w.seed)}\nsemente=${V.seedNumber(w.seed)}\nmodo=${w.mode === 'criar' ? 1 : 0}\ndificuldade=${w.dif ?? 2}\n${(w.regras || '').split('\n').filter(l => /=/.test(l)).map(l => { const i = l.indexOf('='); return l.slice(0, i) + '=' + esc(l.slice(i + 1)) + '\n'; }).join('')}`)]];
  for (const [n, x] of files) {
    const b = raw(x);
    if (n.startsWith('mapa/')) { l.push(['mapa-viajante/' + n.slice(5), b]); continue; }
    if (!COPY.test(n)) continue;
    const f = new Uint8Array(b.length + 12), v = new DataView(f.buffer);
    v.setUint32(0, GZIP); v.setUint32(4, crc32(b)); v.setUint32(8, b.length); f.set(b, 12); l.push([n, f]);
  }
  const a = el('a'), day = new Date(), name = worldName(w).normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) || 'mundo';
  a.href = URL.createObjectURL(zip(l, w.at)); a.download = `vortex-${name}-${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}.zip`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
/** Traz a copia como mundo novo; nenhum mundo existente e tocado. */
async function openCopy(file) {
  let l; try { l = await unzip(new Uint8Array(await file.arrayBuffer()), k => copySay(`Abrindo a cópia… ${Math.round(k * 100)}%`)); } catch { throw Error('Este arquivo não é uma cópia de mundo de Vortex ou está danificado.'); }
  if (!l.has('mundo.dat')) throw Error('Este arquivo não é uma cópia de mundo de Vortex.');
  const rules = {}, day = n => l.get(n)[1];
  for (const s of new TextDecoder().decode((l.get('regras.properties') || [new Uint8Array(0)])[0]).split(/\r?\n/)) { const m = /^\s*([\w.]+)\s*[=:]\s*(.*)$/.exec(s); if (m) rules[m[1]] = m[2].replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(.)/g, '$1'); }
  // este navegador tem um so personagem: vem o dele ou, na falta, o que jogou por ultimo
  const mine = 'jogadores/viajante.dat', who = l.has(mine) ? mine : [...l.keys()].filter(n => n.startsWith('jogadores/')).sort((a, b) => day(b) - day(a))[0], map = who && 'mapa-' + who.slice(10, -4).replace('-nome-reservado', '') + '/';
  const out = [];
  for (const [n, [f]] of l) {
    if (n === 'regras.properties' || n.startsWith('jogadores/') && n !== who) continue;
    if (n.startsWith('mapa-')) { if (map && n.startsWith(map)) out.push(['mapa/' + n.slice(map.length), new Int8Array(f.buffer)]); continue; }
    const v = new DataView(f.buffer), kind = f.length < 12 ? 0 : v.getUint32(0); let b = f.slice(12);
    if (kind !== GZIP && kind !== DEFLATE || v.getUint32(8) !== b.length || v.getUint32(4) !== crc32(b)) throw Error('A cópia está danificada em ' + n + '.');
    if (kind === DEFLATE) b = await pump(await pump(b, new DecompressionStream('deflate')), new CompressionStream('gzip'));
    let o = new Int8Array(b.buffer); if (n === who && !(o = V.copyOwn(o))) throw Error('A cópia está danificada em ' + n + '.');
    out.push([n === who ? mine : n, o]);
  }
  const seed = V.copySeed(out.find(f => f[0] === 'mundo.dat')[1]);
  if (!seed) throw Error('A cópia está danificada.');
  if (seed === 'novo') throw Error('A cópia veio de uma versão mais nova do Vortex.');
  const at = Date.now(), w = { id: 'm' + at.toString(36), v: 2, nome: (rules.nome || 'Mundo').trim().slice(0, 30) || 'Mundo', seed: /^-?[1-9]\d{0,18}$/.test(rules.semente || '') ? rules.semente : seed, mode: rules.modo === '1' ? 'criar' : 'explorar', dif: /^[0-3]$/.test(rules.dificuldade || '') ? +rules.dificuldade : 2, at };
  // regras que a pagina nao mostra: valem aqui e voltam com a proxima copia
  w.regras = OTHER.filter(k => k in rules && rules[k].length < 2000 && (k !== 'modo' || /^[23]$/.test(rules[k]))).map(k => k + '=' + rules[k].replace(/[\r\n]/g, ' ')).join('\n');
  // o mundo so aparece na lista depois que tudo coube
  try { for (let i = 0; i < out.length; i += 200) await disk.files(w.id, out.slice(i, i + 200)); await disk.put(w); }
  catch { await disk.remove(w.id).catch(() => { }); throw Error('Não coube: falta espaço neste navegador.'); }
  return w;
}
$('abreCopia').onclick = () => $('arquivoCopia').click();
$('arquivoCopia').onchange = async () => {
  const f = $('arquivoCopia').files[0]; if (!f) return;
  $('arquivoCopia').value = ''; $('abreCopia').disabled = true; copySay('Abrindo a cópia…');
  try { const w = await openCopy(f); await listWorlds(); copySay(worldName(w) + ' foi trazido como mundo novo.'); } catch (e) { copySay(e.message, true); }
  $('abreCopia').disabled = false;
};
$('modo').onchange = () => $('rotuloDif').classList.toggle('oculto', $('modo').value === 'criar');
$('novo').onclick = () => enter({ id: 'm' + Date.now().toString(36), v: 2, nome: $('nomeMundo').value.trim() || undefined, seed: $('semente').value.trim() || String(crypto.getRandomValues(new Uint32Array(1))[0]), mode: $('modo').value, dif: +$('dificuldade').value, at: Date.now() });
let entering = false, release = null;
async function enter(w) {
  if (entering || W) return;
  entering = true;
  wakeAudio();
  try { await begin(w); } finally { entering = false; }
}
/** Volta ao menu sem ter aberto nada. */
function giveUp(free, why) {
  free?.();
  $('hud').classList.add('oculto'); $('espera').classList.add('oculto'); $('menu').classList.remove('oculto');
  page('mundos'); listWorlds(); copySay(why, true);
}
async function begin(w) {
  const free = await claim(w.id);
  if (!free) return giveUp(null, elsewhere(w));
  fillLayers(1e9);
  $('menu').classList.add('oculto'); page('inicio');
  $('hud').classList.remove('oculto');
  $('espera').classList.remove('oculto');
  let files, old = null;
  try {
    // outra aba pode ter jogado ou apagado este mundo depois que a lista foi feita
    if (worlds.includes(w)) { const now = (await disk.worlds()).find(o => o.id === w.id); if (!now) return giveUp(free, worldName(w) + ' já foi apagado.'); w = now; }
    files = await disk.chunks(w.id);
  } catch { return giveUp(free, 'Não foi possível ler ' + worldName(w) + ' agora. Nada foi mudado nele: tente de novo.'); }
  W = w; release = free;
  if (w.v !== 2) {
    // mundo da versao sem criaturas: blocos, posicao e o que se carregava continuam valendo
    const name = s => s && blocks[s.id] ? blocks[s.id].key + ':' + (w.mode === 'criar' ? 64 : s.n) : '';
    old = { time: w.time, at: [w.x, w.y, w.z, w.yaw, w.pitch], home: w.home, life: w.life ?? 20, items: [...Array(9)].map((_, i) => name(w.bar[i])).concat((w.bag || []).map(name)) };
    w.old = files.map(f => f[0]).filter(n => !n.startsWith('mapa/'));
  }
  try { await disk.put(plain(w)); } catch { }
  for (const k of [...sections.keys()]) dropColumn(k);
  V.mapClear();
  for (const [n, b] of files) if (n.startsWith('mapa/')) V.mapPut(n.slice(5), b instanceof Int8Array ? b : new Int8Array(b.buffer || b));
  files = files.filter(f => !f[0].startsWith('mapa/'));
  V.enter();
  prefer();
  P = V.me(); I = null; bagText = stateText = ''; owned = null; known = -1; learned.k = ''; look3();
  exposure = 1; loadedR = 30; acc = 0;
  playing = true; open = false; paused = false; clock = 0; marksText = '';
  worker.postMessage({ t: 'abre', seed: w.seed, mode: w.mode === 'criar' ? 1 : 0, dif: w.dif ?? 2, regras: w.regras, files, old, r: cfg.r });
  document.body.classList.toggle('toque', touch);
  $('toque').classList.toggle('oculto', !touch);
}
const plain = w => { if (I && w === W) w.nivel = I.nivel; const o = { ...w, at: Date.now() }; delete o.done; delete o.old; return o; };
let snapAt = 0;
/** De rotina (calm === true) a oficina compacta aos poucos; ao sair, tudo de uma vez. */
const saveAll = calm => { if (W && open && !lost) { worker.postMessage({ t: 'grava', calm: calm === true }); keepMap(W); disk.put(plain(W)).catch(() => { }); } };
/** Pede a gravacao e espera o banco confirmar. */
const flush = w => new Promise(ok => { w.done = ok; worker.postMessage({ t: 'grava' }); setTimeout(ok, 4000); });
/** Miniatura do mundo para a lista. A placa reduz e entrega quando puder: copiar a tela aqui parava o jogo ate ela terminar. */
const photo = { shot: card.portrait(), raw: el('canvas'), c: Object.assign(el('canvas'), { width: 172, height: 98 }), of: null };
function snap() {
  const k = Math.min(canvas.width / 172, canvas.height / 98), w = Math.round(172 * k), h = Math.round(98 * k), x = canvas.width - w >> 1, y = canvas.height - h >> 1;
  photo.shot.begin(344, 196);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  gl.blitFramebuffer(x, y, x + w, y + h, 0, 0, 344, 196, gl.COLOR_BUFFER_BIT, gl.LINEAR);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, photo.shot.target);
  photo.shot.end(photo.raw);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  photo.of = W;
}
function snapped() {
  if (!photo.shot.poll() || !photo.of || photo.of !== W) return;
  photo.c.getContext('2d').drawImage(photo.raw, 0, 0, 172, 98);
  W.foto = photo.c.toDataURL('image/jpeg', .7);
}
/** Leva ao banco as folhas do mapa que mudaram. O mapa e so desenho: se falhar, volta a ser feito andando. */
async function keepMap(w) {
  const l = [];
  for (let n = V.mapNext(); n; n = V.mapNext()) l.push(['mapa/' + n, V.mapFile(n)]);
  if (l.length) try { await disk.files(w.id, l); } catch { }
}
addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); if (document.hidden && open) { saveAll(); if (!screen) pause(true); } });
addEventListener('pagehide', saveAll);
setInterval(() => { if (open && !paused) saveAll(true); }, 12000);
/** Opcoes que o nucleo consulta. */
function prefer() { if (W) { V.prefer(!!cfg.pulo, Q.bits); V.setView(cfg.r); } }

async function leave() {
  const w = W;
  if (!w) return;
  if (open) await new Promise(ok => { w.done = ok; worker.postMessage({ t: 'fecha' }); setTimeout(ok, 4000); });
  if (P) { V.mapFlush(); await keepMap(w); }
  try { await disk.put(plain(w)); } catch { }
  playing = open = paused = false; W = null; release?.(); release = null;
  if (screen) close(true);
  for (const i of ['pausado', 'morte', 'hud']) $(i).classList.add('oculto');
  $('recados').textContent = ''; line.length = 0;
  $('menu').classList.remove('oculto');
  listWorlds();
  if (owed.has(w.id)) { page('mundos'); copySay('As últimas mudanças de ' + worldName(w) + ' não foram gravadas: o navegador recusou. Não feche esta página; entre de novo no mundo ou guarde uma cópia.', true); }
}

// ---------- menus
let paused = false, screen = null, stateAt = 0;
/** Quando o jogo soltou o ponteiro, quando se pediu para renascer e se este navegador ja prendeu alguma vez. */
let dropped = -1e9, reborn = -1e9, held = false;
const drop = () => { if (document.pointerLockElement) { dropped = performance.now(); document.exitPointerLock(); } };
const free = () => { keys.clear(); hold.hit = hold.put = false; drop(); };
function pause(on) {
  if (!playing || screen && on) return;
  paused = on;
  worker.postMessage({ t: 'pausa', on });
  $('pausado').classList.toggle('oculto', !on); settings(false);
  if (on) { free(); $('pausaOnde').textContent = (W.nome || 'Semente ' + W.seed) + (I ? ' · Nível ' + I.nivel + ' · Dia ' + (Math.floor(I.hora / 24000) + 1) : ''); $('hora').value = I ? I.hora % 24000 : 0; hourText(); saveAll(); }
}
const hourText = () => { const t = ($('hora').value / 1000 + 6) % 24; $('horaV').textContent = String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor(t % 1 * 60)).padStart(2, '0'); };
$('volta').onclick = () => { pause(false); lock(); };
$('sai').onclick = $('desiste').onclick = leave;
$('renasce').onclick = () => { reborn = performance.now(); V.respawn(); send(); lock(); };
for (const [b, k] of [['pausaBolsa', 'bolsa'], ['pausaDiario', 'diario'], ['pausaMapa', 'mapa']]) $(b).onclick = () => { pause(false); show(k); };
$('pausaFala').onclick = () => { pause(false); talk(''); };
const saveCfg = () => store.set('cfg', cfg);
$('hora').oninput = hourText;
$('hora').onchange = e => { V.say('/hora ' + e.target.value); send(); };

// ---------- teclas
// cada acao tem um codigo proprio, o da tecla padrao; o jogador troca so a tecla que o produz
const ACTIONS = [['KeyW', 'Andar para a frente'], ['KeyS', 'Andar para trás'], ['KeyA', 'Andar para a esquerda'], ['KeyD', 'Andar para a direita'], ['Space', 'Pular ou subir'], ['ShiftLeft', 'Correr'], ['KeyC', 'Agachar ou descer'], ['KeyE', 'Mochila e criação'], ['KeyK', 'Diário'], ['KeyM', 'Mapa'], ['KeyN', 'Alcance do minimapa'], ['KeyQ', 'Soltar item'], ['KeyF', 'Trocar de mão ou voar'], ['KeyV', 'Trocar a câmera'], ['KeyT', 'Conversa e comandos'], ['KeyH', 'Esconder a tela']];
const PRESETS = { Padrão: {}, Setas: { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight', ShiftLeft: 'ShiftRight', KeyC: 'ControlRight', KeyE: 'Enter' }, Canhoto: { KeyW: 'KeyI', KeyS: 'KeyK', KeyA: 'KeyJ', KeyD: 'KeyL', KeyE: 'KeyU', KeyK: 'KeyO', KeyQ: 'KeyP', KeyF: 'KeyY', ShiftLeft: 'ShiftRight', KeyC: 'KeyN', KeyN: 'KeyB' } };
const keyOf = c => cfg.keys[c] || c;
let keyMap = {};
const mapKeys = () => { keyMap = {}; for (const [c] of ACTIONS) keyMap[c] ??= ''; for (const [c] of ACTIONS) keyMap[keyOf(c)] = c; };
const unmap = c => keyMap[c] ?? c;
const KEYNAME = { Space: 'Espaço', ShiftLeft: 'Shift', ShiftRight: 'Shift direito', ControlLeft: 'Ctrl', ControlRight: 'Ctrl direito', AltLeft: 'Alt', AltRight: 'Alt direito', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: 'Apagar', Comma: ',', Period: '.', Semicolon: 'Ç', Backquote: "'" };
const keyName = c => KEYNAME[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
/** Poe a tecla na acao; se outra acao a usava, as duas trocam. */
function setKey(action, code) {
  const old = keyOf(action), other = ACTIONS.find(([c]) => keyOf(c) === code);
  if (other && other[0] !== action) cfg.keys[other[0]] = old;
  cfg.keys[action] = code;
  for (const k in cfg.keys) if (cfg.keys[k] === k) delete cfg.keys[k];
  mapKeys(); saveCfg(); drawKeys(); helpText();
}
let capture = null;
function drawKeys() { for (const b of document.querySelectorAll('[data-tecla]')) { b.textContent = capture === b.dataset.tecla ? 'Aperte…' : keyName(keyOf(b.dataset.tecla)); b.classList.toggle('espera', capture === b.dataset.tecla); } }
addEventListener('keydown', e => {
  if (!capture) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const a = capture;
  capture = null;
  if (e.code === 'Escape' || !e.code || /^(Tab|CapsLock|Meta|F\d|Digit[1-9]$|Slash)/.test(e.code)) { drawKeys(); return; }
  setKey(a, e.code);
}, true);

// ---------- configuracoes
const NEXT = { sens() { }, vol() { volume(); }, mus() { if (music.src && cfg.mus) music.gain.gain.setTargetAtTime(musicLevel(), ac.currentTime, .1); }, q() { Object.assign(crisp, { k: 1, was: 0, rest: 3, hold: 12 }); applyQuality(); }, nit() { Object.assign(crisp, { k: 1, was: 0, rest: 3, hold: 12 }); }, r() { if (W) { prefer(); send(); worker.postMessage({ t: 'vista', r: cfg.r }); } }, mapa() { miniAt = 0; }, pulo() { prefer(); } };
function look3() { V.camera(cfg.cam); document.body.classList.toggle('vista', cfg.cam > 0); }
/** Leva as escolhas a pagina e ao nucleo. */
function applyCfg() {
  const c = document.body.classList;
  for (const [n, on] of [['semBussola', !cfg.bus], ['semMissoes', !cfg.mis], ['semMedidores', !cfg.med], ['semMira', !cfg.mira], ['semAvisos', !cfg.avi], ['semDano', !cfg.dano], ['forteContraste', cfg.forte], ['textoGrande', cfg.texto], ['calmo', cfg.calmo]]) c.toggle(n, !!on);
  const st = document.documentElement.style;
  st.setProperty('--hud', cfg.hud / 100); st.setProperty('--dedo', cfg.dedo / 100);
  $('quadros').classList.toggle('oculto', !cfg.fps || !!cfg.diag);
  probe?.set(!!cfg.diag);
  V.comfort(cfg.fov, cfg.bri, !!cfg.bob, !!cfg.shake);
  V.calm(!!cfg.calmo);
  look3();
}
const fields = {};
{
  const tabs = $('configAbas'), root = $('configFolhas');
  const open = n => { for (const b of tabs.children) b.classList.toggle('ativo', b.textContent === n); for (const d of root.children) d.classList.toggle('oculto', d.dataset.n !== n); capture = null; drawKeys(); };
  for (const [n, l] of Object.entries(PAGES)) {
    const t = el('button'), d = el('div');
    t.textContent = n; t.onclick = () => open(n); tabs.append(t);
    d.dataset.n = n; root.append(d);
    for (const o of l) {
      if (o === 'teclas') { drawActions(d); continue; }
      const [k, id, text, a, b, unit = ''] = o, row = el('label'), s = el('span'), kind = a === undefined ? 'liga' : typeof a === 'object' ? 'lista' : 'barra', i = el(kind === 'lista' ? 'select' : 'input'), v = el('b');
      i.id = id; s.textContent = text; row.append(s, i);
      if (kind === 'liga') i.type = 'checkbox';
      else if (kind === 'lista') for (const [x, y] of Object.entries(a).sort((p, q) => p[0] - q[0])) { const p = el('option'); p.value = x; p.textContent = y; i.append(p); }
      else { i.type = 'range'; i.min = a; i.max = b; s.textContent += ': '; v.id = id + 'V'; s.append(v); }
      fields[k] = () => { if (kind === 'liga') i.checked = !!cfg[k]; else i.value = cfg[k]; if (kind === 'barra') v.textContent = cfg[k] + unit; };
      fields[k]();
      // refazer malhas e sombras a cada passo da barra travaria: alcance so ao soltar
      i.addEventListener(k === 'r' || kind !== 'barra' ? 'change' : 'input', () => { cfg[k] = kind === 'liga' ? +i.checked : +i.value; fields[k](); saveCfg(); NEXT[k]?.(); applyCfg(); });
      if (k === 'r') i.addEventListener('input', () => { v.textContent = i.value; });
      d.append(row);
    }
  }
  function drawActions(d) {
    const h = el('h3'), p = el('p'), row = el('label'), s = el('span'), sel = el('select');
    h.textContent = 'Teclas'; p.textContent = 'Clique na tecla e aperte a nova. Se já estiver em uso, as duas trocam de lugar. Setas também andam, e 1 a 9 escolhem na barra.';
    s.textContent = 'Conjunto'; sel.id = 'c_conjunto';
    for (const n of ['', ...Object.keys(PRESETS)]) { const o = el('option'); o.value = n; o.textContent = n || 'Escolher…'; sel.append(o); }
    sel.onchange = () => { if (!sel.value) return; cfg.keys = { ...PRESETS[sel.value] }; mapKeys(); saveCfg(); drawKeys(); helpText(); sel.value = ''; };
    row.append(s, sel); d.append(h, p, row);
    for (const [c, n] of ACTIONS) { const r = el('label'), t = el('span'), b = el('button'); t.textContent = n; b.dataset.tecla = c; b.onclick = e => { e.preventDefault(); capture = capture === c ? null : c; drawKeys(); }; r.append(t, b); d.append(r); }
    const q = el('p'); q.id = 'c_controle'; d.append(q);
  }
  const reset = el('button'), foot = el('div');
  reset.textContent = 'Voltar tudo ao padrão'; reset.id = 'c_padrao'; foot.dataset.n = 'Acessibilidade'; foot.append(reset); root.append(foot);
  reset.onclick = () => { Object.assign(cfg, BASE, { keys: {} }); mapKeys(); saveCfg(); for (const k in fields) { fields[k](); } for (const k of ['q', 'r', 'vol', 'mus', 'mapa', 'pulo']) NEXT[k](); applyCfg(); drawKeys(); helpText(); };
  mapKeys(); open('Controles');
}
function helpText() {
  const k = c => '<kbd>' + keyName(keyOf(c)).replace(/[<&]/g, '') + '</kbd>';
  $('ajudaTexto').innerHTML = (touch ? '<p><strong>Toque.</strong> Na esquerda da tela, arraste para andar. Na direita, arraste para olhar, toque para bater e segure para quebrar. <strong>Usar</strong> põe blocos, come, abre baús e oficinas e conversa. Os comandos ficam em <strong>Pausa</strong>, em Conversa e comandos.</p><p><strong>Mochila no toque.</strong> <strong>Metade</strong> pega meia pilha ou larga um item por vez, e <strong>Soltar</strong> joga no chão o que está na mão. Dois toques seguidos em <strong>Agachar</strong> deixam você agachado; mais um levanta.</p>' : '')
    + `<p><strong>Andar.</strong> ${k('KeyW')} ${k('KeyA')} ${k('KeyS')} ${k('KeyD')}, ${k('Space')} pula, ${k('ShiftLeft')} corre, ${k('KeyC')} agacha, ${k('KeyV')} troca a câmera.</p>`
    + '<p><strong>Mãos.</strong> O botão esquerdo bate e quebra. O direito põe blocos, come, abre e conversa. O do meio copia o bloco mirado.</p>'
    + `<p><strong>Telas.</strong> ${k('KeyE')} mochila e criação, ${k('KeyK')} diário, ${k('KeyM')} mapa, ${k('KeyT')} conversa e comandos, ${k('KeyH')} esconde tudo.</p>`
    + `<p><strong>Itens.</strong> <kbd>1</kbd> a <kbd>9</kbd> ou a roda escolhem, ${k('KeyQ')} solta, ${k('KeyF')} troca de mão. No modo Criar, ${k('KeyF')} voa.</p>`
    + `<p><strong>Altar de Rezas.</strong> Agache com ${k('KeyC')} e use uma oferenda nele: arruda, café, essência do breu ou pó de lume viram bênção, uma por dia.</p>`
    + '<p><strong>Controle.</strong> Os analógicos andam e olham, RT bate, LT usa, A pula, X troca de mão ou voa, Y abre a mochila, LB e RB escolhem, direcional para a esquerda abre o diário, Voltar abre o mapa.</p>'
    + '<p><strong>Primeiro dia.</strong> Quebre troncos, faça tábuas e uma bancada, e tenha luz e paredes antes de escurecer. A missão no canto da tela mostra o próximo passo.</p>';
}
helpText();
function settings(on) {
  $('config').classList.toggle('oculto', !on);
  capture = null; drawKeys();
  for (const k in fields) fields[k]();
  const g = [...navigator.getGamepads?.() || []].find(g => g && g.connected);
  $('c_controle').textContent = g ? 'Controle ligado: ' + String(g.id || 'reconhecido').slice(0, 60) : 'Nenhum controle ligado. Aperte um botão dele para o navegador reconhecer.';
}
$('abreConfig').onclick = $('abreConfigMenu').onclick = () => settings(true);
$('fechaConfig').onclick = () => settings(false);
/** Tremor no celular ou no controle. */
function buzz(ms, k) {
  if (!cfg.vib) return;
  if (PAD.on) { const g = [...navigator.getGamepads?.() || []].find(g => g && g.connected); g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * .6 })?.catch?.(() => { }); }
  else if (touch) navigator.vibrate?.(ms);
}

// ---------- telas: mochila, criacao, bau, forja, mercado e diario
const COINS = items.findIndex(t => t.k === 'moeda'), STATIONS = { 1: 'bancada', 2: 'fornalha', 3: 'altar' }, SCR = { BAU: 0, FORJA: 4, MERCADO: 9, MARCO: 10 };
const simple = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), names = items.map(t => simple(t.n));
const count = id => B.vagas.reduce((n, s, i) => n + (s && i < 36 && s[0] === id ? s[1] : 0), 0), creative = () => I && I.modo === 1;
let recipe = -1, forgeSlot = -1, tab = 0, quick = false, half = false;
for (const [i, c] of C.categorias.entries()) { const o = el('option'); o.value = i; o.textContent = c; $('categoria').append(o); }

/** k: tela do servidor (bau, bancada...), 'bolsa' ou 'diario'. */
function show(k, data) {
  if (!playing || !open || paused || cine[4] || I && I.morto) return;
  if (screen) close(true);
  screen = { k, data };
  free();
  if (k === 'diario') { $('diario').classList.remove('oculto'); return journal(); }
  if (k === 'mapa') { $('mapa').classList.remove('oculto'); return openMap(); }
  recipe = forgeSlot = -1; quick = half = false; $('metade').classList.remove('ligado');
  $('busca').value = ''; $('categoria').value = -1; $('possiveis').checked = false; $('rapido').classList.remove('ligado');
  $('bolsa').classList.remove('oculto'); $('bolsa').classList.toggle('oficina', k !== 'bolsa'); $('bolsa').scrollTop = 0;
  const cat = k === 'bolsa' && creative(), craft = k === 'bolsa' && !cat || !!STATIONS[k];
  $('ladoTitulo').textContent = cat ? 'Tudo' : k === 'bolsa' ? 'Criar itens' : data.t;
  $('filtros').classList.toggle('oculto', !craft && !cat);
  for (const i of ['categoria', 'rotuloPossiveis']) $(i).classList.toggle('oculto', cat);
  $('mesa').classList.toggle('oculto', !craft);
  $('lado').classList.toggle('alto', !craft);
  $('lado').scrollTop = 0; $('lado').dataset.k = '';
  bagText = '';
  refresh();
}
function close(quiet) {
  if (!screen) return;
  if (screen.k === 'mapa') { editMark(-1); $('mapa').classList.add('oculto'); }
  else if (screen.k !== 'diario') { V.closeScreen(); send(); }
  screen = null;
  $('bolsa').classList.add('oculto'); $('diario').classList.add('oculto'); $('naMao').classList.add('oculto');
  if (!quiet) lock();
}
const slotOf = (area, i, ghost) => { const b = el('button', 'vaga'); b.dataset.a = area; b.dataset.s = i; if (ghost) b.dataset.g = ghost; return b; };
{
  const e = $('equipo'), m = $('mochila'), b = $('mochilaBarra');
  ['Cabeça', 'Peito', 'Pernas', 'Pés', 'Mão esquerda'].forEach((n, i) => e.append(slotOf(0, 36 + i, n)));
  for (let i = 9; i < 36; i++) m.append(slotOf(0, i));
  for (let i = 0; i < 9; i++) { b.append(slotOf(0, i)); $('grade').append(slotOf(2, i)); }
  $('sai1').append(slotOf(2, 9));
}
const near = r => !r.o || screen && r.o === STATIONS[screen.k], able = r => near(r) && I.nivel >= r.nv && r.e.every(s => count(s[0]) >= s[1]);
const met = i => B.vistos[i >> 5] >> (i & 31) & 1, knows = r => creative() || met(r.s[0]) || r.e.every(s => met(s[0]));
const byId = id => C.receitas.find(r => r.id === id);
/** Por que o que esta na grade nao sai: vazio se sai. */
function gridWhy() {
  const r = byId(B.forma);
  if (!B.grade.some(Boolean)) return '';
  if (!r) return 'Nada combina com esse desenho.';
  if (!B.vezes) return 'Desenho certo, falta quantidade.';
  if (!near(r)) return 'Use: ' + items.find(t => t.k === r.o).n;
  return I.nivel < r.nv && !creative() ? 'Pede nível ' + r.nv : '';
}
let lastGrid = '';
/** Grade 3x3: o que o servidor diz que esta nela, a sombra da receita escolhida e o resultado. */
function bench() {
  const m = $('mesa'), here = STATIONS[screen.k], pick = byId(recipe), fire = here === 'fornalha', r = byId(B.forma), empty = !B.grade.some(Boolean);
  m.classList.toggle('fogo', fire || !!pick && !pick.g.length);
  const ghost = empty && pick && pick.g.length && knows(pick) ? pick : null;
  B.grade.forEach((s, i) => {
    const b = $('grade').children[i], g = ghost && ghost.g[i] >= 0;
    paint(b, g ? [ghost.e[ghost.g[i]][0], ghost.q[i], 0, 0, 0] : s);
    b.classList.toggle('sombra', !!g);
    b.setAttribute('aria-label', `Grade, linha ${Math.floor(i / 3) + 1}, casa ${i % 3 + 1}: ` + (s ? items[s[0]].n + ', ' + s[1] : 'vazia'));
  });
  const why = gridWhy(), done = !empty && !why, o = $('sai1').firstChild, k = JSON.stringify(B.grade);
  paint(o, r ? r.s : null);
  o.setAttribute('aria-label', r ? 'Resultado: ' + items[r.s[0]].n : 'Resultado: nada');
  if (done && !m.classList.contains('pronta')) play('combina', .6);
  m.classList.toggle('pronta', done); m.classList.toggle('quase', !!r && !done);
  $('mesaTexto').firstElementChild.textContent = why || (done ? items[r.s[0]].n + (r.s[1] > 1 ? ' x' + r.s[1] : '') : '');
  lastGrid = k;
}
/** Tenta tirar o resultado; se nada combina, a mesa nega com a cabeca. */
function takeResult(fast) {
  if (B.grade.some(Boolean) && gridWhy()) { const m = $('mesa'); m.classList.remove('erra'); void m.offsetWidth; m.classList.add('erra'); setTimeout(() => m.classList.remove('erra'), 700); play('falha', .5); return; }
  if (B.forma < 0) return;
  V.click(2, 9, 0, fast); send();
  const o = $('sai1').firstChild; o.classList.remove('feito'); void o.offsetWidth; o.classList.add('feito');
  sparks(o);
}
const rank = r => creative() ? 0 : able(r) ? 0 : near(r) ? 1 : 2;

/** Refaz g so se k mudou: trocar um botao entre apertar e soltar faria o clique se perder. */
const stale = (g, k) => { if (g.dataset.k === k && g.childElementCount) return false; g.dataset.k = k; g.textContent = ''; return true; };

/** Redesenha a tela aberta; chamado quando a mochila ou o estado mudam. */
function refresh() {
  if (!screen || screen.k === 'diario' || screen.k === 'mapa' || !I) return;
  const k = screen.k;
  for (const b of $('bolsa').querySelectorAll('.vaga[data-a="0"]')) {
    const i = +b.dataset.s, s = B.vagas[i];
    paint(b, s);
    if (!s && b.dataset.g) { const g = el('small'); g.textContent = b.dataset.g.replace('esquerda', 'esq.'); b.append(g); b.setAttribute('aria-label', b.dataset.g + ', vazio'); }
    b.classList.toggle('sel', k === SCR.FORJA ? i === forgeSlot : i === B.sel);
  }
  $('ficha').textContent = `Nível ${I.nivel} · Defesa ${I.defesa} · Vida ${Math.ceil(I.hp)}/${Math.round(I.hpMax)}`;
  const held = B.cursor;
  $('naMao').classList.toggle('oculto', !held);
  $('solta').classList.toggle('oculto', !held); $('abreRoupa').classList.toggle('oculto', touch && !!held);
  if (held) paint($('naMao'), held);
  $('bolsaDica').textContent = held ? 'Escolha onde pôr ' + items[held[0]].n + (touch ? half ? '. Cada toque põe um. Soltar larga no chão.' : '. Soltar larga no chão.' : '. Fora do quadro, larga no chão.') : PAD.on ? padHint() : touch ? half ? 'Toque pega metade da pilha.' : 'Toque pega e põe. Mover rápido leva direto para o outro lado.' : 'Clique pega, botão direito pega metade, Shift move rápido.';
  const g = $('lado');
  if (k === SCR.BAU) {
    if (g.childElementCount !== B.bau.length || !g.firstChild || g.firstChild.dataset.a !== '1') { g.textContent = ''; B.bau.forEach((_, i) => g.append(slotOf(1, i))); }
    B.bau.forEach((s, i) => paint(g.children[i], s));
  } else if (k === SCR.FORJA) forge(g);
  else if (k === SCR.MERCADO) market(g);
  else if (k === SCR.MARCO) route(g);
  else if (k === 'bolsa' && creative()) catalog(g);
  else { bench(); recipes(g); detail(); }
}
function catalog(g) {
  const q = simple($('busca').value), k = 'c' + q;
  if (!stale(g, k)) return;
  items.forEach((t, i) => { if (!t.cat || !names[i].includes(q)) return; const b = paint(el('button', 'vaga'), [i, 1, 0, 0, 0]); b.dataset.t = i; g.append(b); });
}
function recipes(g) {
  const q = simple($('busca').value), c = +$('categoria').value, only = $('possiveis').checked, here = STATIONS[screen.k];
  const l = C.receitas.filter(r => (c < 0 || r.c === c) && names[r.s[0]].includes(q) && (!q || knows(r)) && (!here || r.o === here)).map(r => [r, rank(r)]).filter(([, n]) => !only || !n).sort((a, b) => a[1] - b[1] || knows(b[0]) - knows(a[0]));
  const k = 'r' + l.map(([r, n]) => r.id + '.' + n + +!!knows(r)).join() + '|' + recipe;
  if (!stale(g, k)) return;
  if (!l.length) { const p = el('p'); p.textContent = 'Nada por aqui.'; g.append(p); }
  for (const [r, n] of l) {
    const known = knows(r), b = el('button', 'vaga' + (n ? ' falta' : '') + (r.id === recipe ? ' sel' : '') + (known ? '' : ' oculta1'));
    if (known) paint(b, r.s); else { b.textContent = '?'; b.title = 'Receita por descobrir'; b.setAttribute('aria-label', b.title); }
    b.dataset.r = r.id; g.append(b);
  }
}
const giveBack = () => { const b = el('button'); b.id = 'limpa'; b.textContent = 'Devolver'; b.title = 'Devolve à mochila o que está na grade'; b.onclick = () => { V.arrange(-1, 0); send(); play('item', .5); }; return b; };
function detail() {
  const d = $('receita'), r = C.receitas.find(r => r.id === recipe);
  if (!stale(d, r ? JSON.stringify([r.id, screen.k, I.nivel >= r.nv, I.modo, r.e.map(s => count(s[0])), knows(r), B.grade.some(Boolean)]) : 'nada' + screen.k + B.grade.some(Boolean))) return;
  if (!r) { const p = el('p'); p.textContent = B.grade.some(Boolean) ? touch ? 'Toque no resultado para pegar. Mover rápido pega tudo.' : 'Clique no resultado para pegar. Shift pega tudo.' : STATIONS[screen.k] === 'fornalha' ? 'Escolha o que assar ou queimar. Gasta lenha ou turfa.' : 'Arraste os materiais para a grade ou escolha uma receita abaixo. Apagada: falta material, nível ou oficina.'; d.append(p); if (B.grade.some(Boolean)) { const w = el('div', 'linha'); w.append(giveBack()); d.append(w); } return; }
  if (!knows(r)) {
    const h = el('strong'), p = el('p');
    h.textContent = 'Receita por descobrir';
    p.textContent = 'Leva: ' + r.e.map(s => met(s[0]) ? items[s[0]].n : '???').join(', ') + '. Ache o que falta para aprender' + (STATIONS[screen.k] === 'fornalha' ? '.' : ', ou acerte o desenho na grade.');
    d.append(h, p); return;
  }
  const h = el('strong'), l = el('div', 'custo');
  h.textContent = items[r.s[0]].n + (r.s[1] > 1 ? ' x' + r.s[1] : '');
  for (const s of r.e) { const has = count(s[0]), b = paint(el('span', 'vaga' + (has < s[1] && !creative() ? ' pouco' : '')), [s[0], 1, 0, 0, 0], has + '/' + s[1]); l.append(b); }
  d.append(h, l);
  const st = r.o && items.find(t => t.k === r.o), why = !near(r) ? 'Use: ' + (st ? st.n : r.o) : I.nivel < r.nv && !creative() ? 'Pede nível ' + r.nv : '';
  if (why) { const p = el('p', 'pede'); p.textContent = why; d.append(p); return; }
  const max = creative() ? 64 : Math.min(...r.e.map(s => Math.floor(count(s[0]) / s[1]))), w = el('div', 'linha');
  for (const n of max > 1 ? [1, Math.min(max, 10), ...(max > 10 ? [max] : [])] : [1]) {
    const b = el('button', n === 1 ? 'forte' : '');
    b.textContent = n === 1 ? 'Fazer' : n === max && max > 10 ? 'Tudo' : 'Fazer ' + n; b.disabled = max < 1; b.dataset.n = n;
    b.onclick = () => { V.craft(r.id, n); send(); play('fabrica', .6); sparks($('mesa').classList.contains('fogo') ? b : $('sai1').firstChild); };
    w.append(b);
  }
  if (r.g.length) { const b = el('button'); b.id = 'arruma'; b.textContent = 'Pôr na grade'; b.disabled = max < 1; b.onclick = e => { V.arrange(r.id, e.shiftKey ? 64 : 1); send(); }; w.append(b); }
  if (B.grade.some(Boolean)) w.append(giveBack());
  d.append(w);
  if (items[r.s[0]].d) d.title = items[r.s[0]].d;
}
/** Efeitos ativos, um por linha, com a barrinha do que falta. As linhas sao reaproveitadas; cheio = maior duracao vista desde que comecou. */
const auras = { rows: [], top: new Map(), was: new Map() };
function drawEffects() {
  const f = I.efeitos, box = $('efeitos'), now = new Map();
  let n = 0;
  const row = (text, color, part) => {
    let r = auras.rows[n++];
    if (!r) { r = { d: el('div'), t: el('span'), b: el('i') }; r.d.append(r.t, r.b); auras.rows.push(r); }
    if (!r.d.parentNode) box.append(r.d);
    if (r.t.textContent !== text) r.t.textContent = text;
    const c = color === null ? '' : '#' + (color & 0xffffff).toString(16).padStart(6, '0'), w = Math.round(part * 100) + '%';
    if (r.c !== c) { r.c = c; r.b.style.background = c; r.b.hidden = !c; }
    if (r.w !== w) r.b.style.width = r.w = w;
  };
  for (let i = 0; i + 2 < f.length; i += 3) {
    const [k, left, level] = [f[i], f[i + 1], f[i + 2]], e = C.efeitos[k], s = Math.floor(left / 20);
    now.set(k, left);
    if (!auras.was.has(k) || left > auras.was.get(k)) auras.top.set(k, left);
    row(e.n + (level > 1 ? ' ' + level : '') + ' ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), e.c, Math.min(1, left / Math.max(1, auras.top.get(k))));
  }
  auras.was = now;
  if (I.evento) row(C.eventos[I.evento], null, 0);
  for (let i = n; i < auras.rows.length; i++) auras.rows[i].d.remove();
}
function forge(g) {
  const s = B.vagas[forgeSlot], c = forgeSlot < 0 ? [] : V.forge(forgeSlot), p = el('p');
  if (!stale(g, JSON.stringify([forgeSlot, s, c, c.length && count(c[0]), I.nivel, I.modo]))) return;
  if (!s || !s[3]) { p.textContent = 'Escolha na mochila uma ferramenta, arma ou armadura para aprimorar. Cada nível dá mais dano ou defesa e a deixa nova.'; g.append(p); return; }
  g.append(paint(el('span', 'vaga'), s));
  p.textContent = items[s[0]].n + (s[4] ? ' +' + s[4] : '');
  g.append(p);
  // desfazer: o primeiro toque explica, o segundo faz
  const u = V.undo(forgeSlot), row = el('div', 'linha'), gain = el('p', 'ganho');
  if (u.length) {
    const k = el('button'), slot = forgeSlot; let sure = false;
    k.id = 'desfaz'; k.textContent = u[2] ? 'Desfazer' : 'Gasta demais para desfazer'; k.disabled = !u[2];
    k.onclick = () => {
      if (sure) { V.upgrade(~slot); send(); return; }
      sure = true; k.textContent = 'Confirmar';
      gain.textContent = `Volta a +${s[4] - 1} e devolve ${u[1]} ${items[u[0]].n}.`;
    };
    row.append(k);
  }
  if (!c.length) { p.textContent += ': já está no auge.'; g.append(gain, row); return; }
  const has = count(c[0]), b = el('button', 'forte'), q = el('p');
  q.textContent = `${items[c[0]].n}: ${has}/${c[1]} · Nível ${I.nivel}/${c[2]}`;
  b.textContent = 'Aprimorar para +' + (s[4] + 1);
  b.disabled = !creative() && (has < c[1] || I.nivel < c[2]);
  b.onclick = () => { V.upgrade(forgeSlot); send(); };
  gain.textContent = V.gains(forgeSlot);
  row.prepend(b);
  g.append(q, gain, row);
}
function market(g) {
  const d = screen.data, p = el('p'), m = el('p');
  if (!stale(g, JSON.stringify([d.npc, d.enc, I.enc, I.encN, B.vagas.slice(0, 36)]))) return;
  p.textContent = '“' + d.x + '”';
  g.append(p);
  if (d.enc >= 0) {
    // pedido do morador: aceitar, entregar ou esperar a outra terminar
    const e = C.encomendas[d.enc], mine = I.enc === d.enc, busy = I.enc >= 0 && !mine, r = el('div', 'pedido'), t = el('strong'), x = el('p'), w = el('div', 'oferta'), n = el('span'), k = el('button', 'forte');
    t.textContent = e.t + (mine ? `  ${I.encN}/${e.n}` : ''); x.textContent = busy ? 'Termine antes a outra encomenda.' : e.x;
    n.textContent = `+${e.xp} exp.`; k.textContent = mine ? 'Entregar' : 'Aceitar'; k.disabled = busy || mine && I.encN < e.n;
    k.onclick = () => { V.favor(d.npc, mine ? 1 : 0); send(); };
    w.append(...e.p.map(s => paint(el('span', 'vaga'), s)), n, k); r.append(t, x, w); g.append(r);
  }
  for (let i = 0; i + 2 < d.of.length; i += 3) {
    const [a, b, o] = d.of.slice(i, i + 3), r = el('div', 'oferta'), t = el('span'), k = el('button');
    r.append(paint(el('span', 'vaga'), a));
    if (b) r.append(paint(el('span', 'vaga'), b));
    r.append('→', paint(el('span', 'vaga'), o));
    t.textContent = items[o[0]].n;
    k.textContent = 'Trocar';
    k.disabled = count(a[0]) < a[1] || b && count(b[0]) < b[1];
    k.onclick = () => { V.trade(d.npc, i / 3); send(); };
    r.append(t, k);
    g.append(r);
  }
  m.textContent = d.of.length ? 'Suas moedas: ' + count(COINS) : 'Hoje só conversa.';
  g.append(m);
}
/** Marco de viagem: os outros marcos, do mais perto ao mais longe. */
function route(g) {
  const d = screen.data, p = el('p'), f = el('p');
  if (!stale(g, 'marco' + d.a + d.m.length)) return;
  p.textContent = 'Você está em ' + d.a + '.';
  g.append(p);
  for (const m of d.m) {
    const r = el('div', 'oferta destino'), t = el('span'), n = el('strong'), w = el('small'), k = el('button', 'forte');
    n.textContent = m.n; w.textContent = m.d; k.textContent = 'Viajar'; k.setAttribute('aria-label', 'Viajar para ' + m.n);
    k.onclick = () => { V.travel(m.i); send(); close(); };
    t.append(n, w); r.append(t, k); g.append(r);
  }
  f.textContent = d.m.length ? 'Cada viagem gasta um pouco de fome e sede.' : 'Toque em outro marco para poder viajar entre eles.';
  g.append(f);
}
function journal() {
  const g = $('diarioLista');
  g.classList.toggle('quadros', tab === 2);
  $('diarioTopo').textContent = `Nível ${I.nivel} · Experiência ${I.xp}/${I.xpProx} · ${I.pontos} ${I.pontos === 1 ? 'ponto livre' : 'pontos livres'}`;
  // na tela baixa a linha de cima some: os pontos por gastar aparecem na propria aba
  $('diario').querySelector('[data-aba="0"]').dataset.pontos = I.pontos ? ` (${I.pontos})` : '';
  if (tab === 2) {
    $('diario').querySelectorAll('[data-aba]').forEach(b => b.classList.toggle('forte', +b.dataset.aba === tab));
    if (bookBoard.root.parentNode !== g) { g.dataset.k = 'q'; g.replaceChildren(bookBoard.root); }
    bookBoard.draw(JSON.parse(V.feats()));
    return;
  }
  if (!stale(g, JSON.stringify([tab, I.hab, I.pontos, I.missao, I.feito, I.conq, I.enc, I.encN]))) return;
  $('diario').querySelectorAll('[data-aba]').forEach(b => b.classList.toggle('forte', +b.dataset.aba === tab));
  const line = (t, x, on, i = -1) => { const d = el('div', 'item' + (on ? ' vale' : '')), s = el('div'), b = el('strong'), p = el('small'); b.textContent = t; p.textContent = x; s.append(b, p); if (i >= 0) { const c = paint(el('span', 'vaga'), [i, 1]); c.removeAttribute('title'); c.removeAttribute('aria-label'); c.setAttribute('aria-hidden', 'true'); d.append(c); } d.append(s); g.append(d); return d; };
  if (tab === 0) C.habilidades.forEach((h, i) => {
    const v = I.hab[i] || 0, d = line(h.n + '  ' + '●'.repeat(v) + '○'.repeat(h.max - v), h.d, v, h.i), b = el('button');
    b.textContent = '+'; b.setAttribute('aria-label', 'Melhorar ' + h.n); b.disabled = !I.pontos || v >= h.max;
    b.onclick = () => { V.skillUp(i); send(); play('nivel', .6); };
    d.append(b);
  });
  else if (tab === 1) {
    if (I.enc >= 0) {
      const e = C.encomendas[I.enc], d = line('Encomenda: ' + e.t, e.de + ': ' + e.x, true, e.i), s = el('span'), k = el('button');
      s.textContent = I.encN + '/' + e.n; k.textContent = 'Desistir'; k.onclick = () => { V.favor(0, 2); send(); };
      d.append(s, k);
    }
    C.missoes.forEach((q, i) => {
      if (i > I.missao + 1) return;
      const d = line(i > I.missao ? '???' : q.t, i > I.missao ? 'Conclua a missão atual para descobrir.' : q.x, i === I.missao, i > I.missao ? -1 : q.i);
      if (i < I.missao) { const s = el('span'); s.textContent = 'Feita'; d.append(s); }
      else if (i === I.missao) { const s = el('span'); s.textContent = Math.min(I.feito, q.n) + '/' + q.n; d.append(s, ...q.p.map(r => paint(el('span', 'vaga'), r))); }
    });
    if (I.missao >= C.missoes.length) line('Fim', 'Todas as missões principais foram cumpridas.', true);
    else if (I.enc < 0) g.children[I.missao].scrollIntoView({ block: 'center' });
  }
}
$('diario').querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { tab = +b.dataset.aba; journal(); });
$('fecha').onclick = $('fechaDiario').onclick = () => close();
// um modo de cada vez: mover rapido, ou metade da pilha (com item na mao, larga um)
const bagMode = (q, h) => { quick = q; half = h; $('rapido').classList.toggle('ligado', q); $('metade').classList.toggle('ligado', h); refresh(); };
$('rapido').onclick = () => bagMode(!quick, false);
$('metade').onclick = () => bagMode(false, !half);
$('solta').onclick = () => { if (B.cursor) { V.toss(true); send(); } };
for (const i of ['busca', 'categoria', 'possiveis']) $(i).oninput = () => refresh();
$('bolsa').addEventListener('contextmenu', e => e.preventDefault());
$('bolsa').addEventListener('pointermove', e => { $('naMao').style.left = e.clientX + 'px'; $('naMao').style.top = e.clientY + 'px'; });
$('bolsa').addEventListener('pointerdown', e => {
  $('naMao').style.left = e.clientX + 'px'; $('naMao').style.top = e.clientY + 'px';
  if (e.target === $('bolsa')) { if (B.cursor) { V.toss(true); send(); } return; }
  const b = e.target.closest('button.vaga');
  if (!b || e.button > 1 && e.button !== 2) return;
  const d = b.dataset;
  // numa lista que rola, o dedo pode estar so rolando: ali vale o clique completo
  if (d.a === undefined) return;
  e.preventDefault();
  pull = { b, had: !!B.cursor, right: e.button === 2 || half, fast: e.shiftKey || quick };
  slotClick(d, e.button === 2 || half ? 1 : 0, e.shiftKey || quick);
});
// arrastar: pega numa casa e solta em outra; com o botao direito, larga um em cada casa da grade por onde passa
let pull = null;
const under = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#bolsa .vaga[data-a]');
addEventListener('pointermove', e => {
  if (!pull || !pull.had || !pull.right || !screen || !B.cursor) return;
  const b = under(e);
  if (b && b !== pull.b && b.dataset.a === '2' && b.dataset.s !== '9') { pull.b = b; slotClick(b.dataset, 1, false); }
});
addEventListener('pointercancel', () => { pull = null; });
addEventListener('pointerup', e => {
  const g = pull;
  pull = null;
  if (!g || g.had || g.fast || !screen || g.b.dataset.s === '9' && g.b.dataset.a === '2') return;
  const b = under(e);
  if (b && b !== g.b) slotClick(b.dataset, 0, false);
});
$('bolsa').addEventListener('click', e => {
  const b = e.target.closest('button.vaga');
  if (!b) return;
  if (b.dataset.r !== undefined) { recipe = +b.dataset.r; play('passa', .5); refresh(); }
  else if (b.dataset.t !== undefined) { V.creativeTake(+b.dataset.t); send(); play('item', .5); }
  // teclado: Enter e Espaco chegam aqui sem ponteiro
  else if (e.detail === 0 && b.dataset.a !== undefined) slotClick(b.dataset, 0, e.shiftKey || quick);
});
function slotClick(d, button, fast) {
  if (screen.k === SCR.FORJA && !B.cursor && button === 0 && !fast) { const s = B.vagas[+d.s]; if (s && s[3]) { forgeSlot = +d.s; refresh(); return; } }
  if (d.a === '2' && d.s === '9') return takeResult(fast);
  V.click(+d.a, +d.s, button, fast); send();
  play('item', .5);
}

// ---------- conversa
let talking = false;
function talk(first) {
  if (!open || paused || screen) return;
  talking = true;
  free();
  $('fala').classList.remove('oculto');
  $('falaTexto').placeholder = touch ? 'Conversa ou /comando' : 'Escreva e aperte Enter';
  $('falaTexto').value = first;
  $('falaTexto').focus();
}
function hush(back) { talking = false; $('fala').classList.add('oculto'); $('falaTexto').blur(); if (back) lock(); }
$('falaSai').onclick = () => hush(true);
$('fala').onsubmit = e => { e.preventDefault(); const t = $('falaTexto').value.trim().slice(0, 200); if (t) { V.say(t); send(); } hush(true); };

// ---------- mapa
const HUES = C.cores.map(c => '#' + (c & 0xffffff).toString(16).padStart(6, '0')), mini = $('mini').getContext('2d'), sheet = el('canvas'), chart = $('carta2').getContext('2d'), big = el('canvas');
const STEPS = [.25, .5, 1, 2, 4], REACH = [32, 64, 128];
let marksText = '', marks = [], miniAt = 0, miniPos = [0, 0, 0, 0], view = { x: 0, z: 0, k: 2, v: null }, chosen = -1, hand = null, pinch = new Map(), charted = 0;
/** Pontos ARGB do nucleo numa tela solta. */
function pour(c, w, h, px) {
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'), o = g.createImageData(w, h), d = new Uint32Array(o.data.buffer);
  for (let i = 0; i < d.length; i++) { const p = px[i]; d[i] = p & 0xff00ff00 | (p & 255) << 16 | p >>> 16 & 255; }
  g.putImageData(o, 0, 0);
}
function readMarks() { const t = V.marks(); if (t === marksText) return false; marksText = t; marks = JSON.parse(t).map((m, i) => ({ i, dim: m[0], x: m[1], y: m[2], z: m[3], c: m[4], on: !!m[5], n: m[6] })); return true; }
function gem(g, x, y, r, c) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = r / 3; g.strokeStyle = '#0a1512'; g.stroke(); }
function arrow(g, x, y, r) { const a = yaw * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), p = (u, v) => [x - s * v - c * u, y + c * v - s * u]; g.beginPath(); g.moveTo(...p(0, r * 1.25)); g.lineTo(...p(r * .8, -r)); g.lineTo(...p(0, -r * .5)); g.lineTo(...p(-r * .8, -r)); g.closePath(); g.fillStyle = '#ff5a3a'; g.fill(); g.lineWidth = r / 5; g.strokeStyle = '#fff4d8'; g.stroke(); }
/** O mapa pequeno anda junto com o jogador; a imagem so e refeita quando ele muda de bloco. */
function drawMini(now, dt) {
  const on = cfg.mapa >= 0 && screen?.k !== 'mapa';
  $('mini').classList.toggle('oculto', cfg.mapa < 0);
  if (V.mini(Math.max(0, cfg.mapa), dt, on)) { miniPos = V.miniPlace(); pour(sheet, miniPos[0], miniPos[0], V.miniPixels()); miniAt = 0; }
  if (screen?.k === 'mapa' && (V.chartVersion() !== view.v || readMarks()) && now > charted + 200) drawChart(now);
  if (!on || now < miniAt) return;
  miniAt = now + 60;
  readMarks();
  const S = 240, r = REACH[cfg.mapa], k = S / 2 / r, g = mini, n = miniPos[0], at = (x, z) => [S / 2 + (x - P[0]) * k, S / 2 + (z - P[2]) * k];
  g.save();
  g.clearRect(0, 0, S, S);
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 3, 0, 7); g.clip();
  g.fillStyle = '#0f1614'; g.fillRect(0, 0, S, S);
  g.imageSmoothingEnabled = false;
  const [x0, y0] = at(miniPos[1] - Math.floor(n / 2), miniPos[2] - Math.floor(n / 2));
  g.drawImage(sheet, x0, y0, n * k, n * k);
  for (const e of V.beings()) { const p = e.split('|'); if (+p[7] || !p[1].startsWith('npc_')) continue; gem(g, ...at(+p[2], +p[4]), 5, '#8fe0a0'); }
  for (const m of marks) if (m.on && m.dim === I.dim) {
    let [x, y] = at(m.x + .5, m.z + .5); const d = Math.hypot(x - S / 2, y - S / 2), q = S / 2 - 12;
    if (d > q) { x = S / 2 + (x - S / 2) * q / d; y = S / 2 + (y - S / 2) * q / d; }
    gem(g, x, y, 7, HUES[m.c]);
  }
  arrow(g, S / 2, S / 2, 9);
  g.restore();
  g.lineWidth = 4; g.strokeStyle = '#ffc93a'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 3, 0, 7); g.stroke();
  g.fillStyle = '#ffc93a'; g.font = '700 20px "Chakra Petch",system-ui'; g.textAlign = 'center'; g.fillText('N', S / 2, 22);
}
function openMap() { view.x = P[0]; view.z = P[2]; view.v = null; chosen = -1; editMark(-1); readMarks(); drawChart(performance.now()); }
const spot = e => { const b = $('carta2').getBoundingClientRect(), s = STEPS[view.k]; return [view.x + (e.clientX - b.left - b.width / 2) * s, view.z + (e.clientY - b.top - b.height / 2) * s]; };
function drawChart(now) {
  charted = now;
  const c = $('carta2'), w = c.clientWidth, h = c.clientHeight, s = STEPS[view.k], g = chart, at = (x, z) => [w / 2 + (x - view.x) / s, h / 2 + (z - view.z) / s];
  if (!w) return;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  // um ponto por bloco quando perto; um por ponto da tela quando longe
  const q = Math.max(1, s), nx = Math.ceil(w * s / q) + 2, nz = Math.ceil(h * s / q) + 2, x0 = Math.floor((view.x - w / 2 * s) / q) * q, z0 = Math.floor((view.z - h / 2 * s) / q) * q;
  pour(big, nx, nz, V.chart(nx, nz, x0, z0, q));
  view.v = V.chartVersion();
  g.fillStyle = '#0f1614'; g.fillRect(0, 0, w, h);
  g.imageSmoothingEnabled = false;
  const [px, py] = at(x0, z0);
  g.drawImage(big, px, py, nx * q / s, nz * q / s);
  g.textAlign = 'center';
  if (regionNames) {
    g.font = '800 15px "Chakra Petch",system-ui'; g.lineWidth = 4; g.lineJoin = 'round';
    const taken = [], [hx, hy] = at(P[0], P[2]), busy = [[hx - 9, hy - 9, hx + 9, hy + 9]];
    // o que o nome de uma regiao nao pode cobrir: a seta e os marcos com seus nomes
    g.save(); g.font = '600 13px "Chakra Petch",system-ui';
    for (const m of marks) if (m.dim === I.dim) { const [x, y] = at(m.x + .5, m.z + .5), e = s <= 2 ? Math.max(9, g.measureText(m.n).width / 2 + 3) : 9; busy.push([x - e, y - 9, x + e, y + (s <= 2 ? 25 : 9)]); }
    g.restore();
    for (const [n, x, z] of JSON.parse(V.regions(view.x - w / 2 * s, view.z - h / 2 * s, view.x + w / 2 * s, view.z + h / 2 * s, s * .8))) {
      const [a, b] = at(x, z), t = n.toUpperCase(), half = g.measureText(t).width / 2 + 6;
      if (half * 2 > w) continue;
      const X = clamp(a, half, w - half);
      let Y = clamp(b, 22, h - 10);
      // o nome sai de cima da seta de quem joga, para o lado em que ja estava
      if (Math.abs(X - hx) < half + 9 && Y > hy - 16 && Y < hy + 26) Y = Y < hy + 5 && hy > 38 || hy + 26 > h - 10 ? hy - 16 : hy + 26;
      // e tambem dos marcos: a altura livre mais perto; se nao houver, fica
      seek: for (let d = 0; d <= 72; d += 4) for (const T of [Y - d, Y + d]) {
        if (d && (T < 22 || T > h - 10) || busy.some(q => X + half > q[0] && X - half < q[2] && T + 3 > q[1] && T - 13 < q[3])) continue;
        Y = T; break seek;
      }
      // o maior vem primeiro; quem encosta nele fica sem nome
      if (taken.some(q => Math.abs(q[0] - X) < q[2] + half && Math.abs(q[1] - Y) < 20)) continue;
      taken.push([X, Y, half]);
      g.strokeStyle = '#0a1512cc'; g.strokeText(t, X, Y); g.fillStyle = '#fff4d6e0'; g.fillText(t, X, Y);
    }
  }
  g.font = '600 13px "Chakra Petch",system-ui';
  for (const m of marks) if (m.dim === I.dim) {
    const [x, y] = at(m.x + .5, m.z + .5);
    g.globalAlpha = m.on ? 1 : .45; gem(g, x, y, m.i === chosen ? 10 : 7, HUES[m.c]);
    if (s <= 2) { g.lineWidth = 3; g.strokeStyle = '#0a1512'; g.strokeText(m.n, x, y + 21); g.fillStyle = '#f3ead0'; g.fillText(m.n, x, y + 21); }
    g.globalAlpha = 1;
  }
  arrow(g, ...at(P[0], P[2]), 9);
}
let regionNames = true;
$('mapaNomes').onclick = e => { regionNames = !regionNames; e.currentTarget.classList.toggle('ligado', regionNames); e.currentTarget.setAttribute('aria-pressed', regionNames); drawChart(performance.now()); };
const zoomMap = (d, e) => { const k = clamp(view.k + d, 0, STEPS.length - 1); if (e) { const [x, z] = spot(e), f = STEPS[k] / STEPS[view.k]; view.x = x + (view.x - x) * f; view.z = z + (view.z - z) * f; } view.k = k; drawChart(performance.now()); };
const markAt = e => { const [x, z] = spot(e), r = 14 * STEPS[view.k]; return marks.filter(m => m.dim === I.dim).map(m => [Math.hypot(m.x + .5 - x, m.z + .5 - z), m.i]).filter(m => m[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1] ?? -1; };
/** Ficha do marco escolhido; -1 fecha. */
function editMark(i) {
  chosen = i;
  const m = marks[i], f = $('marco');
  f.classList.toggle('oculto', !m);
  if (!m) return;
  $('marcoNome').value = m.n; $('marcoVer').checked = m.on; $('marcoOnde').textContent = `X ${m.x}  Y ${m.y}  Z ${m.z}`;
  $('marcoCores').replaceChildren(...HUES.map((h, c) => { const b = el('button', c === m.c ? 'ligado' : ''); b.type = 'button'; b.style.background = h; b.setAttribute('aria-label', 'Cor ' + (c + 1)); b.onclick = () => { storeMark(c); editMark(i); }; return b; }));
}
function storeMark(c = marks[chosen]?.c) { if (!marks[chosen]) return; V.mark(chosen, 0, 0, $('marcoNome').value.trim() || 'Marco', c, $('marcoVer').checked); readMarks(); drawChart(performance.now()); }
function addMark(x, z) { V.mark(-1, Math.floor(x), Math.floor(z), 'Marco ' + (marks.length + 1), marks.length % HUES.length, true); readMarks(); editMark(marks.length - 1); drawChart(performance.now()); play('passa', .5); }
$('marcoNome').onchange = $('marcoVer').onchange = () => storeMark();
$('marco').onsubmit = e => { e.preventDefault(); storeMark(); editMark(-1); drawChart(performance.now()); };
$('marcoApaga').onclick = () => { V.mark(chosen, 0, 0, '', 0, false); readMarks(); editMark(-1); drawChart(performance.now()); };
$('mapaMais').onclick = () => zoomMap(-1); $('mapaMenos').onclick = () => zoomMap(1);
$('mapaEu').onclick = () => { view.x = P[0]; view.z = P[2]; drawChart(performance.now()); };
$('mapaMarca').onclick = () => addMark(P[0], P[2]);
$('mapaFecha').onclick = () => close();
{
  const c = $('carta2');
  c.oncontextmenu = e => { e.preventDefault(); };
  c.onwheel = e => { e.preventDefault(); if (e.deltaY) zoomMap(Math.sign(e.deltaY), e); };
  c.onpointerdown = e => {
    c.setPointerCapture(e.pointerId);
    pinch.set(e.pointerId, e);
    if (e.button === 2) { const i = markAt(e); if (i >= 0) editMark(i); else addMark(...spot(e)); return; }
    hand = { x: e.clientX, y: e.clientY, far: 0, t: e.timeStamp };
  };
  c.onpointermove = e => {
    const [x, z] = spot(e);
    { const b = V.biomeAt(Math.floor(x), Math.floor(z)); $('mapaOnde').textContent = `X ${Math.floor(x)}  Z ${Math.floor(z)}${b && '  ' + b}`; }
    if (!pinch.has(e.pointerId)) return;
    if (pinch.size === 2) {
      // dois dedos: afastar ou juntar troca o nivel
      const far = () => { const [a, b] = [...pinch.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }, was = far();
      pinch.set(e.pointerId, e);
      hand = null;
      pinch.sum = (pinch.sum || 0) + far() - was;
      if (Math.abs(pinch.sum) > 60) { zoomMap(-Math.sign(pinch.sum), e); pinch.sum = 0; }
      return;
    }
    pinch.set(e.pointerId, e);
    if (!hand) return;
    const dx = e.clientX - hand.x, dy = e.clientY - hand.y;
    hand.far += Math.hypot(dx, dy); hand.x = e.clientX; hand.y = e.clientY;
    if (hand.far < 5) return;
    view.x -= dx * STEPS[view.k]; view.z -= dy * STEPS[view.k];
    drawChart(performance.now());
  };
  c.onpointerup = c.onpointercancel = e => {
    pinch.delete(e.pointerId); pinch.sum = 0;
    // toque curto abre o marco; toque longo parado cria um
    if (hand && hand.far < 8 && e.type === 'pointerup') { const i = markAt(e); if (i >= 0) editMark(i); else if (e.pointerType === 'touch' && e.timeStamp - hand.t > 450) addMark(...spot(e)); else editMark(-1); drawChart(performance.now()); }
    hand = null;
  };
}

// ---------- controles
let locked = false, noLock = false, drag = null;
function lock() {
  if (touch || noLock || PAD.on || !canvas.requestPointerLock) return;
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch { noLock = true; }
}
// quem ja prendeu uma vez so recebeu uma recusa passageira, comum logo depois do Esc: o proximo clique prende
document.addEventListener('pointerlockerror', () => { if (!noLock && !held && document.hasFocus()) { noLock = true; note('Arraste para olhar', 'Este navegador não prende o ponteiro aqui: arraste com o botão, clique para quebrar.'); } });
document.addEventListener('pointerlockchange', () => {
  const was = locked, now = performance.now();
  locked = document.pointerLockElement === canvas;
  if (locked) {
    held = true;
    // quem acabou de pedir para renascer espera a vida voltar com o ponteiro ja preso
    if (!ready() && !(I && I.morto && now - reborn < 3000)) drop();
  } else if (now - dropped < 1500) {
    // foi o jogo que soltou; se a tela ja fechou nesse meio tempo, prende de novo em vez de pausar
    dropped = -1e9;
    if (ready()) lock();
  } else if (was && !PAD.on && ready()) pause(true);
});
const turn = (dx, dy, k = 1) => { yaw += dx * cfg.sens * .0125 * k; pitch = clamp(pitch + dy * cfg.sens * .0125 * k * (cfg.inv ? -1 : 1), -89.9, 89.9); };
document.addEventListener('mousemove', e => { if (locked) turn(e.movementX, e.movementY); });
const ready = () => open && !cine[4] && !paused && !screen && !talking && !(I && I.morto);
const STICK = { id: null, x: 0, y: 0, side: 0, ahead: 0 }, look = { id: null };
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  wakeAudio();
  if (talking) hush(false);
  if (!ready()) return;
  if (e.pointerType === 'touch' || touch) {
    try { canvas.setPointerCapture(e.pointerId); } catch { }
    if (e.clientX < innerWidth * .42 && STICK.id === null) {
      Object.assign(STICK, { id: e.pointerId, x: e.clientX, y: e.clientY, side: 0, ahead: 0 });
      const m = $('manche'); m.classList.remove('oculto'); m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px'; m.firstChild.style.transform = '';
    } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, far: 0 });
    return;
  }
  if (!locked && !noLock) { lock(); return; }
  if (noLock) { drag = { x: e.clientX, y: e.clientY, far: 0, b: e.button, t: e.timeStamp }; canvas.setPointerCapture(e.pointerId); return; }
  press(e.button);
});
function press(b) {
  if (b === 0) hold.hit = hold.hitNow = true;
  else if (b === 2) hold.put = hold.putNow = true;
  else if (b === 1) hold.copy = true;
}
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === STICK.id) {
    const dx = e.clientX - STICK.x, dy = e.clientY - STICK.y, l = Math.hypot(dx, dy), k = Math.min(1, l / 48) / (l || 1);
    STICK.side = dx * k; STICK.ahead = -dy * k; STICK.run = l > 62;
    $('manche').firstChild.style.transform = `translate(${dx * k * 44}px,${dy * k * 44}px)`;
  } else if (e.pointerId === look.id) {
    const dx = e.clientX - look.x, dy = e.clientY - look.y;
    look.far += Math.hypot(dx, dy); look.x = e.clientX; look.y = e.clientY;
    turn(dx, dy, 1.9);
  } else if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.far += Math.hypot(dx, dy); drag.x = e.clientX; drag.y = e.clientY;
    turn(dx, dy, 1.6);
  }
});
const lift = e => {
  if (e.pointerId === STICK.id) { STICK.id = null; STICK.side = STICK.ahead = 0; STICK.run = false; $('manche').classList.add('oculto'); }
  else if (e.pointerId === look.id) {
    if (look.far < 12 && e.timeStamp - look.t < 280 && ready()) hold.hitNow = true;
    look.id = null; hold.hit = false;
  } else if (drag) {
    if (drag.far < 6 && ready() && e.timeStamp - drag.t < 280) { if (drag.b === 2) hold.putNow = true; else if (drag.b === 1) hold.copy = true; else hold.hitNow = true; }
    drag = null; hold.hit = hold.put = false;
  }
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
addEventListener('pointerup', e => { if (!touch && !drag) hold.hit = hold.put = false; });
const choose = i => { V.select((i + 9) % 9); fresh = true; };
addEventListener('wheel', e => { if (ready() && e.deltaY) choose(B.sel + Math.sign(e.deltaY)); }, { passive: true });
const button = (id, down, up) => { const b = $(id); b.onpointerdown = e => { e.preventDefault(); wakeAudio(); b.classList.add('ligado'); down(e); }; b.onpointerup = b.onpointercancel = b.onpointerleave = () => { b.classList.remove('ligado'); if (up) up(); }; };
button('pula', () => keys.add('Space'), () => keys.delete('Space'));
// dois toques seguidos deixam agachado; mais um levanta. Voando, so desce enquanto aperta
let crouch = false, crouchAt = -1e9;
button('abaixa', e => { const t = e.timeStamp; crouch = !crouch && t - crouchAt < 380 && !V.me()[6]; crouchAt = t; keys.add('KeyC'); }, () => { if (!crouch) keys.delete('KeyC'); });
function crouchLook() {
  if (!touch) return;
  if (crouch && (!keys.has('KeyC') || V.me()[6])) { crouch = false; keys.delete('KeyC'); }
  $('abaixa').classList.toggle('preso', crouch);
  const t = V.me()[6] ? 'Descer' : 'Agachar'; if ($('abaixa').textContent !== t) $('abaixa').textContent = t;
}
button('poe', () => { hold.put = hold.putNow = true; }, () => hold.put = false);
button('voa', () => toggleFly());
$('pausa').onclick = () => pause(true); $('abre').onclick = () => show('bolsa'); $('livro').onclick = () => show('diario'); $('carta').onclick = () => show('mapa'); $('mini').onclick = () => show('mapa');
const toggleFly = () => { if (open && creative()) { const f = !V.me()[6]; V.fly(f); note(f ? 'Voando' : 'Andando'); } };
addEventListener('keydown', e => {
  const typing = e.target.matches && e.target.matches('input,select');
  if (dress.isOpen()) { if (e.code === 'Escape') dress.show(false); return; }
  if (e.code === 'Escape' && !$('config').classList.contains('oculto')) { settings(false); return; }
  if (!playing) { if (e.code === 'Escape') page('inicio'); return; }
  if (e.code === 'Escape') { if (talking) hush(true); else if (screen) close(); else if (paused) { pause(false); lock(); } else if (!(I && I.morto)) pause(true); return; }
  if (typing) return;
  if (!$('config').classList.contains('oculto')) return;
  const code = unmap(e.code);
  if (['Space', 'F3', 'Tab', 'ArrowUp', 'ArrowDown', 'Slash'].includes(e.code) && !screen && !paused || /^Digit|^Key/.test(e.code) && !e.ctrlKey && !e.metaKey) e.preventDefault();
  if (e.repeat) return;
  if (code === 'KeyE' || code === 'KeyK' || code === 'KeyM') { const k = { KeyE: 'bolsa', KeyK: 'diario', KeyM: 'mapa' }[code]; if (screen) close(); else if (k === 'diario' && performance.now() < cheerAt) openFeats(); else show(k); return; }
  if (!ready()) return;
  keys.add(code);
  if (code === 'KeyF') { if (creative()) toggleFly(); else { V.swapHands(); send(); } }
  else if (code === 'KeyQ') { V.toss(e.ctrlKey); send(); }
  else if (code === 'KeyT') talk('');
  else if (e.code === 'Slash') talk('/');
  else if (e.code === 'F3') { debug = !debug; $('depura').classList.toggle('oculto', !debug); }
  else if (code === 'KeyV') { cfg.cam = (cfg.cam + 1) % 3; saveCfg(); look3(); }
  else if (code === 'KeyN') { cfg.mapa = (cfg.mapa + 2) % 4 - 1; saveCfg(); miniAt = 0; }
  else if (code === 'KeyH') { shown = !shown; $('hud').style.opacity = shown ? 1 : 0; document.body.classList.toggle('semNada', !shown); V.hideHand(!shown); }
  else if (/^Digit[1-9]$/.test(e.code)) choose(+e.code[5] - 1);
});
addEventListener('keyup', e => keys.delete(unmap(e.code)));
addEventListener('blur', () => { keys.clear(); hold.hit = hold.put = false; });

// ---------- controle
// mesmas funcoes do programa; nas telas, uma moldura anda entre os botoes
const PAD = { on: false, side: 0, ahead: 0, run: false, low: 0, was: [], at: 0, here: null, spot: null };
const PANELS = ['roupa', 'config', 'morte', 'mapa', 'bolsa', 'diario', 'pausado', 'menu'];
const axis = (x, y) => { const d = Math.hypot(x, y), k = d < .18 ? 0 : Math.min(1, (d - .18) / .82) / d; return [x * k, y * k]; };
function pads(dt) {
  const g = [...navigator.getGamepads?.() || []].find(g => g && g.connected && g.buttons.length >= 16);
  if (!g) { if (PAD.on) { restPad(); PAD.on = false; aimPad(null); if (ready()) { pause(true); note('Controle desconectado', 'Ligue de novo ou use o teclado.'); } } return; }
  const b = g.buttons.map((q, i) => q.pressed || (i === 6 || i === 7) && q.value > .35), hit = i => b[i] && !PAD.was[i], out = i => !b[i] && PAD.was[i];
  const [lx, ly] = axis(g.axes[0], g.axes[1]), [rx, ry] = axis(g.axes[2], g.axes[3]);
  if (!PAD.on && (b.some(Boolean) || lx || ly || rx || ry)) { PAD.on = true; wakeAudio(); drop(); }
  if (PAD.on) {
    const panel = PANELS.find(i => !$(i).classList.contains('oculto'));
    if (panel) { restPad(); menuPad(panel, hit, b, lx, ly, rx, ry, dt); }
    else if (ready()) {
      aimPad(null);
      PAD.side = lx; PAD.ahead = -ly;
      if (hit(10)) PAD.run = !PAD.run;
      if (!lx && !ly) PAD.run = false;
      PAD.low = b[11] ? 1 : 0;
      // curva suave: devagar perto do centro, depressa na ponta
      const s = 190 * dt * cfg.sens / 11;
      yaw += rx * Math.abs(rx) * s; pitch = clamp(pitch + ry * Math.abs(ry) * s * .75 * (cfg.inv ? -1 : 1), -89.9, 89.9);
      if (hit(0)) keys.add('Space'); if (out(0)) keys.delete('Space');
      if (hit(7)) press(0); if (out(7)) hold.hit = false;
      if (hit(6)) press(2); if (out(6)) hold.put = false;
      if (hit(12)) press(1);
      if (hit(2)) { if (creative()) toggleFly(); else { V.swapHands(); send(); } }
      if (hit(4)) choose(B.sel - 1); if (hit(5)) choose(B.sel + 1);
      if (hit(13)) { V.toss(false); send(); }
      if (hit(3)) show('bolsa'); else if (hit(14)) performance.now() < cheerAt ? openFeats() : show('diario'); else if (hit(8)) show('mapa'); else if (hit(9)) pause(true);
    } else { restPad(); if (cine[4] && (hit(0) || hit(1))) sceneSkip(); }
  }
  PAD.was = b;
}
function restPad() { if (PAD.was[0]) keys.delete('Space'); if (PAD.was[6]) hold.put = false; if (PAD.was[7]) hold.hit = false; PAD.side = PAD.ahead = PAD.low = 0; PAD.run = false; }
function aimPad(e) {
  if (PAD.here !== e) { PAD.here?.classList.remove('foco'); PAD.here = e; e?.classList.add('foco'); e?.scrollIntoView({ block: 'nearest' }); if (e) play('passa', .25); }
  if (!e) { PAD.spot = null; return; }
  if (screen && screen.k !== 'mapa' && screen.k !== 'diario' && B && !B.cursor) $('bolsaDica').textContent = padHint();
  const r = e.getBoundingClientRect();
  PAD.spot = [r.left + r.width / 2, r.top + r.height / 2];
  $('naMao').style.left = PAD.spot[0] + 14 + 'px'; $('naMao').style.top = PAD.spot[1] + 14 + 'px';
}
/** Nome do item sob a moldura, ou o que cada botao faz. */
const padHint = () => PAD.here?.title?.split('\n').slice(0, 3).join(' · ') || 'A pega e põe, X pega metade, RB move rápido, B fecha.';
/** Vizinho na direcao pedida: o mais perto, com peso para quem esta fora da linha. */
function nextPad(l, dx, dy) {
  let best = null, bd = 1e9;
  for (const e of l) {
    if (e === PAD.here) continue;
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - PAD.spot[0], y = r.top + r.height / 2 - PAD.spot[1], f = x * dx + y * dy, o = Math.abs(x * dy) + Math.abs(y * dx);
    if (f > 4 && f + o * 2.4 < bd) { bd = f + o * 2.4; best = e; }
  }
  return best;
}
function menuPad(id, hit, b, lx, ly, rx, ry, dt) {
  if (hit(1)) {
    aimPad(null);
    if (id === 'roupa') dress.show(false); else if (id === 'config') settings(false); else if (id === 'menu') page('inicio'); else if (screen) close(); else if (id === 'pausado') pause(false);
    return;
  }
  if (id === 'roupa') { if (rx) dress.turnBy(rx * 200 * dt); if (hit(4)) dress.near(1 / 1.3); if (hit(5)) dress.near(1.3); }
  if (screen && (id === 'bolsa' && hit(3) || id === 'diario' && hit(14) || id === 'mapa' && hit(8)) || id === 'pausado' && hit(9)) { aimPad(null); if (screen) close(); else pause(false); return; }
  if (id === 'mapa' && $('marco').classList.contains('oculto')) {
    if (hit(4)) zoomMap(1); if (hit(5)) zoomMap(-1); if (hit(3)) $('mapaEu').onclick();
    if (rx || ry) { view.x += rx * 420 * dt * STEPS[view.k]; view.z += ry * 420 * dt * STEPS[view.k]; drawChart(performance.now()); }
  }
  const root = id === 'mapa' && !$('marco').classList.contains('oculto') ? $('marco') : $(id), l = [...root.querySelectorAll('button,input,select')].filter(e => !e.disabled && e.offsetParent);
  if (!l.length) return;
  // a tela pode ter sido refeita: continua no botao que ficou no mesmo lugar
  if (!PAD.here || !l.includes(PAD.here)) aimPad(PAD.spot && l.map(e => { const r = e.getBoundingClientRect(); return [Math.hypot(r.left + r.width / 2 - PAD.spot[0], r.top + r.height / 2 - PAD.spot[1]), e]; }).sort((a, b) => a[0] - b[0]).find(a => a[0] < 60)?.[1] || id === 'bolsa' && root.querySelector('.vaga.sel[data-a="0"]') || root.querySelector('.forte:not(:disabled)') || l[0]);
  const now = performance.now(), dx = (b[15] || lx > .5) - (b[14] || lx < -.5), dy = (b[13] || ly > .5) - (b[12] || ly < -.5), dir = dx || dy ? dx + ',' + dy : '';
  let e = PAD.here;
  if (dir && (dir !== PAD.dir || now > PAD.at)) {
    PAD.at = now + (dir === PAD.dir ? 110 : 360);
    if (dx && (e.type === 'range' || e.tagName === 'SELECT')) {
      if (e.type === 'range') e.value = +e.value + dx * Math.max(+e.step || 1, Math.round((e.max - e.min) / 24)); else e.selectedIndex = clamp(e.selectedIndex + dx, 0, e.options.length - 1);
      for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true }));
    } else aimPad(nextPad(l, dx, dx ? 0 : dy) || e);
    e = PAD.here;
  }
  PAD.dir = dir;
  if (hit(0)) { if (e.dataset.a !== undefined && e.classList.contains('vaga')) slotClick(e.dataset, 0, quick); else if (e.matches('input[type=text]')) e.focus(); else e.click(); }
  if (hit(2) && e.dataset.a !== undefined && e.classList.contains('vaga')) slotClick(e.dataset, 1, false);
  if (hit(5) && e.dataset.a !== undefined && e.classList.contains('vaga')) slotClick(e.dataset, 0, true);
  if (ry && id !== 'mapa') { const s = e.closest('#lado,#diarioLista,#feitosLista,#roupaPartes,.painel'); if (s) s.scrollTop += ry * 900 * dt; }
}
addEventListener('pointerdown', () => { PAD.on = false; aimPad(null); }, true);

// ---------- passo de 20 por segundo
let acc = 0;
function tick() {
  crouchLook();
  const k = c => keys.has(c) ? 1 : 0, act = ready();
  if (look.id !== null && look.far < 12 && performance.now() - look.t > 280 && !hold.hit) press(0);
  if (drag && drag.b !== 1 && drag.far < 6 && performance.now() - drag.t > 280 && !(drag.b ? hold.put : hold.hit)) press(drag.b);
  const side = k('KeyD') - k('KeyA') + k('ArrowRight') - k('ArrowLeft') + STICK.side + PAD.side, ahead = k('KeyW') - k('KeyS') + k('ArrowUp') - k('ArrowDown') + STICK.ahead + PAD.ahead;
  const bits = k('Space') | (k('KeyC') | k('ControlLeft') | PAD.low) << 1 | (k('ShiftLeft') || k('ShiftRight') || STICK.run || PAD.run ? 4 : 0) | (hold.hit || hold.hitNow ? 8 : 0) | (hold.hitNow ? 16 : 0) | (hold.put || hold.putNow ? 32 : 0) | (hold.putNow ? 64 : 0) | (hold.copy ? 128 : 0);
  V.look(yaw, pitch);
  V.tick(act, clamp(side, -1, 1), clamp(ahead, -1, 1), bits);
  hold.hitNow = hold.putNow = hold.copy = false;
  clock += .05;
}

// ---------- tela de jogo
const compass = $('bussola').querySelector('canvas').getContext('2d');
let nameT, lastHeld = '', shownBar = '';
function drawBar() {
  const k = JSON.stringify([B.vagas.slice(0, 9), B.sel, B.vagas[40]]);
  if (k === shownBar) return;
  shownBar = k;
  const h = $('barra');
  h.innerHTML = '';
  for (const i of [40, 0, 1, 2, 3, 4, 5, 6, 7, 8]) {
    if (i === 40 && !B.vagas[40]) continue;
    const b = paint(el('button', 'vaga' + (i === B.sel ? ' sel' : '') + (i === 40 ? ' esquerda' : '')), B.vagas[i]);
    if (!B.vagas[i]) b.setAttribute('aria-label', 'vaga ' + (i + 1));
    if (i < 9) b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); choose(i); };
    h.append(b);
  }
  const s = B.vagas[B.sel], t = B.sel + '|' + (s ? s[0] : '');
  if (t === lastHeld) return;
  lastHeld = t;
  $('nome').textContent = s ? items[s[0]].n + (s[4] ? ' +' + s[4] : '') : '';
  $('nome').style.opacity = 1;
  clearTimeout(nameT);
  nameT = setTimeout(() => $('nome').style.opacity = 0, 1800);
}
/** Le do nucleo o que mudou desde o ultimo quadro. */
function sync(now) {
  if (fresh) {
    const t = V.bag();
    if (t !== bagText) { bagText = t; B = JSON.parse(t); drawBar(); gained(); if (I) { learned(); refresh(); } }
  }
  if (fresh && screen || now > stateAt) {
    stateAt = now + 120;
    const t = V.status(), was = I;
    if (t !== stateText) {
      stateText = t; I = JSON.parse(t);
      const j = i => i && JSON.stringify([i.nivel, i.pontos, i.xp, i.missao, i.feito, i.conq, i.enc, i.encN, i.defesa, Math.ceil(i.hp), i.modo]);
      if (!was || was.morto !== I.morto) { if (I.morto && screen) close(true); if (I.morto) { free(); if (talking) hush(false); } $('causa').textContent = I.causa; }
      if (screen && j(was) !== j(I)) { if (screen.k === 'diario') journal(); else refresh(); }
      if (was && I.hp < was.hp - .4 && !I.morto) buzz(I.hp < was.hp - 5 ? 220 : 90, clamp((was.hp - I.hp) / 8, .25, 1));
      vitals();
    }
    for (const a of JSON.parse(V.toasts())) toast(a);
  }
  const o = V.screen();
  if (o) { const d = JSON.parse(o); show(d.k, d); }
  fresh = false;
  if (I && I.fim && open) { const f = I.fim; leave().then(() => { $('falha').textContent = f; $('falha').classList.remove('oculto'); }); }
}
/** Mostra o que entrou na mochila enquanto se joga. */
let owned = null;
const news = new Map();
function gained() {
  const n = new Map();
  for (const s of [...B.vagas, B.cursor]) if (s) n.set(s[0], (n.get(s[0]) || 0) + s[1]);
  if (owned && !screen && !creative() && clock > 1) for (const [i, k] of n) {
    const more = k - (owned.get(i) || 0);
    if (more <= 0) continue;
    let d = news.get(i);
    if (!d) { d = el('div'); d.n = 0; d.append(paint(el('span', 'vaga'), [i, 1, 0, 0, 0]), el('span')); news.set(i, d); $('colhe').append(d); while ($('colhe').childElementCount > 5) $('colhe').firstChild.remove(); }
    d.n += more; d.lastChild.textContent = '+' + d.n + ' ' + items[i].n;
    clearTimeout(d.t);
    d.t = setTimeout(() => { news.delete(i); vanish(d); }, 2600);
  }
  trimTalk();
  owned = n;
}
let known = -1;
/** Avisa quando um material novo abre receitas. */
function learned() {
  if (creative()) return;
  const k = B.vistos.join();
  if (learned.k === k) return;
  learned.k = k;
  const n = C.receitas.filter(knows).length;
  if (known >= 0 && n > known) note(n - known > 1 ? `${n - known} receitas novas` : 'Receita nova', 'Veja na mochila, em Criar itens.');
  known = n;
}
const gauge = k => { const u = el('u'), i = el('i'); i.style.width = clamp(k, 0, 1) * 100 + '%'; u.append(i); return u; };
const vanish = d => { d.classList.add('some'); setTimeout(() => d.remove(), 300); };
// avisos alem do que cabe esperam a vez, em vez de empurrar para fora quem ainda nao foi lido
const line = [], tight = matchMedia('(max-height:480px),(max-width:760px)');
function post(d, ms) { line.push([d, ms]); serve(); if (line.length > 8) line.shift(); }
function serve() {
  while (line.length && $('recados').childElementCount < (tight.matches ? 2 : 4)) {
    const [d, ms] = line.shift();
    $('recados').append(d);
    if (d.matches('.feito')) cheerAt = performance.now() + ms;
    setTimeout(() => { vanish(d); setTimeout(serve, 320); }, line.length ? ms / 2 : ms);
  }
}
let cheerAt = 0;
/** Aviso de conquista na cor da raridade; clicar nele, ou a tecla do diario enquanto ele aparece, abre a tela. */
function cheer(a) {
  const q = C.conquistas[a.a], d = el('button', 'recado feito'), t = el('div'), s = el('small'), b = el('strong'), x = el('span');
  d.style.setProperty('--r', q.cor);
  s.textContent = 'Conquista ' + q.r.toLowerCase(); b.textContent = q.n; x.textContent = q.d;
  t.append(s, b, x); d.append(paint(el('span', 'vaga'), [Math.max(0, q.i), 1, 0, 0, 0]), t);
  if (!touch && !PAD.on) { const k = el('kbd'); k.textContent = keyName(keyOf('KeyK')); k.title = 'Abre as conquistas'; d.append(k); }
  d.onclick = () => { if (screen) close(true); openFeats(); };
  post(d, 7000);
}
function openFeats() { document.querySelectorAll('.recado.feito').forEach(vanish); for (let i = line.length; i--;) if (line[i][0].matches('.feito')) line.splice(i, 1); setTimeout(serve, 320); if (paused) pause(false); tab = 2; cheerAt = 0; show('diario'); }
/** Fagulhas que saltam do resultado ao fabricar. */
function sparks(at) {
  if (cfg.calmo || !at) return;
  const r = at.getBoundingClientRect(), o = el('div', 'fagulhas');
  if (!r.width) return;
  o.style.left = r.left + r.width / 2 + 'px'; o.style.top = r.top + r.height / 2 + 'px';
  for (let i = 0; i < 12; i++) { const p = el('i'), a = i * Math.PI / 6 + Math.random() * .4, d = 26 + Math.random() * 24; p.style.setProperty('--x', Math.cos(a) * d + 'px'); p.style.setProperty('--y', Math.sin(a) * d - 8 + 'px'); p.style.animationDelay = Math.random() * 60 + 'ms'; o.append(p); }
  document.body.append(o);
  setTimeout(() => o.remove(), 750);
}
function toast(a) {
  if (a.k === 1) return note(a.t, a.x);
  if (a.a >= 0) return cheer(a);
  const d = el('div', 'recado'), t = el('div'), b = el('strong');
  if (a.i >= 0 && items[a.i]) d.append(paint(el('span', 'vaga'), [a.i, 1, 0, 0, 0]));
  b.textContent = a.t; t.append(b, a.x); d.append(t);
  post(d, 6000);
}
const meter = (id, v, low) => { const m = $(id); m.firstElementChild.style.width = clamp(v, 0, 1) * 100 + '%'; m.classList.toggle('baixo', !!low); };
function vitals() {
  const alive = I.modo === 0 || I.modo === 2;
  $('medidores').classList.toggle('oculto', !alive);
  $('voa').classList.toggle('oculto', !creative());
  if (alive) {
    meter('vida', I.hp / I.hpMax, I.hp < 6); $('vida').lastElementChild.textContent = Math.ceil(I.hp);
    meter('fome', I.fome / 20, I.fome < 5); meter('sede', I.sede / 20, I.sede < 5); meter('folego', I.folego);
    meter('xp', I.xp / I.xpProx); $('xp').lastElementChild.textContent = I.nivel || '';
    $('estado').textContent = [I.defesa ? 'Defesa ' + I.defesa : '', Math.abs(I.temp - 50) > 18 ? I.temp > 50 ? 'Calor' : 'Frio' : '', I.ar < .99 ? 'Ar ' + Math.ceil(I.ar * 100) + '%' : ''].filter(Boolean).join(' · ');
  }
  const a = I.alvo, t = $('alvo');
  t.classList.toggle('oculto', !a);
  if (a) { const n = t.firstElementChild; n.textContent = a.n; if (a.usa) { const k = el('kbd'); k.textContent = touch ? 'Usar' : PAD.on ? 'LT' : 'Botão direito'; n.append(' ', k, ' ' + a.usa); } t.lastElementChild.style.width = a.hp >= 0 ? clamp(a.hp, 0, 1) * 90 + 'px' : 0; }
  $('chefes').textContent = '';
  for (const c of I.chefes) { const d = el('div', c.bravo ? 'bravo' : ''), i = el('i'); d.append(c.n, i); i.style.width = clamp(c.hp, 0, 1) * 100 + '%'; $('chefes').append(d); }
  const q = alive && C.missoes[I.missao];
  $('missao').classList.toggle('oculto', !q);
  if (q) { $('missao').textContent = ''; const b = el('strong'); b.textContent = q.t + (q.n > 1 ? '  ' + Math.min(I.feito, q.n) + '/' + q.n : ''); $('missao').append(b, q.x); if (q.n > 1) $('missao').append(gauge(I.feito / q.n)); }
  const e = alive && C.encomendas[I.enc];
  $('encomenda').classList.toggle('oculto', !e);
  if (e) { const b = el('strong'); b.textContent = `${e.t}  ${I.encN}/${e.n}`; $('encomenda').replaceChildren(b, I.encN < e.n ? 'Encomenda: ' + e.de : 'Pronta: volte a falar com ' + e.de, gauge(I.encN / e.n)); }
  drawEffects();
  placeBosses();
  $('conversa').textContent = '';
  for (const l of I.conversa.filter(l => l.s < 9).slice(0, 6).reverse()) { const d = el('div'); d.textContent = l.t; d.style.color = '#' + (l.c & 0xffffff).toString(16).padStart(6, '0'); $('conversa').append(d); }
  trimTalk();
}
/** A linha mais antiga da conversa sai se for alcancar a missao; a ultima fica sempre. */
function trimTalk() {
  const c = $('conversa'), m = $('tarefas').getBoundingClientRect();
  if (c.childElementCount < 2 || !m.height || c.getBoundingClientRect().bottom <= m.bottom) return;
  // tirar uma pode revelar outra que o celular escondia: olha de novo a cada volta
  while (c.childElementCount > 1 && [...c.children].find(d => d.checkVisibility())?.getBoundingClientRect().top < m.bottom + 3) c.firstChild.remove();
}
/** A barra do chefe fica no vao livre entre missao, bussola, mapa e botoes; se nao couber em cima, desce. */
function placeBosses() {
  const c = $('chefes');
  if (!c.children.length) return;
  const all = [...document.querySelectorAll('#bussola,#missao,#encomenda,#mini,#efeitos>*,#toque button')].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
  const w = innerWidth, h = c.offsetHeight, most = Math.min(420, w * .7), want = Math.min(most, Math.max(170, w * .3));
  let best = null;
  for (let y = 40; y + h < innerHeight * .46; y += 4) {
    const near = all.filter(r => r.top < y + h + 4 && r.bottom > y - 4), edges = [0, ...near.map(r => r.right)];
    for (const l of edges) {
      // ate onde vai o vao que comeca aqui
      if (near.some(r => r.left <= l && r.right > l)) continue;
      const end = Math.min(w, ...near.filter(r => r.left > l).map(r => r.left)), wide = Math.min(most, end - l - 16);
      if (!best || wide > best.wide) best = { wide, y, x: clamp((w - wide) / 2, l + 8, end - 8 - wide) };
    }
    if (best && best.wide >= want) break;
  }
  if (!best || best.wide < 90) return;
  c.style.transform = 'none'; c.style.left = best.x + 'px'; c.style.top = best.y + 'px'; c.style.width = best.wide + 'px';
}
/** Queda e sono: escuro, faixas, dica e a hora de mostrar a tela de morte. */
let cine = [0, 1, 0, 0, 0];
function scenes() {
  cine = V.cine(clamp(acc / .05, 0, 1));
  const [k, over, dark, bars, holds] = cine;
  $('escuro').style.opacity = dark.toFixed(3);
  $('faixas').style.setProperty('--f', bars.toFixed(3));
  document.body.classList.toggle('cena', !!holds);
  const show = !!(I && I.morto && over);
  if ($('morte').classList.contains('oculto') === show) { $('morte').classList.toggle('oculto', !show); if (show && !touch && !PAD.on) $('renasce').focus({ preventScroll: true }); }
  const tip = k === 1 && !over ? (touch ? 'Toque' : 'Clique') + ' para seguir' : k === 2 ? (touch ? 'Toque' : 'Clique') + ' para levantar' : '';
  $('cenaDica').classList.toggle('oculto', !tip);
  if ($('cenaDica').textContent !== tip) $('cenaDica').textContent = tip;
}
/** Clique, toque, tecla ou botao durante a cena. */
function sceneSkip() { if (cine[0] === 1 && !cine[1]) V.cineSkip(); else if (cine[0] === 2) { V.closeScreen(); send(); } }
addEventListener('pointerdown', () => { if (playing && cine[4]) sceneSkip(); });
addEventListener('keydown', e => { if (playing && cine[4] && !e.repeat && !paused && ['Escape', 'Space', 'Enter'].includes(e.code)) { e.stopImmediatePropagation(); e.preventDefault(); sceneSkip(); } }, true);
const now2 = f => { const t = performance.now(); if (t < (f.at || 0)) return false; f.at = t + 400; return true; };
function drawHud(c) {
  const w = 760, a = ((yaw % 360) + 360) % 360;
  compass.clearRect(0, 0, w, 48);
  compass.textAlign = 'center'; compass.textBaseline = 'middle';
  for (let d = 0; d < 360; d += 15) {
    let o = ((d - a + 540) % 360) - 180;
    if (Math.abs(o) > 85) continue;
    const x = w / 2 + o * 4.3, n = { 0: 'S', 45: 'SO', 90: 'O', 135: 'NO', 180: 'N', 225: 'NE', 270: 'L', 315: 'SE' }[d];
    compass.globalAlpha = 1 - Math.abs(o) / 90;
    compass.fillStyle = n === 'N' ? '#ffc93a' : '#f3ead0';
    if (n) { compass.font = (n.length > 1 ? '600 20px' : '700 28px') + ' "Chakra Petch",system-ui,sans-serif'; compass.fillText(n, x, 25); }
    else compass.fillRect(x - 1, 18, 2, 12);
  }
  compass.globalAlpha = 1;
  for (const m of marks) if (m.on && m.dim === I.dim) { const o = clamp(((Math.atan2(P[0] - m.x - .5, m.z + .5 - P[2]) * 180 / Math.PI - a + 900) % 360) - 180, -86, 86); gem(compass, w / 2 + o * 4.3, 41, 6, HUES[m.c]); }
  compass.fillStyle = '#ffc93a'; compass.fillRect(w / 2 - 1.5, 40, 3, 8);
  const text = V.place();
  if (text !== drawHud.last) { drawHud.last = text; $('onde').innerHTML = ''; const e = el('span'); e.textContent = text; $('onde').append(e); }
  const e = V.effort();
  $('quebra').classList.toggle('oculto', e >= 1 || creative());
  $('quebra').firstChild.style.width = clamp(e, 0, 1) * 100 + '%';
  if (cfg.fps && now2(drawHud)) $('quadros').textContent = Math.round(fps) + ' quadros/s';
  if (debug) $('depura').textContent = `${Math.round(fps)} quadros/s  nitidez ${Math.round(crisp.k * 100)}%\nseções ${drawn}/${total}  colunas ${sections.size}\nseres ${P[10]}  faces de seres ${batches[0].q}\nluz do céu ${V.lightHere() >> 12 & 15}\nsemente ${W.seed}\n${apart ? 'servidor em paralelo' : 'servidor na própria página'}`;
}
let drawn = 0, total = 0;
const boxVao = gl.createVertexArray();
{
  const e = -.003, f = 1.003, c = [[e, e, e], [f, e, e], [f, e, f], [e, e, f], [e, f, e], [f, f, e], [f, f, f], [e, f, f]], l = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
  gl.bindVertexArray(boxVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l.flatMap(i => c[i])), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
}
// ultimo mapa de sombras: serve a dois quadros, deslocado pelo quanto a camera andou
let cast = null;
// o ruido dos shaders so emenda a cada 102400 blocos, e os senos a cada LAP segundos: ver Renderer.mod
const mod = v => v - Math.round(v / 102400) * 102400, LAP = 200 * Math.PI * 57;

/** Boneco fora da cena, no fundo transparente de um retrato: mesma cor final do mundo, sem parar o processador. */
const { portrait } = card, figure = portrait(), bigDoll = portrait();
function drawDoll(to, canvas, w, h, a) {
  const g = batches[4], asp = w / h, vp = M.mul(M.persp(.72, asp, .06, 20), new Float32Array([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1])), l = norm([-.4, .7, -.8]);
  g.q = a.length / 36;
  growQuads(Math.max(1, g.q));
  gl.bindBuffer(gl.ARRAY_BUFFER, g.b);
  gl.bufferData(gl.ARRAY_BUFFER, a, gl.STREAM_DRAW);
  to.begin(w, h);
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.clearColor(0, 0, 0, 1);
  S.doll.use().set('viewProj', vp).set('invViewProj', M.inv(vp)).set('time', 0).set('wind', 0).set('camMod', 0, 0, 0).set('sunDir', l).set('lightDir', l).set('sunCol', 1.5, 1.35, 1.1).set('ambCol', .62, .7, .78).set('skyTop', .3, .5, .8).set('skyHor', .6, .7, .8).set('glowCol', 0, 0, 0)
    .set('braseiro', 0).set('fogCol', 0, 0, 0).set('fog', 500, 0, 1, 0).set('tex', 0).set('mat', 4).set('wet', 0).set('minLight', .02).set('flash', 0).set('nl', 0);
  if (g.q) drawGeo(g, 0, g.q);
  to.end(canvas);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
/** Personagem 3D da mochila. */
function drawFigure(now) {
  if ($('figura').offsetParent && !figure.busy) drawDoll(figure, $('figura'), 220, 300, V.figure(Math.sin(now / 2600) * 38));
}
const dress = vestiario({ $, el, V, C, cfg, store, play, paint, simple, look: drawDoll, small: portrait(), state: () => ({ playing: playing && open, keys: !touch && !PAD.on }) });
$('abrePersonagem').onclick = () => dress.show(true);
$('abreRoupa').onclick = () => { if (B.cursor) { V.closeScreen(); send(); } dress.show(true); };
const menuBoard = dress.board(), bookBoard = dress.board();
$('feitosLista').append(menuBoard.root);

/** Nomes que flutuam: item perto da mira e outros jogadores. */
const tagPool = [];
function drawTags(vp) {
  const l = shown && !screen && !paused ? V.tags().split('\n') : [''];
  l.pop();
  while (tagPool.length < l.length) { const d = el('div'), a = el('b'), b = el('small'); d.append(a, b); $('nomes').append(d); tagPool.push(d); }
  tagPool.forEach((d, i) => {
    const [x, y, z, n, t] = l[i] ? l[i].split('|') : [], w = l[i] ? vp[3] * x + vp[7] * y + vp[11] * z + vp[15] : 0;
    d.classList.toggle('oculto', w <= .05);
    if (w <= .05) return;
    if (d.firstChild.textContent !== n) d.firstChild.textContent = n;
    if (d.lastChild.textContent !== t) d.lastChild.textContent = t;
    d.style.transform = `translate(-50%,-100%) translate(${((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * .5 + .5) * innerWidth}px,${(.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * .5) * innerHeight}px)`;
  });
}

// o que a rocha esconde da camera e da luz; so se refaz quando muda a secao da camera, o lado da luz ou uma malha
const sight = visao(), eyeAt = {}, sunAt = {};
let sift = true;
const hollowOf = (x, z) => sections.get(key(x, z))?.v;
function sightOf(cx, cs, cz, ex, ey, ez) {
  // espectador dentro da rocha enxerga atraves dela
  const deep = blocks[V.blockId(V.get(Math.floor(ex), Math.floor(ey), Math.floor(ez)))]?.shape === 'CUBE';
  if (eyeAt.x === cx && eyeAt.s === cs && eyeAt.z === cz && eyeAt.rev === meshRev && eyeAt.on === sift && eyeAt.deep === deep) return;
  Object.assign(eyeAt, { x: cx, s: cs, z: cz, rev: meshRev, on: sift, deep });
  const all = !sift || deep || cs < 0 || cs > 15;
  for (const c of sections.values()) for (const q of c.values()) q.seen = all;
  if (!all) sight.eye(cx, cs, cz, cfg.r + 4, hollowOf, (x, s, z) => { const q = sections.get(key(x, z))?.get(s); if (q) q.seen = true; });
}
function sunOf(cx, cz, n) {
  const on = sift && !eyeAt.deep, k = (n[0] < 0) + 2 * (n[1] < 0) + 4 * (n[2] < 0);
  if (sunAt.x === cx && sunAt.z === cz && sunAt.k === k && sunAt.rev === meshRev && sunAt.on === on) return;
  Object.assign(sunAt, { x: cx, z: cz, k, rev: meshRev, on });
  for (const c of sections.values()) for (const q of c.values()) q.lit = !on;
  if (on) sight.light(cx, cz, cfg.r + 4, n[0], n[1], n[2], hollowOf, (x, s, z) => { const q = sections.get(key(x, z))?.get(s); if (q) q.lit = true; });
}
const edge = {}, vis = [], all = [], wv = [], planes = new Float32Array(16), byNear = (m, n) => m.d - n.d;
function render(c, dt) {
  const ex = c[0], ey = c[1], ez = c[2], r = [c[3], c[4], c[5]], u = [c[6], c[7], c[8]], f = [c[9], c[10], c[11]], fov = c[12] * Math.PI / 180, sub = c[13], wet = c[14], skyExp = c[17], buried = c[18], blockExp = c[19], time = c[26] % LAP, bras = c[27] === 1;
  const sk = V.sky(), v3 = i => sk.subarray(i, i + 3), lamps = V.near(Q.lights), nl = lamps.length / 8;
  const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1]);
  for (let i = 0; i < 4; i++) fill(i);
  // a neblina acompanha o que ja foi montado; so se conta de novo quando muda o chunk, o alcance ou o que esta montado
  const pcx = Math.floor(ex) >> 4, pcz = Math.floor(ez) >> 4;
  if (edge.x !== pcx || edge.z !== pcz || edge.r !== cfg.r || edge.rev !== landRev) {
    let n = cfg.r * 16;
    for (let x = -cfg.r; x <= cfg.r; x++) for (let z = -cfg.r; z <= cfg.r; z++) { const d = Math.hypot(x, z); if (d < cfg.r && (d - 1) * 16 < n && !sections.has(key(pcx + x, pcz + z))) n = (d - 1) * 16; }
    Object.assign(edge, { x: pcx, z: pcz, r: cfg.r, rev: landRev, near: Math.max(28, n) });
  }
  const near = edge.near;
  loadedR += (near - loadedR) * Math.min(1, dt * (near < loadedR ? 6 : 1.5));
  const reach = Math.min(cfg.r * 16, loadedR), asp = T.scene.w / T.scene.h;
  const vp = M.mul(M.persp(fov, asp, .06, reach + 260), view), inv = M.inv(vp);
  for (let i = 0; i < 16; i++) planes[i] = vp[(i & 3) * 4 + 3] + (i & 4 ? -1 : 1) * vp[(i & 3) * 4 + (i >> 3)];
  sightOf(pcx, Math.floor(ey) >> 4, pcz, ex, ey, ez);
  vis.length = all.length = wv.length = 0;
  total = 0;
  for (const c of sections.values()) for (const q of c.values()) {
    total++;
    const x = q.x * 16 - ex, y = q.s * 16 - ey, z = q.z * 16 - ez, d = Math.hypot(x + 8, z + 8);
    if (d > reach + 14) continue;
    q.ox = x; q.oy = y; q.oz = z; q.d = Math.hypot(x + 8, y + 8, z + 8);
    all.push(q);
    if (!q.seen) continue;
    let i = 0;
    while (i < 16) { const a = planes[i], b = planes[i + 1], e = planes[i + 2]; if (a * (a > 0 ? x + 17 : x - 1) + b * (b > 0 ? y + 17 : y - 1) + e * (e > 0 ? z + 17 : z - 1) + planes[i + 3] <= 0) break; i += 4; }
    if (i === 16) vis.push(q);
  }
  vis.sort(byNear);
  drawn = vis.length;

  const radius = Math.min(Q.shadow > 1024 ? 100 : 64, reach);
  let sm = null;
  gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
  const reuse = Q.shadow && cast && !cast.used && cast.radius === radius && Math.hypot(ex - cast.x, ey - cast.y, ez - cast.z) < 2;
  if (reuse) {
    cast.used = true;
    const o = cast.sm, d = [ex - cast.x, ey - cast.y, ez - cast.z];
    sm = new Float32Array(o);
    for (let i = 0; i < 3; i++) sm[12 + i] += o[i] * d[0] + o[4 + i] * d[1] + o[8 + i] * d[2];
    bindTex(1, T.shadow.depth);
  } else if (Q.shadow) {
    const l = v3(3), n = norm([-l[0], -l[1], -l[2]]), sx = norm(cross(n, [0, 0, 1])), sy = cross(sx, n);
    sm = new Float32Array([sx[0] / radius, sy[0] / radius, n[0] / 230, 0, sx[1] / radius, sy[1] / radius, n[1] / 230, 0, sx[2] / radius, sy[2] / radius, n[2] / 230, 0, 0, 0, 0, 1]);
    bindTex(1, null);
    T.shadow.bind();
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    if (skyExp > .02) {
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.6, 2);
      sunOf(pcx, pcz, n);
      const near = all.filter(q => q.g && q.lit && Math.hypot(sm[0] * (q.ox + 8) + sm[4] * (q.oy + 8) + sm[8] * (q.oz + 8), sm[1] * (q.ox + 8) + sm[5] * (q.oy + 8) + sm[9] * (q.oz + 8)) < 1.25);
      S.shSolid.use().set('shadowMat', sm).set('tex', 0);
      lot.begin(S.shSolid, false, tally);
      for (const q of near) lot.add(q.g, 0, q.k, q.ox, q.oy, q.oz);
      lot.end();
      S.shCut.use().set('shadowMat', sm).set('tex', 0);
      lot.begin(S.shCut, false, tally);
      for (const q of near) lot.add(q.g, q.k, q.g.q - q.k, q.ox, q.oy, q.oz);
      lot.end();
      S.shSer.use().set('shadowMat', sm).set('tex', 0);
      for (const i of [0, 3]) if (batches[i].q) drawGeo(batches[i], 0, batches[i].q);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    bindTex(1, T.shadow.depth);
    cast = { sm, radius, x: ex, y: ey, z: ez, used: false };
  }
  const fogE = skyExp - buried * .0417, fogK = sub ? [reach, sub === 2 ? 1.6 : .07, fogE, 1] : [reach, sk[36], fogE, 0], wk = .12 + skyExp * sk[35] * .9;
  const fogC = sub === 2 ? [1.6, .4, .04] : sub ? [16, 8, 0].map(b => ((c[25] >> b & 255) / 255) ** 2.2 * wk) : v3(21);
  const frame = q => {
    q.use().set('viewProj', vp).set('invViewProj', inv).set('time', time).set('wind', c[16]).set('camMod', mod(ex), ey, mod(ez)).set('sunDir', v3(0)).set('lightDir', v3(3)).set('sunCol', v3(6)).set('ambCol', v3(9)).set('skyTop', v3(12)).set('skyHor', v3(15)).set('glowCol', v3(18));
    q.set('braseiro', bras ? 1 : 0).set('fogCol', fogC).set('fog', fogK).set('tex', 0).set('mat', 4).set('wet', wet).set('minLight', c[24]).set('flash', c[15]).set('nl', nl);
    if (nl) q.set('lp', lamps.subarray(0, nl * 4)).set('lc', lamps.subarray(nl * 4));
    if (sm) q.set('shadowMap', 1).set('shadowMat', sm).set('shadowInfo', radius * 2 * .15 / Q.shadow, 1 / Q.shadow);
    return q;
  };
  T.scene.bind();
  gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.CULL_FACE);
  frame(S.solid).set('swayOn', 1).set('lavaLayer', lava).set('veins', veins);
  // fruta: modelo fino so onde ela ocupa mais que poucos pixels
  if (lot.back) vis.reverse();
  lot.begin(S.solid, false, tally);
  for (const q of vis) if (q.g && q.k) { const fine = q.d < 24 && q.n, from = fine ? q.far : 0; lot.add(q.g, from, q.k - from, q.ox, q.oy, q.oz); if (fine) lot.add(q.n, 0, q.n.q, q.ox, q.oy, q.oz); }
  lot.end();
  gl.disable(gl.CULL_FACE);
  frame(S.cut).set('swayOn', 1).set('lavaLayer', -1);
  lot.begin(S.cut, false, tally);
  for (const q of vis) if (q.g) lot.add(q.g, q.k, q.g.q - q.k, q.ox, q.oy, q.oz);
  lot.end();
  if (batches[0].q) { frame(S.ser); drawGeo(batches[0], 0, batches[0].q); }
  gl.depthMask(false);
  gl.depthFunc(gl.LEQUAL);
  frame(S.sky).set('moonDir', -sk[0], -sk[1], -sk[2]).set('moonCol', v3(24)).set('cloudLit', v3(27)).set('cloudDark', v3(30)).set('stars', sk[33]).set('cover', clamp(.42 + wet * .5, 0, 1)).set('moonPhase', sk[37]).set('discs', .99965, sk[38], sk[34], 0);
  full();
  for (const q of vis) if (q.w) wv.push(q);
  if (wv.length) {
    if (T.copy) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.scene.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.copy.fb);
      gl.blitFramebuffer(0, 0, T.scene.w, T.scene.h, 0, 0, T.scene.w, T.scene.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      T.scene.bind();
      bindTex(2, T.copy.color);
      bindTex(3, T.copy.depth);
    }
    gl.depthMask(true);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    frame(S.water).set('rip', V.ripples()).set('swayOn', 1).set('sceneCol', 2).set('sceneDepth', 3).set('screen', T.scene.w, T.scene.h);
    lot.begin(S.water, true, tally);
    for (let i = wv.length; i--;) { const q = wv[i]; lot.add(q.w, 0, q.w.q, q.ox, q.oy, q.oz); }
    lot.end();
    gl.disable(gl.BLEND);
  }
  if (batches[1].q) {
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    frame(S.serBlend);
    drawGeo(batches[1], 0, batches[1].q);
    gl.disable(gl.BLEND);
  }
  const aim = V.aim();
  if (aim.length && shown) {
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    S.line.use().set('viewProj', vp).set('origin', aim[0] - ex, aim[1] - ey, aim[2] - ez).set('cor', 0, 0, 0, .55);
    gl.bindVertexArray(boxVao);
    gl.drawArrays(gl.LINES, 0, 24);
    gl.disable(gl.BLEND);
  }
  if (batches[2].q) {
    // a mao usa uma fatia propria da profundidade: nao entra nas paredes
    gl.depthRange(0, .01);
    gl.depthMask(true);
    frame(S.hand).set('model', M.mul(M.persp(c[28] * Math.PI / 180, asp, .02, 10), view));
    drawGeo(batches[2], 0, batches[2].q);
    gl.depthRange(0, 1);
  }
  // pos-processamento
  gl.disable(gl.DEPTH_TEST);
  if (T.mips.length) {
    S.down.use().set('src', 2);
    T.mips.forEach((m, i) => { const o = i ? T.mips[i - 1] : T.scene; m.bind(); bindTex(2, o.color); S.down.set('px', 1 / o.w, 1 / o.h).set('cut', i ? 0 : .95); full(); });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    S.up.use().set('src', 2).set('k', .85);
    for (let i = T.mips.length - 1; i > 0; i--) { const o = T.mips[i]; T.mips[i - 1].bind(); bindTex(2, o.color); S.up.set('px', 1 / o.w, 1 / o.h); full(); }
    gl.disable(gl.BLEND);
  }
  const lit = Math.max(skyExp * (bras ? .55 : .12 + .88 * sk[35]), blockExp * .55), want = 1.7 - .98 * clamp(lit, 0, 1);
  exposure += (want - exposure) * (1 - Math.exp(-dt * 1.6));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  bindTex(2, T.scene.color);
  if (T.mips.length) bindTex(3, T.mips[0].color);
  drawTags(vp);
  S.fin.use().set('scene', 2).set('bloom', 3).set('exposure', exposure).set('bloomK', .1).set('time', time).set('hurt', c[20]).set('under', sub === 1 ? 1 : 0).set('portal', c[22]).set('heat', c[21]).set('sepia', c[23]).set('aspect', asp);
  full();
}

const lava = V.layerOf('lava'), veins = ['minerio_lume', 'minerio_rubi', 'minerio_vortexita'].map(k => V.layerOf(k));
let last = performance.now(), ambAt = 0;
let figureAt = 0, lastCam = [];
const probe = diagnostico(gl, $('diagnostico'), () => ({
  'Resolução': `${T.scene.w} × ${T.scene.h} (nitidez ${Math.round(crisp.k * 100)}%)`, 'Chunks carregados': sections.size, 'Seções à vista': `${drawn} de ${total}`, 'Seres': P ? P[10] : 0,
  'Malhas na placa': `${card.made.on} em ${card.made.pages} página${card.made.pages > 1 ? 's' : ''} (${Math.round(card.made.quads * 96 / 1048576)} MB)`, 'Desenho em lote': card.many ? 'ligado' : 'o navegador não oferece', 'Servidor do mundo': apart ? 'em processo próprio' : 'na página'
}));
probe.set(!!cfg.diag);
function loop(now) {
  requestAnimationFrame(loop);
  if (lost) return;
  probe.begin(now);
  step(now);
  probe.end(now);
}
/** A placa so compila de verdade os shaders no primeiro desenho. Um quadro e feito e apagado enquanto o terreno ainda chega, para nao travar na entrada. */
let warm = false;
function warmUp() {
  warm = true;
  const was = [loadedR, exposure];
  resize();
  render(V.frame(0, .0001, T.scene.w, T.scene.h), .0001);
  [loadedR, exposure] = was; cast = null;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.clear(gl.COLOR_BUFFER_BIT);
}
function step(now) {
  const real = (now - last) / 1000, dt = Math.min(.1, Math.max(.0001, real));
  last = now;
  pads(dt);
  dress.keep();
  dress.frame(now, bigDoll);
  if (now > ambAt && ac && ac.state === 'running') { const on = playing && open; ambAt = now + 250; if (on || !playing) { ambience(V.beds(on)); score(V.mood(on), .25); } }
  if (!playing) return;
  fps += (1 / dt - fps) * .05;
  if (!paused) {
    acc += dt;
    let n = 0;
    while (acc >= .05) { acc -= .05; if (n++ < 5) tick(); }
  }
  send();
  P = V.me();
  sync(now);
  if (!playing) return;
  if (!open) {
    let n = 0;
    const cx = Math.floor(P[0]) >> 4, cz = Math.floor(P[2]) >> 4;
    for (let x = -1; x < 2; x++) for (let z = -1; z < 2; z++) if (sections.has(key(cx + x, cz + z))) n++;
    $('espera').querySelector('i').style.width = n / 9 * 100 + '%';
    if (n && P[8] && I && !warm) warmUp();
    if (n < 9 || !P[8] || !I) return;
    open = true;
    $('espera').classList.add('oculto');
    if (!touch && !locked) note('Pronto', 'Clique para olhar em volta');
  }
  crispTick(real);
  resize();
  V.look(yaw, pitch);
  const c = V.frame(clamp(acc / .05, 0, 1), dt, T.scene.w, T.scene.h);
  lastCam = c;
  ear = [c[0], c[1], c[2], c[3], c[4], c[5]];
  figure.poll();
  snapped();
  if (screen && screen.k !== 'mapa' && screen.k !== 'diario' && now > figureAt && !dress.isOpen()) { figureAt = now + 90; drawFigure(now); }
  render(c, dt);
  scenes();
  if (now > snapAt && !screen && !paused && cfg.cam < 2 && clock > 3) { snapAt = now + 9000; snap(); }
  drawHud(c);
  drawMini(now, dt);
}
try {
  texArray(0, i => V.pixels(i), halfTex);
  applyQuality();
  resize();
  for (const s of Object.values(S)) s.use();
} catch (e) { console.error(e); return fatal('Não foi possível preparar os gráficos: ' + e.message); }
gl.clearColor(0, 0, 0, 1);
if (!db) note('Sem gravação neste navegador', 'O mundo some ao fechar a página.');
applyCfg();
await listWorlds();
setTimeout(fillLayers, 200, 8);
{
  // vaga-lumes sobre a capa
  const a = $('ar'), g = a.getContext('2d'), l = [...Array(34)].map(() => [Math.random(), Math.random(), Math.random() * 6.3, .4 + Math.random()]);
  const draw = t => {
    if (cfg.calmo) { g.clearRect(0, 0, a.width, a.height); return; }
    const w = a.width = a.clientWidth, h = a.height = a.clientHeight;
    for (const [x, y, p, s] of l) { const q = t / 1000 * s, u = (x + Math.sin(q * .21 + p) * .05) * w, v = (y * .6 + .38 + Math.sin(q * .33 + p * 2) * .04) * h, k = Math.max(0, Math.sin(q * 1.3 + p)); g.globalAlpha = k * .8; g.fillStyle = '#ffe98a'; g.fillRect(u, v, 3, 3); g.globalAlpha = k * .22; g.fillRect(u - 3, v - 3, 9, 9); }
  };
  setInterval(() => { if (!playing && !document.hidden) draw(performance.now()); }, 50);
}
{
  const id = sessionStorageGet('vortex.volta'), w = id && worlds.find(w => w.id === id);
  try { sessionStorage.removeItem('vortex.volta'); } catch { }
  if (w) enter(w);
}
// para testes automaticos: leitura do estado e comandos que o jogador tambem pode digitar na conversa
window.VORTEX = { cheer,
  /** O mesmo quadro com e sem o descarte do que a rocha esconde; diz quantos pixels mudam. */
  same: () => {
    const was = [Q.shadow, loadedR, exposure], shot = on => {
      sift = on; cast = null; [, loadedR, exposure] = was;
      render(lastCam, 0);
      const n = [vis.length, all.filter(q => q.g && q.lit).length], a = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, a);
      return [n, a];
    }, [n1, a] = shot(false), [, z] = shot(false), [n2, b] = shot(true);
    let d = 0, most = 0, noise = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== z[i]) noise++;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { d++; most = Math.max(most, Math.abs(a[i] - b[i])); }
    return { ruido: noise, rocha: eyeAt.deep, sem: n1, com: n2, diferentes: d, maior: most, claros: a.filter(v => v > 40).length };
  },
  /** Fracao de pixels que muda entre dois quadros vizinhos: a um decimo de milimetro em x, ou de milissegundo no relogio. */
  seam: (x, t, clock) => {
    const was = [loadedR, exposure], shot = d => {
      const c = [...lastCam]; c[0] = clock ? x : x + d; c[26] = clock ? t + d : t; cast = null; [loadedR, exposure] = was;
      render(c, 0);
      const a = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, a);
      return a;
    };
    shot(-5e-5); const a = shot(-5e-5), b = shot(5e-5);
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
    return n / (a.length / 4);
  },
  /** O mesmo quadro com as secoes em lote e uma a uma, na ordem de antes e ao contrario. fora = o que nao bate com nenhuma das duas ordens. */
  lots: () => {
    const was = [loadedR, exposure], shot = (one, back) => {
      lot.single = one; lot.back = !!back; cast = null; [loadedR, exposure] = was;
      render(lastCam, 0);
      const a = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, a);
      return a;
    }, a = shot(true), z = shot(true), r = shot(true, true), b = shot(false);
    let d = 0, most = 0, noise = 0, bright = 0, out = 0;
    for (let i = 0; i < a.length; i++) { if (a[i] !== z[i]) noise++; if (a[i] > 40) bright++; if (a[i] !== b[i]) { d++; if (r[i] !== b[i]) out++; most = Math.max(most, Math.abs(a[i] - b[i])); } }
    return { ruido: noise, diferentes: d, fora: out, maior: most, claros: bright, secoes: vis.length };
  }, card,
  V, dress, figure: drawFigure, toast, info: () => ({ open, pos: playing ? [...V.me()] : null, sections: sections.size, total, drawn, fps, life: I && I.hp, order: I && I.enc >= 0 ? { n: C.encomendas[I.enc].n, item: items[C.encomendas[I.enc].i]?.k } : null, state: I, bag: B, bar: B.vagas.slice(0, 9).map(s => s && { k: items[s[0]].k, n: s[1] }), aim: playing && V.aim().length ? [...V.aim()] : null, beings: playing ? V.beings().map(l => { const p = l.split('|'); return { id: +p[0], k: p[1], x: +p[2], y: +p[3], z: +p[4], hp: +p[5], d: +p[6], dead: +p[7] }; }) : [], quads: batches.map(b => b.q), screen: screen && screen.k, mode: W && W.mode, err: gl.getError(), apart, db: !!db }),
  frame: () => [...lastCam], cine: () => [...cine], turn, save: saveAll, gl, crisp, crispStep, size: () => [T.scene.w, T.scene.h, canvas.width, canvas.height],
  sound: () => ({ state: ac && ac.state, mood: music.mood, busy: music.busy, on: !!music.src, music: music.gain && music.gain.gain.value, beds: Object.fromEntries(Object.entries(loops).map(([k, g]) => [k, +g.gain.value.toFixed(3)])), want: V.beds(playing && open) }), music,
  map: () => ({ mini: [...miniPos], zoom: cfg.mapa, marks: (readMarks(), marks), view }),
  items: C.itens, recipes: C.receitas, look: (a, b) => { if (a !== undefined) { yaw = a; pitch = b; } return [yaw, pitch]; }, bag: () => B, say: t => { V.say(t); send(); }, at: (x, y, z) => blocks[V.blockId(V.get(x, y, z))].key
};
setTimeout(() => { if (apart) { worker.postMessage({ t: 'prepara' }); soundAhead(); } }, 200);
requestAnimationFrame(loop);
})();
