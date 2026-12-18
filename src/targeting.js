'use strict';
// Mira/alvo (puro, determinístico, 2D em metros). Candidato: { id, pos:{x,y}, radius?, vel?:{x,y}, priority? }.
// Colisor: { type:'circle', x, y, r } | { type:'box', x, y, w, h } (x,y = canto mínimo). Direção: vetor {x,y} (herói/câmera).
// Valores PROVISÓRIOS (ajustar em playtest):
const DEFAULT_MAX_RANGE = 25;      // m, aquisição
const DEFAULT_FOV_DEG = 120;       // graus totais em torno da direção
const DEFAULT_LOSS_TIME = 1.5;     // s que o alvo é mantido após sair de visão/alcance/LOS
const DEFAULT_PROJECTILE_SPEED = 30; // m/s
const DEFAULT_PROJECTILE_RANGE = 40; // m

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const norm = (v, fb = { x: 1, y: 0 }) => { const l = Math.hypot(v.x, v.y); return l === 0 ? fb : { x: v.x / l, y: v.y / l }; };
// Ângulo assinado (rad, -PI..PI) de `facing` até `dir`.
function signedAngle(facing, dir) {
  return Math.atan2(facing.x * dir.y - facing.y * dir.x, facing.x * dir.x + facing.y * dir.y);
}

// Segmento a->b intersecta o colisor?
function segmentHits(a, b, c) {
  if (c.type === 'circle') {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / l2));
    return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y) <= c.r;
  }
  // caixa: slab method
  let t0 = 0, t1 = 1;
  const d = { x: b.x - a.x, y: b.y - a.y };
  for (const [o, dd, lo, hi] of [[a.x, d.x, c.x, c.x + c.w], [a.y, d.y, c.y, c.y + c.h]]) {
    if (dd === 0) { if (o < lo || o > hi) return false; continue; }
    let u0 = (lo - o) / dd, u1 = (hi - o) / dd;
    if (u0 > u1) [u0, u1] = [u1, u0];
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
    if (t0 > t1) return false;
  }
  return true;
}
const hasLineOfSight = (from, to, colliders = []) => !colliders.some((c) => segmentHits(from, to, c));

// Interceptação: menor t>0 com |p + v t - o| = s t. Retorna { point, time, dir } ou null.
function interceptPoint(origin, targetPos, targetVel, speed) {
  const v = targetVel || { x: 0, y: 0 };
  const px = targetPos.x - origin.x, py = targetPos.y - origin.y;
  const a = v.x * v.x + v.y * v.y - speed * speed;
  const b = 2 * (px * v.x + py * v.y);
  const c = px * px + py * py;
  let t = null;
  if (Math.abs(a) < 1e-9) { if (Math.abs(b) > 1e-9 && -c / b > 0) t = -c / b; }
  else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const s = Math.sqrt(disc);
      const cand = [(-b - s) / (2 * a), (-b + s) / (2 * a)].filter((x) => x > 0).sort((x, y) => x - y);
      if (cand.length) t = cand[0];
    }
  }
  if (c === 0) t = 0;
  if (t === null) return null;
  const point = { x: targetPos.x + v.x * t, y: targetPos.y + v.y * t };
  return { point, time: t, dir: norm({ x: point.x - origin.x, y: point.y - origin.y }) };
}

class TargetingManager {
  constructor(opts = {}) {
    this.maxRange = opts.maxRange ?? DEFAULT_MAX_RANGE;
    this.fov = ((opts.fovDeg ?? DEFAULT_FOV_DEG) * Math.PI) / 180;
    this.lossTime = opts.lossTime ?? DEFAULT_LOSS_TIME;
    this.projectileSpeed = opts.projectileSpeed ?? DEFAULT_PROJECTILE_SPEED; // 0/null = hitscan
    this.projectileRange = opts.projectileRange ?? DEFAULT_PROJECTILE_RANGE;
    this.colliders = opts.colliders || [];
    this.targetId = null;
    this.lostFor = 0;
    this._visible = [];
  }
  // Candidato é elegível? Retorna null (ok) ou motivo.
  _check(origin, facing, c) {
    const d = dist(origin, c.pos);
    if (d > this.maxRange) return 'fora_de_alcance';
    if (d > 0 && Math.abs(signedAngle(facing, norm({ x: c.pos.x - origin.x, y: c.pos.y - origin.y }))) > this.fov / 2) return 'fora_de_visao';
    if (!hasLineOfSight(origin, c.pos, this.colliders)) return 'bloqueado';
    return null;
  }
  // Ordenação por ângulo (esq->dir relativo à direção).
  _sorted(origin, facing, list) {
    return list.map((c) => ({ c, a: signedAngle(facing, norm({ x: c.pos.x - origin.x, y: c.pos.y - origin.y })) }))
      .sort((p, q) => p.a - q.a || p.c.id.localeCompare(q.c.id));
  }
  // Avalia tiro contra o alvo atual.
  _shot(origin, c) {
    const d = dist(origin, c.pos);
    const sp = this.projectileSpeed;
    if (!sp) return d <= this.projectileRange ? { aimDir: norm({ x: c.pos.x - origin.x, y: c.pos.y - origin.y }), canHit: true, reason: 'ok' }
      : { aimDir: norm({ x: c.pos.x - origin.x, y: c.pos.y - origin.y }), canHit: false, reason: 'fora_do_alcance_projetil' };
    const hit = interceptPoint(origin, c.pos, c.vel, sp);
    if (!hit) return { aimDir: norm({ x: c.pos.x - origin.x, y: c.pos.y - origin.y }), canHit: false, reason: 'sem_interceptacao' };
    if (dist(origin, hit.point) > this.projectileRange) return { aimDir: hit.dir, canHit: false, reason: 'fora_do_alcance_projetil', interceptPoint: hit.point, flightTime: hit.time };
    if (!hasLineOfSight(origin, hit.point, this.colliders)) return { aimDir: hit.dir, canHit: false, reason: 'bloqueado', interceptPoint: hit.point, flightTime: hit.time };
    return { aimDir: hit.dir, canHit: true, reason: 'ok', interceptPoint: hit.point, flightTime: hit.time };
  }
  // dt s; origin {x,y}; facing {x,y}; candidates [...]. Retorna { target, aimDir, canHit, reason }.
  update(dt, origin, facing, candidates = []) {
    const f = norm(facing);
    const byId = new Map(candidates.map((c) => [c.id, c]));
    const ok = candidates.filter((c) => !this._check(origin, f, c));
    this._visible = this._sorted(origin, f, ok).map((x) => x.c);
    let cur = this.targetId && byId.get(this.targetId);
    if (cur) {
      const why = this._check(origin, f, cur);
      if (!why) this.lostFor = 0;
      else {
        this.lostFor += dt;
        if (this.lostFor >= this.lossTime) { this.targetId = null; cur = null; this.lostFor = 0; }
        else return { target: cur, aimDir: norm({ x: cur.pos.x - origin.x, y: cur.pos.y - origin.y }), canHit: false, reason: why };
      }
    } else if (this.targetId) { this.lostFor += dt; if (this.lostFor >= this.lossTime) { this.targetId = null; this.lostFor = 0; } }
    if (!cur && !this.targetId) {
      // prioridade desc, depois menor ângulo, depois menor distância
      const best = this._sorted(origin, f, ok).sort((p, q) =>
        (q.c.priority || 0) - (p.c.priority || 0) || Math.abs(p.a) - Math.abs(q.a) || dist(origin, p.c.pos) - dist(origin, q.c.pos))[0];
      if (best) { this.targetId = best.c.id; cur = best.c; this.lostFor = 0; }
    }
    if (!cur) return { target: null, aimDir: f, canHit: false, reason: 'sem_alvo' };
    return { target: cur, ...this._shot(origin, cur) };
  }
  // Troca para o próximo (dir=1) ou anterior (dir=-1) alvo visível, ordenado por ângulo. Usa o último update.
  cycle(origin, facing, dir = 1) {
    const f = norm(facing);
    const list = this._sorted(origin, f, this._visible);
    if (!list.length) return null;
    let i = list.findIndex((x) => x.c.id === this.targetId);
    i = i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + (dir >= 0 ? 1 : -1) + list.length) % list.length;
    this.targetId = list[i].c.id; this.lostFor = 0;
    return list[i].c;
  }
  clear() { this.targetId = null; this.lostFor = 0; }
}

module.exports = { DEFAULT_MAX_RANGE, DEFAULT_FOV_DEG, DEFAULT_LOSS_TIME, DEFAULT_PROJECTILE_SPEED, DEFAULT_PROJECTILE_RANGE, signedAngle, segmentHits, hasLineOfSight, interceptPoint, TargetingManager };
