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
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fatal('O navegador liberou a placa de vídeo. Recarregue a página: o mundo está gravado.'); });
const hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
gl.getExtension('OES_texture_float_linear');

let V;
try { V = engine(); V.openPage(); } catch (e) { return fatal('O núcleo do jogo não abriu: ' + e.message); }

const expand = n => SHADERS[n].replace(/#include (\S+)/g, (_, f) => expand(f));
class Shader {
  constructor(v, f, ...def) {
    const head = '#version 300 es\n' + def.map(d => '#define ' + d + '\n').join('') + 'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler2DShadow;\n';
    this.p = gl.createProgram();
    this.u = {};
    this.src = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, n]) => {
      const s = gl.createShader(t);
      gl.shaderSource(s, head + (SHADERS[n] ? expand(n) : n));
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
function texArray(unit, get, down) {
  const n = V.layers(), t = gl.createTexture(), G = gl.TEXTURE_2D_ARRAY;
  if (n > gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)) throw new Error('a placa de vídeo aceita poucas camadas de textura (são necessárias ' + n + ')');
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(G, t);
  gl.texStorage3D(G, 5, gl.RGBA8, 32, 32, n);
  for (let i = 0; i < n; i++) for (let l = 0, s = 32, p = get(i); l < 5; l++, s >>= 1) {
    gl.texSubImage3D(G, l, 0, 0, i, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes(p));
    if (l < 4) p = down(p, s);
  }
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
const cfg = Object.assign({ q: touch ? 0 : 1, r: touch ? 5 : 8, sens: 11, vol: 70 }, store.get('cfg', {}));

let S = {}, T = {}, sizeKey = '', matsOn = false;
const QUALITY = [{ scale: .75, shadow: 0, water: 1, clouds: 1, bloom: 0, pbr: 0 }, { scale: 1, shadow: 1024, water: 1, clouds: 2, bloom: 1, pbr: 0 }, { scale: 1, shadow: 2048, water: 2, clouds: 2, bloom: 1, pbr: 1 }];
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
    dust: new Shader('layout(location=0) in vec4 p;layout(location=1) in vec4 q;layout(location=2) in float l;uniform mat4 viewProj;uniform vec3 ax,ay;out vec2 u;flat out int k;out float s;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);u=q.xy+c*.16;k=int(q.z);s=l;gl_Position=viewProj*vec4(p.xyz+(ax*(c.x-.5)+ay*(c.y-.5))*p.w,1.);}',
      'in vec2 u;flat in int k;in float s;out vec4 c;uniform sampler2DArray tex;uniform vec3 luz;void main(){c=textureLod(tex,vec3(u,k),0.);if(c.a<.5)discard;c=vec4(pow(c.rgb,vec3(2.2))*(luz*s*s+.03),1.);}')
  };
  if (Q.bloom) { S.down = new Shader('tela.vert', 'reduz.frag'); S.up = new Shader('tela.vert', 'amplia.frag'); }
  if (Q.shadow) { S.shSolid = new Shader('sombra.vert', 'sombra.frag'); S.shCut = new Shader('sombra.vert', 'sombra.frag', 'CUT'); }
  if (T.shadow) T.shadow.free();
  T.shadow = Q.shadow ? target(Q.shadow, Q.shadow, false, true, true) : null;
  sizeKey = '';
}
function resize() {
  const d = Math.min(devicePixelRatio || 1, cfg.q === 2 ? 2 : cfg.q === 1 ? 1.5 : 1), w = Math.max(2, Math.round(innerWidth * d)), h = Math.max(2, Math.round(innerHeight * d)), k = w + 'x' + h + cfg.q;
  if (k === sizeKey) return;
  sizeKey = k;
  canvas.width = w; canvas.height = h;
  for (const t of [T.scene, T.copy, ...(T.mips || [])]) if (t) t.free();
  const sw = Math.round(w * Q.scale), sh = Math.round(h * Q.scale);
  T.scene = target(sw, sh, true, true);
  T.copy = Q.water > 1 ? target(sw, sh, true, true) : null;
  T.mips = [];
  if (Q.bloom) for (let i = 1; i < 6 && sw >> i > 2 && sh >> i > 2; i++) T.mips.push(target(sw >> i, sh >> i, true, false));
}
const bindTex = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
const empty = gl.createVertexArray();
const full = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };

// ---------- malhas
const sections = new Map(), quads = gl.createBuffer();
let quadCap = 0;
function growQuads(n) {
  if (n <= quadCap) return;
  quadCap = Math.max(4096, 1 << Math.ceil(Math.log2(n)));
  const a = new Uint32Array(quadCap * 6);
  for (let i = 0; i < quadCap; i++) a.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 3, i * 4], i * 6);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quads);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW);
}
function geometry(a) {
  const q = a.length / 24;
  growQuads(q);
  const vao = gl.createVertexArray(), b = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
  for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_INT, 24, 12);
  gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 24, 20);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quads);
  gl.bindVertexArray(null);
  return { vao, b, q };
}
const freeGeo = g => { if (g) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.b); } };
const drawGeo = (g, from, n) => { gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, from * 24); };
function dropColumn(k) {
  const c = sections.get(k);
  if (!c) return;
  for (const s of c.values()) { freeGeo(s.g); freeGeo(s.w); }
  sections.delete(k);
}
function putMesh(cols) {
  for (const { x, z, parts } of cols) {
    const k = key(x, z);
    if (!sections.has(k)) sections.set(k, new Map());
    const c = sections.get(k);
    c.born ??= performance.now();
    for (const p of parts) {
      const o = c.get(p.s);
      if (o) { freeGeo(o.g); freeGeo(o.w); }
      if (!p.g.length && !p.w.length) { c.delete(p.s); continue; }
      c.set(p.s, { x, z, s: p.s, k: p.k, g: p.g.length ? geometry(p.g) : null, w: p.w.length ? geometry(p.w) : null });
    }
  }
}

// ---------- oficina
let worker, onWork, apart = true;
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
    const w = new Worker(URL.createObjectURL(new Blob([boot], { type: 'text/javascript' })));
    await new Promise((ok, no) => { w.onerror = no; w.onmessage = e => { if (e.data.t === 'som') ok(); }; w.postMessage({ t: 'som', k: 'passa', v: 0 }); setTimeout(no, 15000); });
    w.onmessage = e => onWork(e.data);
    w.onerror = e => { console.error('oficina', e.message, e.lineno); note('Falha ao gerar o mundo', e.message); };
    worker = w;
  } catch { local(); }
}

// ---------- blocos e icones
const blocks = V.blockList().map(l => { const p = l.split('|'); return { id: +p[0], key: p[1], name: p[2], shape: p[3], hard: +p[4], drop: p[5], tier: +p[6], mat: p[7], top: +p[8], side: +p[9], icon: +p[10], glow: +p[11], contact: +p[12], soft: p[13] === '1', stages: +p[14], green: [null, [.43, .71, .29], [.64, .61, .3]][p[15]] }; });
const byKey = Object.fromEntries(blocks.map(b => [b.key, b])), fluid = b => b.shape === 'FLUID' || b.key === 'agua' || b.key === 'lava';
const bagList = blocks.filter(b => b.icon > -2 && b.shape !== 'AIR' && !fluid(b) && b.stages === 0 && !/porta|cama|portal/.test(b.key));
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
      // cubo visto de quina, como na barra do jogo
      const h = /^laje/.test(b.key) ? .5 : 1, face = (l, m, k) => { g.setTransform(...m); g.drawImage(picture(l, (l === b.top || !/^grama/.test(b.key)) && b.green), 0, 0, 32, 32); g.globalAlpha = k; g.fillStyle = '#000'; if (k && h) g.fillRect(0, 0, 32, 32); g.globalAlpha = 1; };
      const dy = 28 * (1 - h);
      face(b.side, [28 / 32, 14 / 32, 0, 28 * h / 32, 4, 18 + dy], .32);
      face(b.side, [28 / 32, -14 / 32, 0, 28 * h / 32, 32, 32 + dy], .14);
      face(b.top, [28 / 32, 14 / 32, -28 / 32, 14 / 32, 32, 4 + dy], 0);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    icons.set(id, c);
  }
  return icons.get(id);
}
const paintIcon = (c, id) => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; if (id) g.drawImage(icon(id), 0, 0, c.width, c.height); };

// ---------- gravacao
const db = await new Promise(ok => {
  try {
    const r = indexedDB.open('vortex', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('mundos', { keyPath: 'id' }); r.result.createObjectStore('chunks'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => ok(null);
    setTimeout(() => ok(null), 4000);
  } catch { ok(null); }
});
const mem = { mundos: new Map(), chunks: new Map() };
const ask = (s, mode, f) => new Promise((ok, no) => { const t = db.transaction(s, mode), r = f(t.objectStore(s)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
const disk = {
  worlds: () => db ? ask('mundos', 'readonly', s => s.getAll()) : Promise.resolve([...mem.mundos.values()]),
  put: w => db ? ask('mundos', 'readwrite', s => s.put(w)) : Promise.resolve(mem.mundos.set(w.id, w)),
  chunk: (id, k, b) => db ? ask('chunks', 'readwrite', s => s.put(b, id + '/' + k)) : Promise.resolve(mem.chunks.set(id + '/' + k, b)),
  async chunks(id) {
    const r = IDBKeyRangeOf(id);
    if (!db) return [...mem.chunks].filter(([k]) => k.startsWith(id + '/')).map(([k, b]) => [k.slice(id.length + 1), b]);
    const [k, b] = await Promise.all([ask('chunks', 'readonly', s => s.getAllKeys(r)), ask('chunks', 'readonly', s => s.getAll(r))]);
    return k.map((n, i) => [n.slice(id.length + 1), b[i]]);
  },
  async remove(id) {
    if (!db) { mem.mundos.delete(id); for (const k of [...mem.chunks.keys()]) if (k.startsWith(id + '/')) mem.chunks.delete(k); return; }
    await ask('mundos', 'readwrite', s => s.delete(id));
    await ask('chunks', 'readwrite', s => s.delete(IDBKeyRangeOf(id)));
  }
};
const IDBKeyRangeOf = id => db ? IDBKeyRange.bound(id + '/', id + '0', false, true) : null;

// ---------- som
let ac = null, master, loops = {};
const sounds = new Map(), waiting = new Map(), VARIANTS = k => /^(passo|bate)_/.test(k) ? 4 : /^quebra_/.test(k) ? 3 : 1;
function wakeAudio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); volume(); } catch { ac = null; } }
  if (ac && ac.state === 'suspended') ac.resume();
}
const volume = () => { if (master) master.gain.value = (cfg.vol / 100) ** 1.6; };
function fetchSound(k, v, then) {
  const n = k + v, b = sounds.get(n);
  if (b !== undefined) { if (b && then) then(b); return; }
  if (waiting.has(n)) { if (then) waiting.set(n, then); return; }
  waiting.set(n, then);
  worker.postMessage({ t: 'som', k, v });
}
function gotSound(m) {
  let b = null;
  if (ac && m.a) { b = ac.createBuffer(1, m.a.length, 44100); b.copyToChannel(m.a, 0); }
  if (!ac) { waiting.delete(m.k + m.v); return; }
  sounds.set(m.k + m.v, b);
  const f = waiting.get(m.k + m.v);
  waiting.delete(m.k + m.v);
  if (f && b) f(b);
}
function play(k, vol = 1, pitch = 1) {
  if (!ac) return;
  fetchSound(k, Math.floor(Math.random() * VARIANTS(k)), b => {
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = b; s.playbackRate.value = pitch * (.95 + Math.random() * .1); g.gain.value = vol;
    s.connect(g).connect(master); s.start();
  });
}
function ambience(want) {
  if (!ac) return;
  for (const k of ['amb_dia', 'amb_noite', 'amb_caverna']) {
    const t = want === k ? .3 : 0;
    if (loops[k]) loops[k].gain.setTargetAtTime(t, ac.currentTime, 1.5);
    else if (t) fetchSound(k, 0, b => {
      if (loops[k]) return;
      const s = ac.createBufferSource(), g = ac.createGain();
      s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(master); s.start();
      loops[k] = g;
    });
  }
}

// ---------- estado
let W = null, playing = false, open = false, loadedAt = 0, time = 0, yaw = 0, pitch = 0, slot = 0, bar = [], life = 20, air = 0, hurt = 0, restAt = 0, light = 0xf000, dark = false, exposure = 1, buried = 0, loadedR = 40, fps = 60, shown = true, debug = false;
let aim = null, breaking = null, swing = 0, stepAcc = 0, parts = [], hold = { hit: false, put: false }, putAt = 0, clock = 0, wade = false;
const keys = new Set();
let noteT;
function note(big, small = '') {
  const a = $('aviso');
  a.innerHTML = '';
  const b = el('big'); b.textContent = big; a.append(b, small);
  a.style.opacity = 1;
  clearTimeout(noteT);
  noteT = setTimeout(() => a.style.opacity = 0, 3200);
}
onWork = m => {
  if (m.t === 'som') return gotSound(m);
  if (!W) return;
  if (m.t === 'chunk') V.install(m.x, m.z, m.b, m.m);
  else if (m.t === 'malha') putMesh(m.cols);
  else if (m.t === 'solta') dropColumn(key(m.x, m.z));
  else if (m.t === 'salva') disk.chunk(W.id, m.k, m.b).catch(() => note('Não foi possível gravar', 'O navegador recusou o espaço em disco.'));
  else if (m.t === 'gravado') { if (W.done) W.done(); }
  else if (m.t === 'luz') { light = m.l & 0xffff; dark = !m.near; }
  else if (m.t === 'erro') { console.error('oficina', m.m); note('Falha ao gerar o mundo', m.m); }
};

function drawBar() {
  const h = $('barra');
  h.innerHTML = '';
  bar.forEach((s, i) => {
    const b = el('button', 'vaga' + (i === slot ? ' sel' : '')), c = el('canvas');
    c.width = c.height = 64;
    paintIcon(c, s && s.id);
    b.append(c);
    b.setAttribute('aria-label', s ? blocks[s.id].name : 'vaga ' + (i + 1));
    if (s && W.mode === 'explorar') { const n = el('b'); n.textContent = s.n; b.append(n); }
    b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); choose(i); };
    h.append(b);
  });
  paintIcon($('mao'), bar[slot] && bar[slot].id);
}
let nameT;
function choose(i) {
  slot = (i + 9) % 9;
  drawBar();
  $('nome').textContent = bar[slot] ? blocks[bar[slot].id].name : '';
  $('nome').style.opacity = 1;
  clearTimeout(nameT);
  nameT = setTimeout(() => $('nome').style.opacity = 0, 1800);
}
const held = () => bar[slot] && bar[slot].id;

// ---------- mundos
async function listWorlds() {
  const l = $('lista');
  l.innerHTML = '';
  let ws = [];
  try { ws = await disk.worlds(); } catch { }
  for (const w of ws.sort((a, b) => b.at - a.at)) {
    const r = el('div', 'mundo'), a = el('button', 'abre'), d = el('button', 'perigo'), s = el('small');
    a.textContent = 'Semente ' + w.seed;
    s.textContent = (w.mode === 'criar' ? 'Criar' : 'Explorar') + ', ' + new Date(w.at).toLocaleString('pt-BR');
    a.append(s);
    a.onclick = () => enter(w);
    d.textContent = 'Apagar';
    let sure = false;
    d.onclick = async () => { if (!sure) { sure = true; d.textContent = 'Apagar mesmo?'; return; } await disk.remove(w.id); listWorlds(); };
    r.append(a, d);
    l.append(r);
  }
}
$('novo').onclick = () => {
  const seed = $('semente').value.trim() || String(crypto.getRandomValues(new Uint32Array(1))[0]);
  const s = V.spawn(seed), mode = $('modo').value;
  const kit = ['terra', 'pedra', 'tabuas_ipe', 'tijolo', 'vidro', 'tocha', 'areia'].filter(k => byKey[k]).map(k => byKey[k].id);
  for (const b of bagList) if (kit.length < 9 && !kit.includes(b.id) && /tabua|tronco|lanterna|tijolo|folha/.test(b.key)) kit.push(b.id);
  enter({ id: 'm' + Date.now().toString(36), seed, mode, at: Date.now(), time: 2500, x: s[0] + .5, y: s[1], z: s[2] + .5, yaw: Math.atan2(-(s[3] - s[0]), s[4] - s[2]) * 180 / Math.PI, pitch: 4, home: [s[0] + .5, s[1], s[2] + .5], life: 20, fresh: true,
    bar: mode === 'criar' ? kit.slice(0, 9).map(id => ({ id, n: 1 })) : Array(9).fill(null), bag: [] });
};
async function enter(w) {
  wakeAudio();
  $('menu').classList.add('oculto');
  $('hud').classList.remove('oculto');
  $('espera').classList.remove('oculto');
  W = w;
  let saved = [];
  try { saved = await disk.chunks(w.id); await disk.put(plain()); } catch { }
  for (const k of [...sections.keys()]) dropColumn(k);
  V.resetPage();
  V.place(w.x, w.y, w.z, w.yaw, w.pitch);
  V.fly(!!w.flying && w.mode === 'criar');
  yaw = w.yaw; pitch = w.pitch; time = w.time; life = w.life ?? 20; bar = w.bar.slice(); while (bar.length < 9) bar.push(null);
  parts = []; breaking = null; loadedR = 30; exposure = 1; air = 0; hurt = 0; acc = 0;
  playing = true; open = false; paused = false;
  const cx = Math.floor(w.x) >> 4, cz = Math.floor(w.z) >> 4;
  lastC = key(cx, cz);
  worker.postMessage({ t: 'abre', seed: w.seed, saved, cx, cz, r: cfg.r });
  choose(0);
  document.body.classList.toggle('toque', touch);
  $('toque').classList.toggle('oculto', !touch);
  $('voa').classList.toggle('oculto', w.mode !== 'criar');
  $('vida').classList.toggle('oculto', w.mode === 'criar');
}
function plain() {
  const s = open ? V.state(1) : null;
  const o = { ...W, at: Date.now(), time, yaw, pitch, life, bar };
  delete o.done;
  if (s) { o.x = s[0]; o.y = s[1]; o.z = s[2]; o.flying = !!s[5]; delete o.fresh; }
  return o;
}
const saveAll = async () => { if (!W || !open) return; try { await disk.put(plain()); } catch { } worker.postMessage({ t: 'grava' }); };
addEventListener('visibilitychange', () => { if (document.hidden) { saveAll(); if (open) pause(true); } });
addEventListener('pagehide', saveAll);
setInterval(() => { if (open && !paused) saveAll(); }, 8000);

// ---------- menus
let paused = false, bagOpen = false;
function pause(on) {
  if (!playing || bagOpen && on) return;
  paused = on;
  $('pausado').classList.toggle('oculto', !on);
  if (on) { keys.clear(); hold.hit = hold.put = false; if (document.pointerLockElement) document.exitPointerLock(); $('hora').value = time % 24000; hourText(); saveAll(); }
}
function bag(on) {
  if (!playing || !open) return;
  bagOpen = on;
  $('bolsa').classList.toggle('oculto', !on);
  if (!on) return;
  keys.clear(); hold.hit = hold.put = false;
  if (document.pointerLockElement) document.exitPointerLock();
  const g = $('bolsa').querySelector('.grade'), free = W.mode === 'criar', all = free ? bagList.map(b => ({ id: b.id })) : W.bag;
  $('bolsaDica').textContent = free ? 'Toque num bloco para colocá-lo na vaga escolhida.' : all.length ? 'Toque para trocar com a vaga escolhida.' : 'O que não couber na barra vem para cá. Quebre blocos para juntar.';
  g.innerHTML = '';
  all.forEach((s, i) => {
    const b = el('button', 'vaga'), c = el('canvas');
    c.width = c.height = 64; paintIcon(c, s.id); b.append(c); b.title = blocks[s.id].name; b.setAttribute('aria-label', b.title);
    if (!free) { const n = el('b'); n.textContent = s.n; b.append(n); }
    b.onclick = () => {
      play('item', .5);
      if (free) bar[slot] = { id: s.id, n: 1 };
      else { const o = bar[slot]; bar[slot] = s; if (o) W.bag[i] = o; else W.bag.splice(i, 1); }
      choose(slot);
      if (free) bag(false), lock(); else bag(true);
    };
    g.append(b);
  });
}
const hourText = () => { const t = (time / 1000 + 6) % 24; $('horaV').textContent = String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor(t % 1 * 60)).padStart(2, '0'); };
$('volta').onclick = () => { pause(false); lock(); };
$('fecha').onclick = () => { bag(false); lock(); };
$('sai').onclick = async () => {
  const w = W;
  if (open) { try { await disk.put(plain()); } catch { } await new Promise(ok => { w.done = ok; worker.postMessage({ t: 'grava' }); setTimeout(ok, 2500); }); }
  playing = open = paused = false; W = null;
  ambience('');
  $('pausado').classList.add('oculto'); $('hud').classList.add('oculto'); $('menu').classList.remove('oculto');
  listWorlds();
};
const saveCfg = () => store.set('cfg', cfg);
$('qualidade').value = cfg.q; $('alcance').value = cfg.r; $('sens').value = cfg.sens; $('volume').value = cfg.vol; $('alcanceV').textContent = cfg.r;
$('qualidade').onchange = e => { cfg.q = +e.target.value; saveCfg(); applyQuality(); };
$('alcance').oninput = e => { cfg.r = +e.target.value; $('alcanceV').textContent = cfg.r; saveCfg(); lastC = ''; };
$('sens').oninput = e => { cfg.sens = +e.target.value; saveCfg(); };
$('volume').oninput = e => { cfg.vol = +e.target.value; saveCfg(); volume(); };
$('hora').oninput = e => { time = Math.floor(time / 24000) * 24000 + +e.target.value; hourText(); };
if (touch) $('teclas').textContent = 'Esquerda da tela: andar. Direita: arraste para olhar, toque para quebrar (segure no modo explorar). Pôr coloca o bloco escolhido.';

// ---------- controles
let locked = false, noLock = false, drag = null;
function lock() {
  if (touch || noLock || !canvas.requestPointerLock) return;
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch { noLock = true; }
}
document.addEventListener('pointerlockerror', () => { if (!noLock && document.hasFocus()) { noLock = true; note('Arraste para olhar', 'Este navegador não prende o ponteiro aqui: arraste com o botão, clique para quebrar.'); } });
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && !bagOpen && !paused && open) pause(true); });
const turn = (dx, dy, k = 1) => { yaw += dx * cfg.sens * .0125 * k; pitch = clamp(pitch + dy * cfg.sens * .0125 * k, -89.9, 89.9); };
document.addEventListener('mousemove', e => { if (locked) turn(e.movementX, e.movementY); });
const ready = () => open && !paused && !bagOpen;
const STICK = { id: null, x: 0, y: 0, side: 0, ahead: 0 }, look = { id: null };
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  wakeAudio();
  if (!ready()) return;
  if (e.pointerType === 'touch' || touch) {
    try { canvas.setPointerCapture(e.pointerId); } catch { }
    if (e.clientX < innerWidth * .42 && STICK.id === null) {
      Object.assign(STICK, { id: e.pointerId, x: e.clientX, y: e.clientY, side: 0, ahead: 0 });
      const m = $('manche'); m.classList.remove('oculto'); m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px'; m.firstChild.style.transform = '';
    } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), far: 0 });
    return;
  }
  if (!locked && !noLock) { lock(); return; }
  if (noLock) { drag = { x: e.clientX, y: e.clientY, far: 0, b: e.button, t: performance.now() }; canvas.setPointerCapture(e.pointerId); return; }
  press(e.button);
});
function press(b) {
  if (b === 0) { hold.hit = true; swing = 1; }
  else if (b === 2) { hold.put = true; putAt = 0; }
  else if (b === 1) copy();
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
    if (look.far < 12 && performance.now() - look.t < 280 && ready()) { swing = 1; hold.tap = true; }
    look.id = null; hold.hit = false;
  } else if (drag) {
    if (drag.far < 6 && ready()) { if (drag.b === 2) { hold.put = true; putAt = 0; setTimeout(() => hold.put = false, 60); } else if (drag.b === 1) copy(); else hold.tap = true; swing = 1; }
    drag = null; hold.hit = false;
  }
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
addEventListener('pointerup', e => { if (!touch && !drag) hold.hit = hold.put = false; });
addEventListener('wheel', e => { if (ready() && e.deltaY) choose(slot + Math.sign(e.deltaY)); }, { passive: true });
const button = (id, down, up) => { const b = $(id); b.onpointerdown = e => { e.preventDefault(); wakeAudio(); b.classList.add('ligado'); down(); }; b.onpointerup = b.onpointercancel = b.onpointerleave = () => { b.classList.remove('ligado'); if (up) up(); }; };
button('pula', () => keys.add('Space'), () => keys.delete('Space'));
button('abaixa', () => keys.add('KeyC'), () => keys.delete('KeyC'));
button('poe', () => { hold.put = true; putAt = 0; }, () => hold.put = false);
button('voa', () => toggleFly());
$('pausa').onclick = () => pause(true); $('abre').onclick = () => bag(true);
const toggleFly = () => { if (W && W.mode === 'criar' && open) { const f = !V.state(1)[5]; V.fly(f); note(f ? 'Voando' : 'Andando'); } };
let lastSpace = 0;
addEventListener('keydown', e => {
  if (!playing || e.target.matches && e.target.matches('input,select')) return;
  if (['Space', 'F3', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) || /^Digit|^Key/.test(e.code) && !e.ctrlKey && !e.metaKey) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape') { if (bagOpen) { bag(false); lock(); } else if (paused) { pause(false); lock(); } else pause(true); return; }
  if (e.code === 'KeyE') { if (paused) return; if (bagOpen) { bag(false); lock(); } else bag(true); return; }
  if (!ready()) return;
  keys.add(e.code);
  if (e.code === 'KeyF') toggleFly();
  else if (e.code === 'F3') { debug = !debug; $('depura').classList.toggle('oculto', !debug); }
  else if (e.code === 'KeyH') { shown = !shown; $('hud').style.opacity = shown ? 1 : 0; }
  else if (e.code === 'Space') { const n = performance.now(); if (n - lastSpace < 280) toggleFly(); lastSpace = n; }
  else if (/^Digit[1-9]$/.test(e.code)) choose(+e.code[5] - 1);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); hold.hit = hold.put = false; });

// ---------- acoes
function change(list) {
  const done = list.filter(([x, y, z, s]) => V.set(x, y, z, s));
  if (done.length) worker.postMessage({ t: 'troca', l: done });
  return done.length > 0;
}
const at = (x, y, z) => blocks[V.get(x, y, z) >>> META];
let META = 0;
{ const s = V.fit(1, 0, 0, 0, 0, 1, 0, 0), one = blocks[2]; for (META = 0; META < 12 && (V.fit(2, 0, 0, 0, 0, 1, 0, 0) >>> META) !== one.id; META++); if (s >>> META !== 1) META = 4; }
const AR = 0, SEA = 64;
function give(id, n = 1) {
  if (W.mode === 'criar') return;
  let s = bar.find(s => s && s.id === id) || W.bag.find(s => s.id === id);
  if (s) s.n += n;
  else { const i = bar.indexOf(null); if (i >= 0) bar[i] = { id, n }; else W.bag.push({ id, n }); }
  drawBar();
}
function crumble(b, x, y, z, n) {
  const l = b.side >= 0 ? b.side : b.top;
  for (let i = 0; i < n && parts.length < 300; i++) parts.push({ x: x + Math.random(), y: y + Math.random(), z: z + Math.random(), vx: (Math.random() - .5) * 3.4, vy: Math.random() * 3.6, vz: (Math.random() - .5) * 3.4, s: .07 + Math.random() * .09, t: .5 + Math.random() * .5, u: Math.random() * .8, v: Math.random() * .8, l });
}
function smash(x, y, z) {
  const b = at(x, y, z), out = [];
  // so quem encosta na agua do mar volta a encher; nao ha correnteza nesta versao
  const wet = (a, c, d) => at(a, c, d).key === 'agua';
  const fill = wet(x, y + 1, z) || y < SEA && (wet(x + 1, y, z) || wet(x - 1, y, z) || wet(x, y, z + 1) || wet(x, y, z - 1));
  out.push([x, y, z, fill ? byKey.agua.id << META : AR]);
  crumble(b, x, y, z, 22);
  play('quebra_' + b.mat, .8);
  give((byKey[b.drop] && byKey[b.drop].icon > -2 ? byKey[b.drop] : b).id);
  for (let h = y + 1, up; h < 256 && (up = at(x, h, z)); h++) {
    if (up.shape === 'CROSS' || /^(tocha|cacto|cana)/.test(up.key)) { out.push([x, h, z, AR]); crumble(up, x, h, z, 6); give(up.icon > -2 && up.stages === 0 ? up.id : b.id, up.icon > -2 && up.stages === 0 ? 1 : 0); }
    else if (/^(areia|cascalho)/.test(up.key) && up.shape === 'CUBE' && !fill) {
      let f = h - 1 - (out.length - 1);
      while (f > 0 && (at(x, f - 1, z).shape === 'AIR' || at(x, f - 1, z).soft)) f--;
      out.push([x, h, z, AR]); out.push([x, f + (h - y - 1), z, V.get(x, h, z)]);
    } else break;
  }
  change(out);
}
function copy() {
  if (!aim) return;
  const b = at(aim[0], aim[1], aim[2]), i = bar.findIndex(s => s && s.id === b.id);
  if (i >= 0) return choose(i);
  if (W.mode === 'criar' && b.icon > -2) { bar[slot] = { id: b.id, n: 1 }; choose(slot); }
}
function put() {
  const s = bar[slot];
  if (!aim || !s) return;
  let [x, y, z, nx, ny, nz] = aim;
  if (!at(x, y, z).soft) { x += nx; y += ny; z += nz; }
  const o = at(x, y, z);
  if (y < 0 || y > 255 || !(o.shape === 'AIR' || o.soft || fluid(o))) return;
  const st = V.fit(s.id, x, y, z, nx, ny, nz, yaw);
  if (st < 0) { note('Precisa de apoio'); putAt = performance.now() + 700; return; }
  if (V.blocked(x, y, z, st)) return;
  if (!change([[x, y, z, st]])) return;
  swing = 1;
  play('coloca_' + blocks[s.id].mat, .8);
  if (W.mode === 'explorar' && --s.n <= 0) { bar[slot] = null; const i = W.bag.findIndex(b => b.id === s.id); if (i >= 0) bar[slot] = W.bag.splice(i, 1)[0]; }
  if (W.mode === 'explorar') drawBar();
}
/** Sobe o jogador ate um vao de dois blocos, caso haja arvore ou construcao no lugar. */
function rise() {
  const s = V.state(1), x = Math.floor(s[0]), z = Math.floor(s[2]);
  let y = Math.floor(s[1]);
  if (V.loaded(x, z)) while (y < 254 && (at(x, y, z).shape === 'CUBE' || at(x, y + 1, z).shape === 'CUBE')) y++;
  V.place(s[0], y, s[2], yaw, pitch);
  return y;
}
function wound(n, why) {
  if (W.mode === 'criar' || n <= 0) return;
  life -= n; hurt = 1; restAt = clock + 6;
  play('jogador_dano', .7);
  if (life > 0) return;
  life = 20; air = 0;
  V.place(W.home[0], W.home[1], W.home[2], yaw, pitch);
  rise();
  note('Você caiu', why + '. De volta ao ponto de partida, com tudo o que carregava.');
}

// ---------- passo de 20 por segundo
let acc = 0, lastC = '';
function tick() {
  const k = c => keys.has(c) ? 1 : 0, act = ready();
  const s0 = V.state(1), px = Math.floor(s0[0]), pz = Math.floor(s0[2]);
  if (!V.loaded(px, pz)) return;
  const side = act ? k('KeyD') - k('KeyA') + k('ArrowRight') - k('ArrowLeft') + STICK.side : 0, ahead = act ? k('KeyW') - k('KeyS') + k('ArrowUp') - k('ArrowDown') + STICK.ahead : 0;
  V.look(yaw, pitch);
  V.step(clamp(side, -1, 1), clamp(ahead, -1, 1), act && !!k('Space'), act && !!(k('KeyC') || k('ControlLeft')), act && !!(k('ShiftLeft') || k('ShiftRight') || STICK.run), W.mode === 'criar', touch);
  const s = V.state(1);
  time++; clock += .05;
  if (s[1] < -20) { V.place(W.home[0], W.home[1], W.home[2], yaw, pitch); return; }
  if (s[4] && !s[5]) {
    stepAcc += Math.hypot(s[0] - s0[0], s[2] - s0[2]);
    if (stepAcc > 2.1) { stepAcc = 0; const g = at(Math.floor(s[0]), Math.floor(s[1] - .1), Math.floor(s[2])); if (g.shape !== 'AIR') play((s[6] ? 'agua' : 'passo_' + g.mat), .35); }
  }
  if (s[7] > .6) { const g = at(Math.floor(s[0]), Math.floor(s[1] - .1), Math.floor(s[2])); if (g.shape !== 'AIR') play('passo_' + g.mat, .7); if (s[7] > 3.5 && !s[5]) wound(Math.floor(s[7] - 3), 'A queda foi alta demais'); }
  if (!!s[6] !== wade) { wade = !!s[6]; if (wade) play('mergulho', .5); }
  if (W.mode === 'explorar') {
    if (s[9] === 1) { air += .05; if (air > 14) { air = 13; wound(2, 'Faltou ar'); } } else air = Math.max(0, air - .2);
    if (s[12] && Math.floor(clock * 2) !== Math.floor((clock - .05) * 2)) wound(3, 'A lava queima');
    if (clock > restAt && life < 20) life = Math.min(20, life + .05);
  }
  // quebra
  if (look.id !== null && look.far < 12 && performance.now() - look.t > 280) hold.hit = true;
  if (drag && drag.b === 0 && drag.far < 6 && performance.now() - drag.t > 280) hold.hit = true;
  if (act && (hold.hit || hold.tap) && aim) {
    const [x, y, z] = aim, id = x + ',' + y + ',' + z, b = at(x, y, z), free = W.mode === 'criar';
    if (!breaking || breaking.id !== id) breaking = { id, p: 0, t: 0 };
    swing = Math.max(swing, .55);
    if (free) { if (hold.tap || clock > (hold.next || 0) && breaking.t++ >= 0) { hold.next = clock + .22; if (y > 0) smash(x, y, z); breaking = null; } }
    else if (b.hard >= 0) {
      breaking.p += .05 / Math.max(.05, b.hard * .75);
      if (breaking.t++ % 5 === 0) { play('bate_' + b.mat, .5); crumble(b, x + aim[3] * .5, y + aim[4] * .5, z + aim[5] * .5, 2); }
      if (breaking.p >= 1 || b.hard === 0) { smash(x, y, z); breaking = null; }
    }
  } else breaking = null;
  hold.tap = false;
  if (act && hold.put && performance.now() > putAt) { putAt = performance.now() + 220; put(); }
  for (const p of parts) {
    p.vy -= .9; p.t -= .05;
    const nx = p.x + p.vx * .05, ny = p.y + p.vy * .05, nz = p.z + p.vz * .05, g = at(Math.floor(nx), Math.floor(ny), Math.floor(nz));
    if (g && g.shape === 'CUBE') { p.vx *= .5; p.vz *= .5; p.vy = 0; } else { p.x = nx; p.y = ny; p.z = nz; }
  }
  parts = parts.filter(p => p.t > 0);
}

// ---------- quadro
const compass = $('bussola').querySelector('canvas').getContext('2d');
function drawHud(s, dt) {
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
  compass.globalAlpha = 1; compass.fillStyle = '#ffc93a'; compass.fillRect(w / 2 - 1.5, 40, 3, 8);
  const x = Math.floor(s[0]), y = Math.floor(s[1]), z = Math.floor(s[2]);
  const text = `X ${x}  Y ${y}  Z ${z} · ${V.layer(clamp(y, 0, 255))} · ${V.biome(x, z)}`;
  if (text !== drawHud.last) { drawHud.last = text; $('onde').innerHTML = ''; const e = el('span'); e.textContent = text; $('onde').append(e); }
  $('vida').firstChild.style.width = life * 5 + '%';
  $('dor').style.opacity = hurt = Math.max(0, hurt - dt * 1.6);
  $('quebra').classList.toggle('oculto', !breaking || W.mode === 'criar');
  if (breaking) $('quebra').firstChild.style.width = clamp(breaking.p, 0, 1) * 100 + '%';
  swing = Math.max(0, swing - dt * 4.5);
  const v = Math.hypot(s[10], s[11]) * (s[4] ? 1 : 0), b = Math.sin(clock * 9 + acc) * Math.min(1, v * 6) * 7, k = Math.sin(swing * Math.PI);
  $('mao').style.transform = `translate(${-k * 34 + b}px,${k * 14 + Math.abs(b)}px) rotate(${-k * 38 - 6}deg)`;
  if (debug) $('depura').textContent = `${Math.round(fps)} quadros/s\nchunk ${x >> 4} ${z >> 4}  (${x & 15} ${z & 15})\nseções ${drawn}/${total}  colunas ${sections.size}\nluz do céu ${light >> 12}\nsemente ${W.seed}\n${apart ? 'geração em paralelo' : 'geração na própria página'}` + (aim ? `\nmira ${at(aim[0], aim[1], aim[2]).name}` : '');
}
let drawn = 0, total = 0, meshBuf = gl.createBuffer(), boxVao = gl.createVertexArray(), dustVao = gl.createVertexArray();
{
  const e = -.003, f = 1.003, c = [[e, e, e], [f, e, e], [f, e, f], [e, e, f], [e, f, e], [f, f, e], [f, f, f], [e, f, f]], l = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
  gl.bindVertexArray(boxVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l.flatMap(i => c[i])), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(dustVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
  [[0, 4, 0], [1, 4, 16], [2, 1, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(i, 1); });
  gl.bindVertexArray(null);
}
const mod = v => v - Math.floor(v / 1024) * 1024;

function render(ex, ey, ez, s, dt) {
  resize();
  const sub = s[9], sk = V.sky(time + acc * 20, 0, Math.floor(ex), Math.floor(ez), dt), v3 = i => sk.subarray(i, i + 3);
  const skyExp = (light >> 12) / 15, L = (l, i) => (l >> i & 15) / 15, blockExp = Math.max(L(light, 0), L(light, 4), L(light, 8));
  buried += ((skyExp < .02 && dark ? 1 : 0) - buried) * Math.min(1, dt * 1.5);
  const a = yaw * Math.PI / 180, p = pitch * Math.PI / 180, f = [-Math.sin(a) * Math.cos(p), -Math.sin(p), Math.cos(a) * Math.cos(p)], r = [-Math.cos(a), 0, -Math.sin(a)], u = cross(r, f);
  const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1]);
  // a neblina acompanha o que ja foi montado
  let near = cfg.r * 16;
  const pcx = Math.floor(ex) >> 4, pcz = Math.floor(ez) >> 4;
  for (let x = -cfg.r; x <= cfg.r; x++) for (let z = -cfg.r; z <= cfg.r; z++) { const d = Math.hypot(x, z); if (d < cfg.r && !sections.has(key(pcx + x, pcz + z))) near = Math.min(near, (d - 1) * 16); }
  near = Math.max(28, near);
  loadedR += (near - loadedR) * Math.min(1, dt * (near < loadedR ? 6 : 1.5));
  const reach = Math.min(cfg.r * 16, loadedR), asp = T.scene.w / T.scene.h, fov = (asp < 1 ? 82 : 72) * Math.PI / 180;
  const vp = M.mul(M.persp(fov, asp, .06, reach + 260), view), inv = M.inv(vp);
  const planes = [0, 1, 2, 3].map(i => { const g = i & 1 ? -1 : 1, o = i >> 1, q = [0, 1, 2, 3].map(c => vp[c * 4 + 3] + g * vp[c * 4 + o]); return q; });
  const vis = [], all = [];
  total = 0;
  for (const c of sections.values()) for (const q of c.values()) {
    total++;
    const x = q.x * 16 - ex, y = q.s * 16 - ey, z = q.z * 16 - ez, d = Math.hypot(x + 8, z + 8);
    if (d > reach + 14) continue;
    q.ox = x; q.oy = y; q.oz = z; q.d = Math.hypot(x + 8, y + 8, z + 8);
    all.push(q);
    if (planes.every(m => m[0] * (m[0] > 0 ? x + 17 : x - 1) + m[1] * (m[1] > 0 ? y + 17 : y - 1) + m[2] * (m[2] > 0 ? z + 17 : z - 1) + m[3] > 0)) vis.push(q);
  }
  vis.sort((m, n) => m.d - n.d);
  drawn = vis.length;

  const radius = Math.min(Q.shadow > 1024 ? 100 : 64, reach);
  let sm = null;
  gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
  if (Q.shadow) {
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
      const cast = all.filter(q => q.g && Math.hypot(sm[0] * (q.ox + 8) + sm[4] * (q.oy + 8) + sm[8] * (q.oz + 8), sm[1] * (q.ox + 8) + sm[5] * (q.oy + 8) + sm[9] * (q.oz + 8)) < 1.25);
      S.shSolid.use().set('shadowMat', sm).set('tex', 0);
      for (const q of cast) if (q.k) { S.shSolid.set('origin', q.ox, q.oy, q.oz); drawGeo(q.g, 0, q.k); }
      S.shCut.use().set('shadowMat', sm).set('tex', 0);
      for (const q of cast) if (q.g.q > q.k) { S.shCut.set('origin', q.ox, q.oy, q.oz); drawGeo(q.g, q.k, q.g.q - q.k); }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    bindTex(1, T.shadow.depth);
  }
  const fogE = skyExp - buried * .0417, fogK = sub ? [reach, sub === 2 ? 1.6 : .055, fogE, 1] : [reach, sk[36], fogE, 0], wk = .12 + skyExp * sk[35] * .9;
  const fogC = sub === 2 ? [1.6, .4, .04] : sub ? [.02 * wk, .17 * wk, .24 * wk] : v3(21);
  const frame = q => {
    q.use().set('viewProj', vp).set('invViewProj', inv).set('time', (time + acc * 20) / 20 % 3600).set('wind', .8).set('camMod', mod(ex), ey, mod(ez)).set('sunDir', v3(0)).set('lightDir', v3(3)).set('sunCol', v3(6)).set('ambCol', v3(9)).set('skyTop', v3(12)).set('skyHor', v3(15)).set('glowCol', v3(18));
    q.set('braseiro', 0).set('fogCol', fogC).set('fog', fogK).set('tex', 0).set('mat', 4).set('wet', 0).set('minLight', .012).set('flash', 0).set('nl', 0);
    if (sm) q.set('shadowMap', 1).set('shadowMat', sm).set('shadowInfo', radius * 2 * .15 / Q.shadow, 1 / Q.shadow);
    return q;
  };
  T.scene.bind();
  gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.CULL_FACE);
  frame(S.solid).set('swayOn', 1).set('lavaLayer', lava);
  for (const q of vis) if (q.g && q.k) { S.solid.set('origin', q.ox, q.oy, q.oz); drawGeo(q.g, 0, q.k); }
  gl.disable(gl.CULL_FACE);
  frame(S.cut).set('swayOn', 1).set('lavaLayer', -1);
  for (const q of vis) if (q.g && q.g.q > q.k) { S.cut.set('origin', q.ox, q.oy, q.oz); drawGeo(q.g, q.k, q.g.q - q.k); }
  if (parts.length) {
    const b = new Float32Array(parts.length * 9);
    parts.forEach((p, i) => b.set([p.x - ex, p.y - ey, p.z - ez, p.s * Math.min(1, p.t * 4), p.u, p.v, p.l, 0, Math.max(skyExp, blockExp)], i * 9));
    gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
    gl.bufferData(gl.ARRAY_BUFFER, b, gl.DYNAMIC_DRAW);
    const su = v3(6), am = v3(9);
    S.dust.use().set('viewProj', vp).set('ax', r).set('ay', u).set('tex', 0).set('luz', [0, 1, 2].map(i => su[i] * .45 * skyExp + am[i] + blockExp * .5));
    gl.bindVertexArray(dustVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, parts.length);
  }
  gl.depthMask(false);
  gl.depthFunc(gl.LEQUAL);
  frame(S.sky).set('moonDir', -sk[0], -sk[1], -sk[2]).set('moonCol', v3(24)).set('cloudLit', v3(27)).set('cloudDark', v3(30)).set('stars', sk[33]).set('cover', .42).set('moonPhase', sk[37]).set('discs', .99965, sk[38], sk[34], 0);
  full();
  const wv = vis.filter(q => q.w);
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
    frame(S.water).set('swayOn', 1).set('sceneCol', 2).set('sceneDepth', 3).set('screen', T.scene.w, T.scene.h);
    for (const q of wv.reverse()) { S.water.set('origin', q.ox, q.oy, q.oz); drawGeo(q.w, 0, q.w.q); }
    gl.disable(gl.BLEND);
  }
  if (aim && shown) {
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    S.line.use().set('viewProj', vp).set('origin', aim[0] - ex, aim[1] - ey, aim[2] - ez).set('cor', 0, 0, 0, .55);
    gl.bindVertexArray(boxVao);
    gl.drawArrays(gl.LINES, 0, 24);
    gl.disable(gl.BLEND);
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
  const lit = Math.max(skyExp * (.12 + .88 * sk[35]), blockExp * .55), want = 1.7 - .98 * clamp(lit, 0, 1);
  exposure += (want - exposure) * (1 - Math.exp(-dt * 1.6));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  bindTex(2, T.scene.color);
  if (T.mips.length) bindTex(3, T.mips[0].color);
  S.fin.use().set('scene', 2).set('bloom', 3).set('exposure', exposure).set('bloomK', .1).set('time', time / 20 % 3600).set('hurt', 0).set('under', sub === 1 ? 1 : 0).set('portal', 0).set('heat', 0).set('sepia', 0).set('aspect', asp);
  full();
}

const lava = V.layerOf('lava');
let last = performance.now(), lightAt = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const real = (now - last) / 1000, dt = Math.min(.1, Math.max(.0001, real));
  last = now;
  if (!playing) return;
  fps += (1 / dt - fps) * .05;
  if (!open) {
    let s = V.state(1), n = 0;
    const cx = Math.floor(s[0]) >> 4, cz = Math.floor(s[2]) >> 4;
    for (let x = -1; x < 2; x++) for (let z = -1; z < 2; z++) if (sections.has(key(cx + x, cz + z))) n++;
    $('espera').querySelector('i').style.width = n / 9 * 100 + '%';
    if (n < 9) return;
    if (W.fresh) {
      W.home = [s[0], rise(), s[2]];
    }
    open = true;
    $('espera').classList.add('oculto');
    note(V.biome(Math.floor(s[0]), Math.floor(s[2])), touch ? '' : 'Clique para olhar em volta');
  }
  if (!paused) {
    acc += dt;
    let n = 0;
    while (acc >= .05) { acc -= .05; if (n++ < 5) tick(); }
  }
  const s = V.state(clamp(acc / .05, 0, 1)), ex = s[0], ey = s[1] + s[3], ez = s[2];
  const c = key(Math.floor(ex) >> 4, Math.floor(ez) >> 4);
  if (c !== lastC) { lastC = c; worker.postMessage({ t: 'vista', cx: Math.floor(ex) >> 4, cz: Math.floor(ez) >> 4, r: cfg.r }); }
  if (now > lightAt) {
    lightAt = now + 250;
    worker.postMessage({ t: 'luz', x: Math.floor(ex), y: Math.floor(ey), z: Math.floor(ez) });
    const t = time % 24000;
    ambience(light >> 12 < 4 ? 'amb_caverna' : t > 13000 && t < 23000 ? 'amb_noite' : 'amb_dia');
  }
  const a = yaw * Math.PI / 180, p = pitch * Math.PI / 180, h = V.aim(ex, ey, ez, -Math.sin(a) * Math.cos(p), -Math.sin(p), Math.cos(a) * Math.cos(p), W.mode === 'criar' ? 6.5 : 5);
  aim = h.length ? h : null;
  render(ex, ey, ez, s, dt);
  drawHud(s, dt);
}
try {
  texArray(0, i => V.pixels(i), halfTex);
  applyQuality();
  resize();
  for (const s of Object.values(S)) s.use();
} catch (e) { console.error(e); return fatal('Não foi possível preparar os gráficos: ' + e.message); }
gl.clearColor(0, 0, 0, 1);
if (!db) note('Sem gravação neste navegador', 'O mundo some ao fechar a página.');
await listWorlds();
// para testes automaticos: leitura do estado e atalhos que o jogador tambem alcanca pelos menus
window.VORTEX = { V, info: () => ({ open, pos: open || playing ? [...V.state(1)] : null, sections: sections.size, total, drawn, fps, life, aim: aim && [...aim], bar, mode: W && W.mode, err: gl.getError(), apart, db: !!db, light }), go: (x, y, z) => { V.place(x, y, z, yaw, pitch); }, look: (a, b) => { yaw = a; pitch = b; }, time: t => time = t, at: (x, y, z) => at(x, y, z).key };
requestAnimationFrame(loop);
})();
