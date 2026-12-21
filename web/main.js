// Interface do protótipo (navegador). Usa os mesmos módulos de src/ (combat, statuses, equipment, crafting).
(function () {
  const Combat = require('./combat'), St = require('./statuses'), Eq = require('./equipment'), Sm = require('./summons'), Enc = require('./encyclopedia'), Store = require('./storage'), Save = require('./save');
  const B = window.AETH_BUNDLE, t = B.tables, meta = B.meta;
  const asMap = (o) => new Map(Object.entries(o));
  const data = {
    maps: { items: asMap(t.items), relics: asMap(t.relics), spells: asMap(t.spells), monsters: asMap(t.monsters), elements: asMap(t.elements), recipes: asMap(t.recipes), factions: asMap(t.factions), currencies: asMap(t.currencies), deities: asMap(t.deities), quests: asMap(t.quests), endings: asMap(t.endings) },
    raw: {
      elements: { multiplier_scale: meta.multiplier_scale, matrix: meta.matrix, reactions: meta.reactions, reaction_window_seconds: meta.reaction_window_seconds, combat: meta.combat },
      spells: { categories: meta.spell_categories || [], mastery_grades: Object.keys(t.mastery_grades).sort().map((k) => t.mastery_grades[k]) },
      items: { weapon_classes: meta.weapon_classes }, factions: { reputation_scale: meta.reputation_scale }, recipes: { services: Object.keys(meta.services || {}).map((k) => meta.services[k]) },
    },
  };
  const $ = (id) => document.getElementById(id);
  const RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // Cores dos elementos vêm do banco; clareadas só o bastante para dar 3:1 sobre o fundo dos painéis (gráficos, WCAG AA).
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const lift = (h) => { if (!/^#[0-9a-f]{6}$/i.test(h || '')) return '#b3aca0'; let c = h, k = 0; while (lum(c) < 0.16 && k++ < 20) { c = '#' + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) + (255 - parseInt(c.slice(i, i + 2), 16)) * 0.12)).toString(16).padStart(2, '0')).join(''); } return c; };
  for (const e of Object.values(t.elements)) if (e.color) document.documentElement.style.setProperty('--e-' + e.id.replace('ELEM_', '').toLowerCase(), lift(e.color));
  const ename = (id) => (t.elements[id] || {}).name || id;
  const ecolor = (id) => `var(--e-${String(id).replace('ELEM_', '').toLowerCase()})`;
  const G = {
    physical: '<path d="M5 19 19 5M14 4h6v6M7 17l-3 3M6 14l4 4"/>', fire: '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-10z"/>',
    water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>', ice: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    electric: '<path d="M13 3 6 13h5l-1 8 8-11h-5z"/>', earth: '<path d="M3 19 9 8l4 7 3-5 5 9z"/>', air: '<path d="M3 8h11a3 3 0 1 0-3-3M3 13h16a3 3 0 1 1-3 3M3 18h8"/>',
    nature: '<path d="M5 19C5 10 11 5 20 4c0 9-5 15-14 15zM5 19 13 11"/>', light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    dark: '<path d="M19 14.5A8 8 0 0 1 9.5 5 8 8 0 1 0 19 14.5z"/>', spirit: '<path d="M12 3c-4 0-6 3-6 7v10l3-2 3 2 3-2 3 2V10c0-4-2-7-6-7zM9.5 10h.01M14.5 10h.01"/>',
    arcane: '<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z"/>', blood: '<path d="M12 3s5 5.5 5 10a5 5 0 0 1-10 0c0-4.5 5-10 5-10zM10 14a2 2 0 0 0 2 2"/>',
    sound: '<path d="M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>', time: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
    gravity: '<circle cx="12" cy="9" r="5"/><path d="M12 16v6M9 19l3 3 3-3"/>', crystal: '<path d="M12 2l6 7-6 13L6 9zM6 9h12M12 2v20"/>',
    dream: '<path d="M7 17a4 4 0 0 1 0-8 5 5 0 0 1 9.5-1A4 4 0 0 1 17 17zM9 21h.01M13 21h.01M17 21h.01"/>', void: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    astral: '<path d="m12 2 2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17l-5.9 3.2 1.2-6.6L2.5 9l6.6-.9z"/>',
  };
  const glyph = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${G[String(id).replace('ELEM_', '').toLowerCase()] || '<path d="M12 3l9 9-9 9-9-9z"/>'}</svg>`;
  const elHtml = (id) => `<span class="el" style="--c:${ecolor(id)}">${glyph(id)}${ename(id)}</span>`;
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const STN = { burn: 'Queimadura', wet: 'Molhado', freeze: 'Congelado', frozen: 'Congelado', slowed: 'Lento', bleeding: 'Sangrando', corrupted: 'Corrompido', blinded: 'Cego', mud_locked: 'Preso na lama', stealth: 'Furtivo' };
  const stname = (k) => STN[k] || k.replace(/_/g, ' ');
  const cap = (x) => { x = String(x).replace(/_/g, ' '); return x.charAt(0).toUpperCase() + x.slice(1); };
  // Efeitos visuais (Web Animations; sem canvas/WebGL). Com prefers-reduced-motion só aparecem textos estáticos.
  const stage = () => $('stage');
  const center = (el) => { const r = el.getBoundingClientRect(), s = stage().getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2 }; };
  const addFx = (el, ms) => { $('fx').appendChild(el); setTimeout(() => el.remove(), ms); return el; };
  function shake(sh) {
    const a = stage(); a.style.setProperty('--sh', String(sh || 0.2)); a.classList.remove('hit'); void a.offsetWidth; a.classList.add('hit');
    clearTimeout(shake.t); shake.t = setTimeout(() => a.classList.remove('hit'), RM ? 700 : 600);
  }
  function flashEl(el) { el.classList.remove('flash'); void el.offsetWidth; if (!RM) el.classList.add('flash'); }
  function floatText(text, color, who) {
    const c = center($(who === 'hero' ? 'hport' : 'fport')), d = document.createElement('div');
    d.className = 'rtxt'; d.textContent = text; d.style.color = color; d.style.left = stage().clientWidth / 2 + 'px'; d.style.top = Math.max(60, c.y + 30) + 'px'; d.style.maxWidth = '96%';
    addFx(d, 1700);
    if (d.animate && !RM) d.animate([{ opacity: 0, transform: 'translate(-50%,-30%) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-60%) scale(1.12)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%,-80%) scale(1)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-120%) scale(1)' }], { duration: 1600, easing: 'ease-out' });
    else setTimeout(() => d.remove(), 1400);
  }
  function dmgNum(txt, cls, who) {
    const c = center($(who === 'hero' ? 'hport' : 'fport')), d = document.createElement('div');
    d.className = 'dmg ' + (cls || ''); d.textContent = txt; d.style.left = c.x + (Math.random() * 50 - 25) + 'px'; d.style.top = c.y + 'px'; addFx(d, 1000);
    if (d.animate && !RM) d.animate([{ opacity: 0, transform: 'translate(-50%,-20%)' }, { opacity: 1, offset: 0.15 }, { opacity: 0, transform: 'translate(-50%,-170%)' }], { duration: 950, easing: 'ease-out' });
  }
  function burst(colors, n) {
    if (RM) return; const c = center($('fport'));
    for (let i = 0; i < n; i++) {
      const p = document.createElement('div'), a = (Math.PI * 2 * i) / n + Math.random() * 0.4, dist = 50 + Math.random() * 60, col = colors[i % colors.length];
      p.className = 'part'; p.style.left = c.x + 'px'; p.style.top = c.y + 'px'; p.style.background = col; p.style.boxShadow = `0 0 8px ${col}`; addFx(p, 800);
      if (p.animate) p.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * dist}px,${Math.sin(a) * dist}px) scale(.2)`, opacity: 0 }], { duration: 600 + Math.random() * 200, easing: 'cubic-bezier(.1,.7,.3,1)' });
    }
  }
  function castFx(color) {
    const hp = $('hport'); hp.classList.remove('casting'); void hp.offsetWidth; if (!RM) hp.classList.add('casting');
    if (RM) return;
    const a = center(hp), b = center($('fport')), ci = document.createElement('div');
    ci.className = 'circle'; ci.style.left = a.x + 'px'; ci.style.top = a.y + 'px';
    ci.innerHTML = `<svg viewBox="0 0 100 100" fill="none" stroke="${color}" stroke-width="2"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="36" stroke-dasharray="4 5"/><path d="M50 8 86 71H14zM50 92 14 29h72z" stroke-linejoin="round"/></svg>`; addFx(ci, 800);
    if (ci.animate) ci.animate([{ opacity: 0, transform: 'scale(.3) rotate(0)' }, { opacity: 1, transform: 'scale(1) rotate(60deg)', offset: 0.4 }, { opacity: 0, transform: 'scale(1.3) rotate(140deg)' }], { duration: 650, easing: 'ease-out' });
    const o = document.createElement('div'); o.className = 'orb'; o.style.left = a.x + 'px'; o.style.top = a.y + 'px'; o.style.background = color; o.style.boxShadow = `0 0 18px 6px ${color}`; addFx(o, 900);
    if (o.animate) o.animate([{ transform: 'translate(0,0) scale(.5)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${b.x - a.x}px,${b.y - a.y}px) scale(1)`, opacity: 1 }], { duration: 420, delay: 180, easing: 'ease-in', fill: 'both' });
  }
  const now = () => (performance.now() - T0) / 1000;
  const T0 = performance.now();
  let hero, mon, weaponId = '', heroDefeated = [], sta = 100;

  function newHero() {
    const mastery = {}; Object.keys(t.elements).forEach((e) => (mastery[e] = +$('mastery').value));
    const attrs = {}; ['strength', 'dexterity', 'vitality', 'intelligence', 'wisdom', 'spirit', 'luck', 'agility', 'resistance', 'perception'].forEach((a) => (attrs[a] = 99));
    hero = { pos: { x: 0, y: 0 }, defeated: heroDefeated, stats: { hp: 600, mana: 400, attack: 35, defense: 20, magic: 60, speed: 12 }, hp: 600, mana: 400, level: 99, attributes: attrs, mastery, cooldowns: {}, equipment: {}, deityReputation: {}, factionReputation: {} };
    Object.keys(t.deities).forEach((d) => (hero.deityReputation[d] = 'hostil'));
    if (weaponId) { const r = Eq.equip(data, hero, weaponId); if (!r.ok) log('Não foi possível equipar: ' + r.reason, 'bad'); }
  }
  function spawn() { mon = Combat.spawnMonster(data, $('monster').value); discoverId(mon.id); log('— ' + mon.name + ' aparece! —', 'dim'); render(); }
  function log(msg, cls, color) {
    const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = msg; if (color) d.style.color = color;
    const l = $('log'); l.appendChild(d); l.scrollTop = l.scrollHeight;
  }
  const fx = (r) => (r.effects || []).map((e) => e.type).join(', ');
  function report(who, what, r) {
    if (r.ok === false) return log(`${who}: ${what} falhou (${r.reason})`, 'bad');
    if (r.blocked || r.missed || r.outOfRange) return log(`${who}: ${what} sem efeito (${r.blocked || r.reason || 'fora de alcance'})`, 'bad');
    let s = `${who} usa ${what}: ${r.damage} de dano`;
    if (r.healed) s = `${who} usa ${what}: cura ${r.healed.map((h) => h.amount).join('/')}`;
    if (r.isCrit) s += ' CRÍTICO!';
    if (r.elementMultiplier !== undefined && r.elementMultiplier !== 1) s += r.elementMultiplier > 1 ? ' (fraqueza)' : r.elementMultiplier === 0 ? ' (imune)' : ' (resistência)';
    const m = r.elementMultiplier;
    log(s, r.isCrit ? 'crit' : m > 1 ? 'fraco' : m !== undefined && m < 1 ? 'resiste' : '');
    if (r.damage > 0) { dmgNum(String(r.damage), r.isCrit ? 'crit' : '', 'foe'); flashEl($('fport')); shake(r.isCrit ? 0.3 : 0.15); }
    if (r.healed) dmgNum('+' + r.healed.map((h) => h.amount).join('/'), 'heal', 'hero');
    if (r.reaction) {
      const v = r.reaction.vfx || {}, col = lift(v.color || '#ff9a5c');
      log(`   Reação: ${r.reaction.name}${fx(r) ? ' [' + fx(r) + ']' : ''}`, 'react', v.color);
      floatText(v.label || r.reaction.name, col, 'foe');
      burst([col, ...(r.reaction.elements || []).map((e) => `var(--e-${e.replace('ELEM_', '').toLowerCase()})`)], 18);
      shake(v.screen_shake || 0.2);
    }
    if (r.propagated && r.propagated.length) log(`   A reação se espalhou por ${r.propagated.length} inimigo(s)`, 'react');
    if (r.bleeding) log('   Alvo sangrando', 'react');
    if (r.summoned) log(`   Invocou ${r.summoned.created.length} sombra(s)${r.summoned.dismissed ? ' (dissipou a mais antiga)' : ''}`, 'react');
    if (r.teleport) log(r.teleport.ok ? '   Você se teletransportou' : `   Sem teletransporte (${r.teleport.reason})`, 'react');
    if (r.aoe && r.aoe.length) log(`   Atingiu mais ${r.aoe.length} inimigo(s) na área`, 'react');
  }
  function act(fn) { if (!mon || mon.hp <= 0) return log('Sem alvo vivo. Use "Reaparecer" para chamar outro monstro.', 'bad'); fn(); if (mon.hp <= 0 && !mon.recorded) { mon.recorded = true; log(`${mon.name} foi derrotado!`, 'morte'); Sm.recordDefeat(hero, mon.id); heroDefeated = hero.defeated; } render(); }
  function cast(id) { const sp = data.maps.spells.get(id); discoverId(sp.id); discoverId(sp.school); act(() => { castFx(ecolor(sp.school)); sta = Math.max(0, sta - 6); report('Você', sp.name, Combat.castSpell(data, hero, sp, mon, now(), { allies: [], nearby: [] })); }); }
  function melee() { act(() => { sta = Math.max(0, sta - 10); report('Você', 'ataque com arma', Combat.physicalAttack(data, hero, mon, { now: now() })); }); }

  function buildActions() {
    const box = $('actions'); box.innerHTML = '';
    const b = document.createElement('button'); b.id = 'attack'; b.innerHTML = `<span class="ic">${glyph('physical')}</span><span class="tx"><span class="n">Atacar com arma</span><span class="m">Sem custo</span></span>`; b.onclick = melee; box.appendChild(b);
    for (const sp of data.maps.spells.values()) {
      const x = document.createElement('button'); x.dataset.spell = sp.id; x.dataset.cat = sp.category || '';
      x.style.setProperty('--ec', ecolor(sp.school));
      x.innerHTML = `<span class="ic">${glyph(sp.school)}</span><span class="tx"><span class="n"></span><span class="m">${esc(ename(sp.school))} · ${sp.cost_type === 'hp_percent' ? Math.round(sp.cost * 100) + '% da vida' : sp.cost + ' mana'} · grau ${sp.grade}</span><span class="why" hidden></span></span><span class="cd"></span>`;
      x.querySelector('.n').textContent = sp.name;
      x.title = sp.description || ''; x.onclick = () => cast(sp.id); box.appendChild(x);
    }
    buildCats();
  }
  // Grimório: filtro por categoria de magia (só categorias que têm magias).
  let catSel = '';
  function buildCats() {
    const bar = $('cats'); bar.innerHTML = '';
    const used = new Set([...data.maps.spells.values()].map((s) => s.category));
    const add = (id, name) => {
      const b = document.createElement('button'); b.textContent = name; b.setAttribute('aria-pressed', String(catSel === id));
      b.onclick = () => { catSel = id; applyCat(); for (const x of bar.children) x.setAttribute('aria-pressed', String(x === b)); };
      bar.appendChild(b);
    };
    add('', 'Todas');
    for (const c of data.raw.spells.categories) if (used.has(c.id)) add(c.id, c.name);
    applyCat();
  }
  function applyCat() { for (const x of document.querySelectorAll('#actions button[data-spell]')) x.hidden = !!catSel && x.dataset.cat !== catSel; }
  const pctOf = (v, max) => Math.max(0, Math.min(100, (100 * v) / max));
  function setBar(p, v, max, low) {
    const pc = pctOf(v, max), f = $(p + 'b'), g = $(p + 'g'), w = $(p + 'bar');
    f.style.width = pc + '%'; if (g) g.style.width = pc + '%';
    if (w) { w.setAttribute('aria-valuemin', '0'); w.setAttribute('aria-valuemax', String(Math.round(max))); w.setAttribute('aria-valuenow', String(Math.max(0, Math.round(v)))); if (low) w.classList.toggle('low', pc > 0 && pc < 25); }
  }
  function render() {
    const n = now();
    $('hp').textContent = `${Math.max(0, Math.round(hero.hp))}/${hero.stats.hp}`; setBar('hp', hero.hp, hero.stats.hp, true);
    $('mp').textContent = `${Math.round(hero.mana)}/${hero.stats.mana}`; setBar('mp', hero.mana, hero.stats.mana);
    $('spv').textContent = `${Math.round(sta)}/100`; setBar('sp', sta, 100);
    $('mname').innerHTML = `${esc(mon.name)} <small>(nv ${mon.level})</small>`;
    const pri = (mon.elements && mon.elements.primary && mon.elements.primary[0]) || 'ELEM_PHYSICAL';
    $('fport').style.setProperty('--pc', ecolor(pri)); $('hport').style.setProperty('--pc', 'var(--mp)');
    $('fport').classList.toggle('dead', mon.hp <= 0); $('hport').classList.toggle('dead', hero.hp <= 0);
    $('mhp').textContent = `${Math.max(0, Math.round(mon.hp))}/${mon.stats.hp}`; setBar('mhp', mon.hp, mon.stats.hp, true);
    const e = mon.elements || {};
    const fl = (k, a) => `<div><span class="k">${k}</span>${(a || []).map(elHtml).join(' ') || '<span class="dim">nenhum</span>'}</div>`;
    $('mfacts').innerHTML = fl('Fraco a', e.weak_to) + fl('Resiste a', e.resistant_to) + fl('Imune a', e.immune_to);
    const tags = [];
    let top = null;
    for (const [el, at] of Object.entries(mon.auras || {})) if (n - at <= meta.reaction_window_seconds) {
      const rem = meta.reaction_window_seconds - (n - at); if (!top || rem > top.rem) top = { el, rem };
      tags.push(`<span class="chip aura" style="--c:${ecolor(el)}">${esc((t.elements[el] || {}).aura_name || 'Aura de ' + ename(el))} <b>${rem.toFixed(1)}s</b></span>`);
    }
    const fp = $('fport'); fp.classList.toggle('aura', !!top);
    if (top) {
      fp.style.setProperty('--ac', ecolor(top.el)); $('auraArc').style.strokeDashoffset = String(345.6 * (1 - top.rem / meta.reaction_window_seconds));
      $('auraLbl').style.setProperty('--ac', ecolor(top.el)); $('auraLbl').innerHTML = `${esc((t.elements[top.el] || {}).aura_name || 'Aura de ' + ename(top.el))}<b>${top.rem.toFixed(1)}s</b>`;
    } else $('auraLbl').textContent = 'Sem aura';
    const stChip = (ent, k) => { const s = St.getStatus(ent, k, n); return s ? `<span class="chip st">${stname(k)}${isFinite(s.until) && s.until - n < 600 ? ` <b>${Math.max(0, s.until - n).toFixed(1)}s</b>` : ''}</span>` : ''; };
    for (const k of Object.keys(mon.statuses || {})) tags.push(stChip(mon, k));
    $('mSt').innerHTML = tags.join('') || '<span class="vazio">Nenhuma aura ou estado ativo.</span>';
    $('heroSt').innerHTML = Object.keys(hero.statuses || {}).map((k) => stChip(hero, k)).join('') + Sm.active(hero, now()).map((s) => `<span class="chip">${s.name} ${Math.max(0, Math.round(s.hp))}/${s.maxHp} · ${Math.ceil(s.expiresAt - now())}s</span>`).join('');
    for (const x of document.querySelectorAll('#actions button[data-spell]')) {
      const sp = data.maps.spells.get(x.dataset.spell), cd = (hero.cooldowns[sp.id] || 0) - n;
      const sc = Combat.spellCost(data, sp, +$('mastery').value), cost = sc.type === 'mana' ? sc.amount : 0;
      const why = hero.hp <= 0 ? 'Você caiu' : +$('mastery').value < sp.grade ? `Requer domínio grau ${sp.grade}` : cd > 0 ? `Recarga: ${Math.ceil(cd)}s` : hero.mana < cost ? `Sem mana (faltam ${Math.ceil(cost - hero.mana)})` : '';
      x.disabled = !!why; x.querySelector('.cd').style.width = cd > 0 ? Math.min(100, (100 * cd) / (sp.cooldown_seconds || cd)) + '%' : '0';
      const w = x.querySelector('.why'); w.hidden = !why; if (w.textContent !== why) w.textContent = why;
    }
  }
  // Enciclopédia (alimentada pelo banco) e salvamento local. Descobertas: criaturas vistas, magias usadas, elementos usados.
  const enc = Enc.buildEncyclopedia({ maps: { ...data.maps }, raw: { elements: { matrix: meta.matrix, reactions: meta.reactions }, spells: { categories: meta.spell_categories || [] } } });
  let discovered = [], encSection = 'monsters';
  function discoverId(id) { if (Enc.discover(enc, discovered, id).added) renderEnc(); }
  function renderEnc() {
    const box = $('encList'); if (!box) return;
    const q = $('encQ').value;
    const list = q ? Enc.search(enc, q, discovered) : Enc.sectionEntries(enc, encSection, discovered);
    box.innerHTML = '';
    for (const e of list) {
      const d = document.createElement('details'); const s = document.createElement('summary');
      s.textContent = e.name; if (e.hidden) { d.className = 'oculto'; } else if (e.color) s.style.borderLeft = '5px solid ' + e.color;
      d.appendChild(s);
      if (!e.hidden) { const p = document.createElement('div'); p.className = 'dim'; p.textContent = [e.summary, ...Object.entries(e.details || {}).filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length)).map(([k, v]) => k.replace(/_/g, ' ') + ': ' + (Array.isArray(v) ? v.map((x) => (typeof x === 'object' ? JSON.stringify(x) : x)).join(', ') : typeof v === 'object' ? JSON.stringify(v) : v))].filter(Boolean).join('\n'); p.style.whiteSpace = 'pre-line'; d.appendChild(p); }
      box.appendChild(d);
    }
    if (!list.length) box.innerHTML = '<span class="vazio">Nada encontrado.</span>';
    $('encCount').textContent = `${discovered.length}/${enc.entries.length} descobertas`;
  }
  const adapter = (() => { try { const ls = window.localStorage; ls.setItem('aeth:t', '1'); ls.removeItem('aeth:t'); return { getItem: (k) => ls.getItem(k), setItem: (k, v) => ls.setItem(k, v), removeItem: (k) => ls.removeItem(k) }; } catch { return Store.memoryAdapter(); } })();
  const toState = () => { const st = Save.defaultState(data); st.survival.hp = Math.max(0, Math.round(hero.hp)); st.survival.dead = hero.hp <= 0; st.survival.mana = Math.round(hero.mana); st.survival.maxHp = hero.stats.hp; st.survival.maxMana = hero.stats.mana; st.defeated = (hero.defeated || []).slice(); st.cooldowns = { ...hero.cooldowns }; st.summons = JSON.parse(JSON.stringify(hero.summons || [])); st.discovered = discovered.slice(); st.position = { ...hero.pos }; return st; };
  function saveNow() { const r = Store.saveGame(adapter, 'web', toState(), data, { gameTime: now() }); $('saveMsg').textContent = r.ok ? 'Jogo salvo neste navegador.' : 'Não foi possível salvar (' + r.reason + ')'; log(r.ok ? 'Jogo salvo neste navegador.' : 'Não foi possível salvar (' + r.reason + ')', r.ok ? 'dim' : 'bad'); }
  function loadNow(text) {
    const r = text ? (() => { const i = Store.importSave(adapter, 'web', text, data); return i.ok ? Store.loadGame(adapter, 'web', data, { now: now() }) : i; })() : Store.loadGame(adapter, 'web', data, { now: now() });
    if (!r.ok) return log('Não foi possível carregar (' + r.reason + ')', 'bad');
    const s = r.state; hero.hp = Math.min(hero.stats.hp, s.survival.hp); hero.mana = Math.min(s.survival.mana, hero.stats.mana); hero.cooldowns = s.cooldowns; hero.summons = s.summons; hero.defeated = s.defeated; heroDefeated = s.defeated; discovered = s.discovered;
    log(r.recovered ? 'Carregado a partir da cópia de segurança.' : 'Jogo carregado.', 'dim'); renderEnc(); render();
  }
  // Abas
  function buildTabs() {
    const bar = $('tabs'), panels = [...document.querySelectorAll('[role=tabpanel]')], btns = [];
    const show = (i, focus) => { panels.forEach((p, j) => { p.hidden = i !== j; btns[j].setAttribute('aria-selected', String(i === j)); btns[j].tabIndex = i === j ? 0 : -1; }); if (focus) btns[i].focus(); };
    panels.forEach((p, i) => {
      const b = document.createElement('button'); b.id = 'tab-' + p.id; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', p.id); b.textContent = p.dataset.tab;
      b.onclick = () => show(i);
      b.onkeydown = (e) => { const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: panels.length - 1 }[e.key]; if (k === undefined) return; e.preventDefault(); show((k + panels.length) % panels.length, true); };
      p.setAttribute('aria-labelledby', b.id); p.removeAttribute('aria-label'); bar.appendChild(b); btns.push(b);
    });
    show(0);
  }
  const defState = () => Save.defaultState(data);
  const SLOTS = { main_hand: 'Mão principal', off_hand: 'Mão secundária', shield: 'Escudo', head: 'Cabeça', chest: 'Peito', back: 'Costas', feet: 'Pés', ring: 'Anel' };
  const TYPES = { material: 'Material', weapon: 'Arma', armor: 'Armadura', potion: 'Poção', food: 'Comida' };
  function buildInventory() {
    const inv = defState().inventory;
    $('invStats').innerHTML = `<span>Espaços <b>${inv.slots.length}/${inv.maxSlots}</b></span><span>Peso <b>0/${inv.maxWeight}</b></span><span>Cobre <b>0</b></span>`;
    $('bag').innerHTML = '<i></i>'.repeat(inv.maxSlots);
    const ty = $('invType'); ty.innerHTML = '<option value="">Todos</option>' + [...new Set([...data.maps.items.values()].map((i) => i.type))].map((k) => `<option value="${k}">${TYPES[k] || cap(k)}</option>`).join('');
    const draw = () => {
      const list = [...data.maps.items.values()].filter((i) => !ty.value || i.type === ty.value);
      $('invList').innerHTML = list.map((it) => `<div class="card rar-${esc(it.rarity)}"><h3>${esc(it.name)}</h3><div class="row"><span class="tag">${esc(cap(it.rarity))}</span><span>${TYPES[it.type] || cap(it.type)}</span><span>${it.value_copper || 0} de cobre</span></div><p>${esc(it.description || '')}</p>${it.slot === 'main_hand' ? `<button class="btn" data-equip="${esc(it.id)}">Equipar ${esc(it.name)}</button>` : ''}</div>`).join('') || '<span class="vazio">Nenhum item deste tipo.</span>';
      for (const b of $('invList').querySelectorAll('[data-equip]')) b.onclick = () => { $('weapon').value = b.dataset.equip; $('weapon').onchange(); log('Equipado: ' + b.textContent.replace('Equipar ', ''), 'dim'); };
    };
    ty.onchange = draw; draw();
  }
  function buildEquip() {
    const w = $('weapon2'); w.innerHTML = $('weapon').innerHTML; w.value = weaponId;
    w.onchange = () => { $('weapon').value = w.value; $('weapon').onchange(); };
  }
  function renderEquip() {
    const it = weaponId ? data.maps.items.get(weaponId) || data.maps.relics.get(weaponId) : null;
    $('weapon2').value = weaponId;
    $('eqStats').innerHTML = [['Vida', hero.stats.hp], ['Mana', hero.stats.mana], ['Ataque', hero.stats.attack], ['Defesa', hero.stats.defense], ['Magia', hero.stats.magic], ['Velocidade', hero.stats.speed]].map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('');
    $('eqSlots').innerHTML = Object.entries(SLOTS).map(([k, n]) => k === 'main_hand' && it
      ? `<div class="slot on"><div class="k">${n}</div><div class="v">${esc(it.name)}</div><div class="stats" style="font-size:13px">${it.stats && it.stats.attack ? `<span>Ataque <b>${it.stats.attack}</b></span>` : ''}${(it.elements || []).map(elHtml).join(' ')}</div></div>`
      : `<div class="slot"><div class="k">${n}</div><div class="v dim">Vazio</div></div>`).join('');
  }
  function buildGrimorio() {
    const sc = $('griSchool'), spells = [...data.maps.spells.values()], cats = new Map(data.raw.spells.categories.map((c) => [c.id, c.name]));
    sc.innerHTML = '<option value="">Todas</option>' + [...new Set(spells.map((s) => s.school))].map((e) => `<option value="${e}">${esc(ename(e))}</option>`).join('');
    const draw = () => {
      $('griList').innerHTML = spells.filter((s) => !sc.value || s.school === sc.value).map((s) => `<div class="card" style="--ec:${ecolor(s.school)}"><h3>${esc(s.name)}</h3><div class="row">${elHtml(s.school)}<span>${esc(cats.get(s.category) || '')}</span></div><div class="row"><span>${s.cost_type === 'hp_percent' ? Math.round(s.cost * 100) + '% da vida' : s.cost + ' mana'}</span><span>grau ${s.grade} <span class="pips" aria-hidden="true">${'●'.repeat(Math.min(7, s.grade))}${'○'.repeat(Math.max(0, 7 - s.grade))}</span></span><span>recarga ${s.cooldown_seconds}s</span></div><p>${esc(s.description || '')}</p></div>`).join('');
    };
    sc.onchange = draw; draw();
  }
  function buildQuests() {
    const st = defState(), stt = { available: ['Disponível', 'on'], locked: ['Bloqueada', ''], active: ['Em andamento', 'on'], completed: ['Concluída', ''] };
    $('misList').innerHTML = [...data.maps.quests.values()].map((q) => { const s = stt[st.quests.status[q.id]] || [cap(st.quests.status[q.id] || ''), ''];
      return `<details class="q"><summary><span class="t">${esc(q.name)}</span><span class="tag ${s[1]}">${s[0]}</span><span class="tag">Ato ${q.act}${q.type === 'main' ? ', principal' : ''}</span><span class="dim">nível ${q.level_range ? q.level_range.join(' a ') : '?'}</span></summary><div class="body">${esc(q.summary || '')}<ul>${(q.objectives || []).map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div></details>`; }).join('');
    const sc = data.raw.factions.reputation_scale, n = sc.length - 1;
    $('repList').innerHTML = [...data.maps.factions.values()].map((f) => { const i = st.reputation.factions[f.id] || 0;
      return `<div class="fac"><div><b>${esc(f.name)}</b><div class="dim" style="font-size:12.5px">${esc((f.leader || {}).name || '')}</div></div><div class="rep" role="meter" aria-label="Reputação com ${esc(f.name)}" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i}"><i style="width:${(100 * i) / n}%"></i></div><span>${esc(cap(sc[i]))}</span></div>`; }).join('')
      + '<h2 style="margin-top:16px">Divindades</h2>' + [...data.maps.deities.values()].map((d) => { const f = st.reputation.deities[d.id] || {}; return `<div class="fac"><div><b>${esc(d.name)}</b></div><span class="dim">${esc(d.domain || '')}</span><span>${f.noticed ? 'Notou você' : 'Não notou você'}</span></div>`; }).join('');
  }
  function init() {
    $('saveBtn').onclick = saveNow; $('loadBtn').onclick = () => loadNow();
    $('expBtn').onclick = () => { const e = Store.exportSave(adapter, 'web'); if (!e.ok) return log('Nada para exportar: salve primeiro.', 'bad'); $('ioText').value = e.text; $('saveMsg').textContent = 'Save exportado na caixa de texto.'; log('Save exportado na caixa de texto da aba Salvar.', 'dim'); };
    $('impBtn').onclick = () => { const t = $('ioText').value.trim(); if (t) loadNow(t); else log('Cole o texto do save na caixa.', 'bad'); };
    $('encSec').innerHTML = enc.sections.map((s) => `<option value="${s.id}">${s.title}</option>`).join(''); $('encSec').value = encSection;
    $('encSec').onchange = () => { encSection = $('encSec').value; $('encQ').value = ''; renderEnc(); }; $('encQ').oninput = renderEnc;
    for (let g = 1; g <= 7; g++) { const o = document.createElement('option'); o.value = g; o.textContent = `Grau ${g}`; $('mastery').appendChild(o); }
    $('mastery').value = 3;
    const w = $('weapon'); w.innerHTML = '<option value="">Sem arma</option>';
    for (const m of [data.maps.items, data.maps.relics]) for (const it of m.values()) if (it.slot === 'main_hand') w.insertAdjacentHTML('beforeend', `<option value="${it.id}">${it.name}</option>`);
    for (const m of data.maps.monsters.values()) $('monster').insertAdjacentHTML('beforeend', `<option value="${m.id}">${m.name} (nv ${m.level})</option>`);
    newHero(); buildActions(); spawn(); renderEnc(); buildTabs(); buildInventory(); buildEquip(); buildGrimorio(); buildQuests(); renderEquip();
    $('mastery').onchange = () => { const keep = { hp: hero.hp, mana: hero.mana }; newHero(); Object.assign(hero, keep); render(); };
    $('weapon').onchange = () => { weaponId = $('weapon').value; const keep = { hp: hero.hp, mana: hero.mana, cooldowns: hero.cooldowns }; newHero(); Object.assign(hero, keep); log(weaponId ? 'Arma: ' + $('weapon').selectedOptions[0].textContent : 'Sem arma', 'dim'); renderEquip(); render(); };
    $('monster').onchange = spawn; $('respawn').onclick = () => { sta = 100; newHero(); spawn(); };
    log('Escolha magias e arma. Combine elementos em até ' + meta.reaction_window_seconds + 's para provocar reações (ex.: Água + Gelo).', 'dim');
    // Relógio do jogo: 1x por segundo aplica regeneração/sangramento; o monstro contra-ataca a cada 3s.
    let last = now(), mTimer = 0;
    setInterval(() => {
      const n = now(), dt = n - last; last = n;
      St.tick(mon, n, dt); St.tick(hero, n, dt); hero.mana = Math.min(hero.stats.mana, hero.mana + 5 * dt); sta = Math.min(100, sta + 8 * dt);
      if (mon.hp > 0) for (const a of Sm.tickSummons(data, hero, mon, n)) log(`${a.summon.split('#')[0]} · sombra ataca: ${a.damage} de dano`, 'dim');
      if (mon.hp <= 0 && !mon.recorded) { mon.recorded = true; log(`${mon.name} foi derrotado!`, 'morte'); Sm.recordDefeat(hero, mon.id); heroDefeated = hero.defeated; }
      mTimer += dt;
      if (mTimer >= 3 && mon.hp > 0 && hero.hp > 0 && !St.isImmobilized(mon, n)) {
        const alvo = Sm.pickMonsterTarget(hero, n), dmg = Math.max(1, Math.round(mon.stats.attack - hero.stats.defense * 0.5));
        if (alvo.kind === 'summon') { mTimer = 0; const r = Sm.hitSummon(hero, alvo.id, dmg); log(`${mon.name} ataca uma sombra: ${dmg} de dano${r.dead ? ' (dissipada)' : ''}`, 'bad'); }
        else if (!St.isStealthed(hero, n)) {
          mTimer = 0; hero.hp -= dmg; log(`${mon.name} ataca: ${dmg} de dano`, 'bad'); dmgNum('-' + dmg, '', 'hero'); flashEl($('sec-heroi'));
          if (hero.hp <= 0) log('Você caiu! Use "Reaparecer".', 'bad');
        } else mTimer = 2; // herói furtivo: o monstro não o encontra, tenta de novo em 1 s
      }
      render();
    }, 500);
  }
  init();
})();
