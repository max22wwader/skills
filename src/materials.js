'use strict';
// Materiais e reações ambientais (puro, determinístico, sem aleatoriedade). Elementos usam ids de data/elements.json.
// Parte: { id, material, hp, maxHp?, state, pos:{x,y,z?} (local), dependsOn?: idDaParte }. Objeto: { id, pos:{x,y,z?}, parts:[...] }.
// Estados: intacto | queimando | queimado | molhado | congelado | destruido.
// Valores PROVISÓRIOS (ajustar em playtest):
//   flammability 0..1 (ganho de calor); heatResistance 0..1 (reduz dano de fogo); waterResistance 0..1 (reduz absorção);
//   hardness 0..1; fragility 0..1 (dano extra por impacto/gelo); weight kg/unidade; conductivity 0..1 (relâmpago);
//   fuel s de queima; burnDps hp/s ao queimar; drop {item, perHp} (item de data/items.json; qtd = floor(maxHp/perHp)).
const MATERIALS = {
  madeira: { flammability: 0.6, heatResistance: 0.2, waterResistance: 0.3, hardness: 0.5, fragility: 0.3, weight: 40, conductivity: 0.1, fuel: 20, burnDps: 4, drop: { item: 'ITEM_MADEIRA_TEMPERADA', perHp: 25 } },
  folhagem: { flammability: 0.9, heatResistance: 0, waterResistance: 0.1, hardness: 0.05, fragility: 0.2, weight: 2, conductivity: 0.05, fuel: 6, burnDps: 8, drop: null },
  pedra: { flammability: 0, heatResistance: 0.9, waterResistance: 0.9, hardness: 0.9, fragility: 0.6, weight: 200, conductivity: 0.2, fuel: 0, burnDps: 0, drop: { item: 'ITEM_PEDRA', perHp: 30 } },
  metal: { flammability: 0, heatResistance: 0.8, waterResistance: 0.7, hardness: 1.0, fragility: 0.1, weight: 300, conductivity: 1.0, fuel: 0, burnDps: 0, drop: { item: 'ITEM_MINERIO_DE_FERRO', perHp: 40 } },
  terra: { flammability: 0, heatResistance: 0.7, waterResistance: 0.2, hardness: 0.3, fragility: 0.2, weight: 150, conductivity: 0.15, fuel: 0, burnDps: 0, drop: null },
  agua: { flammability: 0, heatResistance: 1, waterResistance: 0, hardness: 0, fragility: 0, weight: 100, conductivity: 0.8, fuel: 0, burnDps: 0, drop: null },
  gelo: { flammability: 0, heatResistance: 0, waterResistance: 1, hardness: 0.4, fragility: 0.8, weight: 90, conductivity: 0.3, fuel: 0, burnDps: 0, drop: null },
  vegetacao: { flammability: 0.8, heatResistance: 0.05, waterResistance: 0.1, hardness: 0.05, fragility: 0.3, weight: 1, conductivity: 0.1, fuel: 8, burnDps: 6, drop: { item: 'ITEM_ERVA_SOLAR', perHp: 10 } },
};
const STATES = ['intacto', 'queimando', 'queimado', 'molhado', 'congelado', 'destruido'];
const SPREAD_RADIUS = 4;          // m: alcance da propagação do fogo
const HEAT_EMIT = 0.5;            // calor/s emitido por parte queimando
const IGNITION_HEAT = 1;          // calor para acender
const HEAT_DECAY = 0.05;          // calor/s perdido sem fonte
const WET_RATE_RAIN = 0.1;        // umidade/s com chuva 1
const DRY_RATE = 0.02;            // umidade/s secando
const WET_STATE_MIN = 0.2;        // umidade para estado molhado
const EXTINGUISH_WETNESS = 0.5;   // umidade que apaga fogo
const WIND_SPREAD_GAIN = 1;       // +100% a favor do vento com força 1
const FIRE_DIRECT_HEAT = 1;       // calor por poder ao aplicar fogo
const WATER_WET = 1;              // umidade por poder
const ICE_FREEZE_POWER = 1;       // poder mínimo para congelar
const MELT_WETNESS = 0.6;         // umidade ao derreter
const ICE_MELT_DPS = 15;          // hp/s de parte de gelo sob fogo (por poder)
const EARTH_DAMAGE = 20;          // dano por poder
const LIGHTNING_DAMAGE = 10;      // dano por poder x condutividade
const LIGHTNING_IGNITE_FLAM = 0.5; // flammability mínima para relâmpago acender
const NATURE_HEAL = 15;           // hp por poder (madeira/folhagem/vegetação)
const FALL_DAMAGE = 0; // dependentes caem destruídos (hp zerado)

const mat = (p) => MATERIALS[p.material] || MATERIALS.terra;

function createObject({ id, pos, parts }) {
  return { id, pos: { x: pos.x, y: pos.y, z: pos.z || 0 }, parts: parts.map((p) => ({ wetness: 0, heat: 0, fuel: (MATERIALS[p.material] || {}).fuel || 0, state: 'intacto', maxHp: p.hp, pos: { x: 0, y: 0, z: 0 }, ...p })) };
}
const worldPos = (o, p) => ({ x: o.pos.x + (p.pos.x || 0), y: o.pos.y + (p.pos.y || 0), z: o.pos.z + (p.pos.z || 0) });
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

class EnvironmentalReactionManager {
  constructor() { this.objects = []; this.events = []; this.drops = []; }
  addObject(o) { const obj = o.parts && o.parts[0] && o.parts[0].wetness !== undefined ? o : createObject(o); this.objects.push(obj); return obj; }
  getPart(objId, partId) { const o = this.objects.find((x) => x.id === objId); return o && { o, p: o.parts.find((p) => p.id === partId) }; }
  _emit(type, o, p, extra) { const e = { type, objectId: o.id, partId: p.id, ...extra }; this.events.push(e); return e; }

  // Dano direto (type: 'fisico'|'fogo'|'gelo'|...). Destrói a parte em hp<=0.
  damagePart(o, p, amount, type) {
    if (p.state === 'destruido') return 0;
    const m = mat(p);
    let a = amount;
    if (type === 'fogo') a *= 1 - m.heatResistance;
    if (type === 'fisico' || type === 'terra') a *= 1 + m.fragility - m.hardness * 0.5;
    if (p.state === 'congelado' && type !== 'gelo') a *= 1 + m.fragility;
    a = Math.max(0, a);
    p.hp -= a;
    if (p.hp <= 0) this._destroy(o, p);
    return a;
  }
  _destroy(o, p) {
    if (p.state === 'destruido') return;
    p.hp = 0; p.state = 'destruido';
    const m = mat(p);
    this._emit('destroy', o, p);
    // recursos: só se não queimou por completo (parte queimada vira cinza)
    if (m.drop && p._wasBurning !== true) {
      const qty = Math.floor((p.maxHp || 0) / m.drop.perHp);
      if (qty > 0) { const d = { item: m.drop.item, qty, objectId: o.id, partId: p.id, pos: worldPos(o, p) }; this.drops.push(d); this._emit('drop', o, p, { item: d.item, qty }); }
    }
    for (const c of o.parts) if (c.dependsOn === p.id && c.state !== 'destruido') { this._emit('fall', o, c); this._destroy(o, c); }
  }
  ignite(o, p) {
    const m = mat(p);
    if (p.state === 'destruido' || p.state === 'queimando' || m.flammability <= 0 || m.fuel <= 0 || p.fuel <= 0) return false;
    p.state = 'queimando'; p.heat = 0; p._wasBurning = true;
    this._emit('ignite', o, p);
    return true;
  }
  extinguish(o, p, to = 'molhado') {
    if (p.state !== 'queimando') return false;
    p.state = to; this._emit('extinguish', o, p); return true;
  }
  // Aplica elemento. element: id de data/elements.json (ELEM_FIRE...). power 0..; partId opcional (senão todas as partes do objeto).
  applyElement(objId, element, power = 1, partId) {
    const o = this.objects.find((x) => x.id === objId);
    if (!o) return [];
    const start = this.events.length;
    for (const p of o.parts) {
      if (partId && p.id !== partId) continue;
      if (p.state === 'destruido') continue;
      const m = mat(p);
      switch (element) {
        case 'ELEM_FIRE':
          if (m === MATERIALS.gelo) { this.damagePart(o, p, ICE_MELT_DPS * power, 'fogo'); if (p.state !== 'destruido') this._emit('melt', o, p); break; }
          if (p.state === 'congelado') { p.state = 'molhado'; p.wetness = MELT_WETNESS; this._emit('melt', o, p); break; }
          p.heat += FIRE_DIRECT_HEAT * power * (0.5 + m.flammability) * (1 - p.wetness) * (m.flammability > 0 ? 1 : 0);
          if (p.heat >= IGNITION_HEAT) this.ignite(o, p);
          break;
        case 'ELEM_WATER':
          p.wetness = Math.min(1, p.wetness + WATER_WET * power * (1 - m.waterResistance));
          if (p.state === 'queimando') { if (p.wetness >= EXTINGUISH_WETNESS || power >= 1) this.extinguish(o, p); }
          else if (p.state === 'intacto' && p.wetness >= WET_STATE_MIN) p.state = 'molhado';
          break;
        case 'ELEM_ICE':
          if (power >= ICE_FREEZE_POWER * 0.5 && p.state !== 'queimado') {
            if (p.state === 'queimando') this.extinguish(o, p, 'intacto');
            p.state = 'congelado'; p.heat = 0; this._emit('freeze', o, p);
          }
          break;
        case 'ELEM_EARTH': this.damagePart(o, p, EARTH_DAMAGE * power, 'terra'); break;
        case 'ELEM_ELECTRIC': {
          const wet = 1 + p.wetness;
          this.damagePart(o, p, LIGHTNING_DAMAGE * power * m.conductivity * wet, 'eletrico');
          if (p.state !== 'destruido' && m.flammability >= LIGHTNING_IGNITE_FLAM && p.wetness < EXTINGUISH_WETNESS) this.ignite(o, p);
          break;
        }
        case 'ELEM_AIR': // vento forte: sopra chamas fracas/ aumenta calor nas vizinhas via tick; aqui dano leve em folhagem
          if (p.state === 'queimando' && p.fuel < 2 * power) this.extinguish(o, p, 'queimado');
          else if (m === MATERIALS.folhagem) this.damagePart(o, p, 2 * power, 'fisico');
          break;
        case 'ELEM_NATURE':
          if (m === MATERIALS.madeira || m === MATERIALS.folhagem || m === MATERIALS.vegetacao) p.hp = Math.min(p.maxHp, p.hp + NATURE_HEAL * power);
          break;
        default: break;
      }
    }
    return this.events.slice(start);
  }
  // ctx: { rain 0..1, wind:{x,y,strength} (direção unitária x,y), nearbyWater?:bool }
  tick(dt, ctx = {}) {
    const start = this.events.length;
    const rain = ctx.rain || 0;
    const burning = [];
    for (const o of this.objects) for (const p of o.parts) if (p.state === 'queimando') burning.push({ o, p, w: worldPos(o, p) });
    // propagação (calor ganho calculado antes de mutar estados desta passada)
    const gains = new Map();
    for (const b of burning) {
      for (const o of this.objects) for (const p of o.parts) {
        if (p === b.p || p.state === 'destruido' || p.state === 'queimando' || p.state === 'queimado') continue;
        const m = mat(p);
        if (m.flammability <= 0) continue;
        const d = dist3(b.w, worldPos(o, p));
        if (d > SPREAD_RADIUS) continue;
        let g = HEAT_EMIT * (1 - d / SPREAD_RADIUS) * m.flammability * (1 - p.wetness) * dt;
        if (p.state === 'congelado') g = 0;
        if (ctx.wind && ctx.wind.strength && d > 0) {
          const w = worldPos(o, p);
          const cos = ((w.x - b.w.x) * ctx.wind.x + (w.y - b.w.y) * ctx.wind.y) / Math.hypot(w.x - b.w.x, w.y - b.w.y || 1e-9);
          g *= 1 + WIND_SPREAD_GAIN * ctx.wind.strength * Math.max(-0.5, cos);
        }
        gains.set(p, (gains.get(p) || 0) + g);
      }
    }
    for (const [p, g] of gains) { p.heat += g; }
    for (const o of this.objects) {
      for (const p of o.parts) {
        if (p.state === 'destruido') continue;
        const m = mat(p);
        // umidade
        if (rain > 0) p.wetness = Math.min(1, p.wetness + WET_RATE_RAIN * rain * (1 - m.waterResistance) * dt);
        else if (p.state !== 'queimando') p.wetness = Math.max(0, p.wetness - DRY_RATE * dt);
        if (p.state === 'queimando') {
          if (rain > 0 && p.wetness >= EXTINGUISH_WETNESS) { this.extinguish(o, p); continue; }
          p.fuel -= dt;
          this.damagePart(o, p, m.burnDps * dt, 'fogo');
          if (p.state === 'destruido') continue;
          if (p.fuel <= 0) { p.fuel = 0; p.state = 'queimado'; this._emit('burned', o, p); }
        } else {
          if (p.heat >= IGNITION_HEAT) this.ignite(o, p);
          else if (!gains.has(p)) p.heat = Math.max(0, p.heat - HEAT_DECAY * dt);
          if (p.state === 'intacto' && p.wetness >= WET_STATE_MIN) p.state = 'molhado';
          else if (p.state === 'molhado' && p.wetness < 0.05) p.state = 'intacto';
        }
      }
    }
    return this.events.slice(start);
  }
}

module.exports = { MATERIALS, STATES, SPREAD_RADIUS, HEAT_EMIT, IGNITION_HEAT, EXTINGUISH_WETNESS, WET_RATE_RAIN, createObject, EnvironmentalReactionManager };
