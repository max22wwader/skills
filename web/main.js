// Interface do protótipo (navegador). Usa os mesmos módulos de src/ (combat, statuses, equipment, crafting).
(function () {
  const Combat = require('./combat'), St = require('./statuses'), Eq = require('./equipment'), Sm = require('./summons');
  const B = window.AETH_BUNDLE, t = B.tables, meta = B.meta;
  const asMap = (o) => new Map(Object.entries(o));
  const data = {
    maps: { items: asMap(t.items), relics: asMap(t.relics), spells: asMap(t.spells), monsters: asMap(t.monsters), elements: asMap(t.elements), recipes: asMap(t.recipes), factions: asMap(t.factions) },
    raw: {
      elements: { multiplier_scale: meta.multiplier_scale, matrix: meta.matrix, reactions: meta.reactions, reaction_window_seconds: meta.reaction_window_seconds, combat: meta.combat },
      spells: { categories: meta.spell_categories || [], mastery_grades: Object.keys(t.mastery_grades).sort().map((k) => t.mastery_grades[k]) },
      items: { weapon_classes: meta.weapon_classes }, factions: { reputation_scale: meta.reputation_scale },
    },
  };
  const $ = (id) => document.getElementById(id);
  const ename = (id) => (t.elements[id] || {}).name || id;
  const ecolor = (id) => `var(--e-${String(id).replace('ELEM_', '').toLowerCase()})`;
  const elHtml = (id) => `<span class="el" style="--c:${ecolor(id)}">${ename(id)}</span>`;
  const STN = { burn: 'Queimadura', wet: 'Molhado', freeze: 'Congelado', frozen: 'Congelado', slowed: 'Lento', bleeding: 'Sangrando', corrupted: 'Corrompido', blinded: 'Cego', mud_locked: 'Preso na lama', stealth: 'Furtivo' };
  const stname = (k) => STN[k] || k.replace(/_/g, ' ');
  function shake() { const a = $('alvo'); a.classList.remove('hit'); void a.offsetWidth; a.classList.add('hit'); }
  const now = () => (performance.now() - T0) / 1000;
  const T0 = performance.now();
  let hero, mon, weaponId = '', heroDefeated = [];

  function newHero() {
    const mastery = {}; Object.keys(t.elements).forEach((e) => (mastery[e] = +$('mastery').value));
    const attrs = {}; ['strength', 'dexterity', 'vitality', 'intelligence', 'wisdom', 'spirit', 'luck', 'agility', 'endurance', 'charisma'].forEach((a) => (attrs[a] = 99));
    hero = { pos: { x: 0, y: 0 }, defeated: heroDefeated, stats: { hp: 600, mana: 400, attack: 35, defense: 20, magic: 60, speed: 12 }, hp: 600, mana: 400, level: 99, attributes: attrs, mastery, cooldowns: {}, equipment: {}, deityReputation: {}, factionReputation: {} };
    Object.keys(t.deities).forEach((d) => (hero.deityReputation[d] = 'hostil'));
    if (weaponId) { const r = Eq.equip(data, hero, weaponId); if (!r.ok) log('Não foi possível equipar: ' + r.reason, 'bad'); }
  }
  function spawn() { mon = Combat.spawnMonster(data, $('monster').value); log('— ' + mon.name + ' aparece! —', 'dim'); render(); }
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
    if (r.damage > 0) shake();
    if (r.reaction) {
      const v = r.reaction.vfx || {};
      log(`   Reação: ${r.reaction.name}${fx(r) ? ' [' + fx(r) + ']' : ''}`, 'react', v.color);
      if (v.screen_shake) { const a = $('alvo'); a.style.setProperty('--sh', String(v.screen_shake)); shake(); }
    }
    if (r.propagated && r.propagated.length) log(`   A reação se espalhou por ${r.propagated.length} inimigo(s)`, 'react');
    if (r.bleeding) log('   Alvo sangrando', 'react');
    if (r.summoned) log(`   Invocou ${r.summoned.created.length} sombra(s)${r.summoned.dismissed ? ' (dissipou a mais antiga)' : ''}`, 'react');
    if (r.teleport) log(r.teleport.ok ? '   Você se teletransportou' : `   Sem teletransporte (${r.teleport.reason})`, 'react');
    if (r.aoe && r.aoe.length) log(`   Atingiu mais ${r.aoe.length} inimigo(s) na área`, 'react');
  }
  function act(fn) { if (!mon || mon.hp <= 0) return log('Sem alvo vivo. Use "Reaparecer" para chamar outro monstro.', 'bad'); fn(); if (mon.hp <= 0 && !mon.recorded) { mon.recorded = true; log(`${mon.name} foi derrotado!`, 'morte'); Sm.recordDefeat(hero, mon.id); heroDefeated = hero.defeated; } render(); }
  function cast(id) { const sp = data.maps.spells.get(id); act(() => report('Você', sp.name, Combat.castSpell(data, hero, sp, mon, now(), { allies: [], nearby: [] }))); }
  function melee() { act(() => report('Você', 'ataque com arma', Combat.physicalAttack(data, hero, mon, { now: now() }))); }

  function buildActions() {
    const box = $('actions'); box.innerHTML = '';
    const b = document.createElement('button'); b.id = 'attack'; b.innerHTML = '<span class="n">Atacar com arma</span><span class="m">Sem custo</span>'; b.onclick = melee; box.appendChild(b);
    for (const sp of data.maps.spells.values()) {
      const x = document.createElement('button'); x.dataset.spell = sp.id; x.dataset.cat = sp.category || '';
      x.style.setProperty('--ec', ecolor(sp.school));
      x.innerHTML = `<span class="n"></span><span class="m">${elHtml(sp.school)} · ${sp.cost_type === 'hp_percent' ? Math.round(sp.cost * 100) + '% da vida' : sp.cost + ' mana'} · grau ${sp.grade}</span><span class="why" hidden></span>`;
      x.firstChild.textContent = sp.name;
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
  const bar = (id, v, max) => ($(id).style.width = Math.max(0, Math.min(100, (100 * v) / max)) + '%');
  function render() {
    const n = now();
    $('hp').textContent = `${Math.max(0, Math.round(hero.hp))}/${hero.stats.hp}`; bar('hpb', hero.hp, hero.stats.hp);
    $('mp').textContent = `${Math.round(hero.mana)}/${hero.stats.mana}`; bar('mpb', hero.mana, hero.stats.mana);
    $('mname').textContent = `${mon.name} (nv ${mon.level})`;
    $('mhp').textContent = `${Math.max(0, Math.round(mon.hp))}/${mon.stats.hp}`; bar('mhpb', mon.hp, mon.stats.hp);
    const e = mon.elements || {};
    const fl = (k, a) => `<div><span class="k">${k}</span>${(a || []).map(elHtml).join(' ') || '<span class="dim">nenhum</span>'}</div>`;
    $('mfacts').innerHTML = fl('Fraco a', e.weak_to) + fl('Resiste a', e.resistant_to) + fl('Imune a', e.immune_to);
    const tags = [];
    for (const [el, at] of Object.entries(mon.auras || {})) if (n - at <= meta.reaction_window_seconds) tags.push(`<span class="chip aura" style="--c:${ecolor(el)}">Aura de ${ename(el)} <b>${(meta.reaction_window_seconds - (n - at)).toFixed(1)}s</b></span>`);
    const stChip = (ent, k) => { const s = St.getStatus(ent, k, n); return s ? `<span class="chip st">${stname(k)}${isFinite(s.until) && s.until - n < 600 ? ` <b>${Math.max(0, s.until - n).toFixed(1)}s</b>` : ''}</span>` : ''; };
    for (const k of Object.keys(mon.statuses || {})) tags.push(stChip(mon, k));
    $('mSt').innerHTML = tags.join('') || '<span class="vazio">Nenhuma aura ou estado ativo.</span>';
    $('heroSt').innerHTML = Object.keys(hero.statuses || {}).map((k) => stChip(hero, k)).join('') + Sm.active(hero, now()).map((s) => `<span class="chip">${s.name} ${Math.max(0, Math.round(s.hp))}/${s.maxHp} · ${Math.ceil(s.expiresAt - now())}s</span>`).join('');
    for (const x of document.querySelectorAll('#actions button[data-spell]')) {
      const sp = data.maps.spells.get(x.dataset.spell), cd = (hero.cooldowns[sp.id] || 0) - n;
      const sc = Combat.spellCost(data, sp, +$('mastery').value), cost = sc.type === 'mana' ? sc.amount : 0;
      const why = hero.hp <= 0 ? 'Você caiu' : +$('mastery').value < sp.grade ? `Requer domínio grau ${sp.grade}` : cd > 0 ? `Recarga: ${Math.ceil(cd)}s` : hero.mana < cost ? `Sem mana (faltam ${Math.ceil(cost - hero.mana)})` : '';
      x.disabled = !!why;
      const w = x.querySelector('.why'); w.hidden = !why; if (w.textContent !== why) w.textContent = why;
    }
  }
  function init() {
    for (let g = 1; g <= 7; g++) { const o = document.createElement('option'); o.value = g; o.textContent = `Grau ${g}`; $('mastery').appendChild(o); }
    $('mastery').value = 3;
    const w = $('weapon'); w.innerHTML = '<option value="">Sem arma</option>';
    for (const m of [data.maps.items, data.maps.relics]) for (const it of m.values()) if (it.slot === 'main_hand') w.insertAdjacentHTML('beforeend', `<option value="${it.id}">${it.name}</option>`);
    for (const m of data.maps.monsters.values()) $('monster').insertAdjacentHTML('beforeend', `<option value="${m.id}">${m.name} (nv ${m.level})</option>`);
    newHero(); buildActions(); spawn();
    $('mastery').onchange = () => { const keep = { hp: hero.hp, mana: hero.mana }; newHero(); Object.assign(hero, keep); render(); };
    $('weapon').onchange = () => { weaponId = $('weapon').value; const keep = { hp: hero.hp, mana: hero.mana, cooldowns: hero.cooldowns }; newHero(); Object.assign(hero, keep); log(weaponId ? 'Arma: ' + $('weapon').selectedOptions[0].textContent : 'Sem arma', 'dim'); render(); };
    $('monster').onchange = spawn; $('respawn').onclick = () => { newHero(); spawn(); };
    log('Escolha magias e arma. Combine elementos em até ' + meta.reaction_window_seconds + 's para provocar reações (ex.: Água + Gelo).', 'dim');
    // Relógio do jogo: 1x por segundo aplica regeneração/sangramento; o monstro contra-ataca a cada 3s.
    let last = now(), mTimer = 0;
    setInterval(() => {
      const n = now(), dt = n - last; last = n;
      St.tick(mon, n, dt); St.tick(hero, n, dt); hero.mana = Math.min(hero.stats.mana, hero.mana + 5 * dt);
      if (mon.hp > 0) for (const a of Sm.tickSummons(data, hero, mon, n)) log(`${a.summon.split('#')[0]} · sombra ataca: ${a.damage} de dano`, 'dim');
      if (mon.hp <= 0 && !mon.recorded) { mon.recorded = true; log(`${mon.name} foi derrotado!`, 'morte'); Sm.recordDefeat(hero, mon.id); heroDefeated = hero.defeated; }
      mTimer += dt;
      if (mTimer >= 3 && mon.hp > 0 && hero.hp > 0 && !St.isImmobilized(mon, n)) {
        const alvo = Sm.pickMonsterTarget(hero, n), dmg = Math.max(1, Math.round(mon.stats.attack - hero.stats.defense * 0.5));
        if (alvo.kind === 'summon') { mTimer = 0; const r = Sm.hitSummon(hero, alvo.id, dmg); log(`${mon.name} ataca uma sombra: ${dmg} de dano${r.dead ? ' (dissipada)' : ''}`, 'bad'); }
        else if (!St.isStealthed(hero, n)) {
          mTimer = 0; hero.hp -= dmg; log(`${mon.name} ataca: ${dmg} de dano`, 'bad');
          if (hero.hp <= 0) log('Você caiu! Use "Reaparecer".', 'bad');
        } else mTimer = 2; // herói furtivo: o monstro não o encontra, tenta de novo em 1 s
      }
      render();
    }, 500);
  }
  init();
})();
