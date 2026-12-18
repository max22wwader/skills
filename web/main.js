// Interface do protótipo (navegador). Usa os mesmos módulos de src/ (combat, statuses, equipment, crafting).
(function () {
  const Combat = require('./combat'), St = require('./statuses'), Eq = require('./equipment');
  const B = window.AETH_BUNDLE, t = B.tables, meta = B.meta;
  const asMap = (o) => new Map(Object.entries(o));
  const data = {
    maps: { items: asMap(t.items), relics: asMap(t.relics), spells: asMap(t.spells), monsters: asMap(t.monsters), elements: asMap(t.elements), recipes: asMap(t.recipes), factions: asMap(t.factions) },
    raw: {
      elements: { multiplier_scale: meta.multiplier_scale, matrix: meta.matrix, reactions: meta.reactions, reaction_window_seconds: meta.reaction_window_seconds, combat: meta.combat },
      spells: { mastery_grades: Object.keys(t.mastery_grades).sort().map((k) => t.mastery_grades[k]) },
      items: { weapon_classes: meta.weapon_classes }, factions: { reputation_scale: meta.reputation_scale },
    },
  };
  const $ = (id) => document.getElementById(id);
  const ename = (id) => (t.elements[id] || {}).name || id;
  const now = () => (performance.now() - T0) / 1000;
  const T0 = performance.now();
  let hero, mon, weaponId = '';

  function newHero() {
    const mastery = {}; Object.keys(t.elements).forEach((e) => (mastery[e] = +$('mastery').value));
    const attrs = {}; ['strength', 'dexterity', 'vitality', 'intelligence', 'wisdom', 'spirit', 'luck', 'agility', 'endurance', 'charisma'].forEach((a) => (attrs[a] = 99));
    hero = { stats: { hp: 600, mana: 400, attack: 35, defense: 20, magic: 60, speed: 12 }, hp: 600, mana: 400, level: 99, attributes: attrs, mastery, cooldowns: {}, equipment: {}, deityReputation: {}, factionReputation: {} };
    Object.keys(t.deities).forEach((d) => (hero.deityReputation[d] = 'hostil'));
    if (weaponId) { const r = Eq.equip(data, hero, weaponId); if (!r.ok) log('Não foi possível equipar: ' + r.reason, 'bad'); }
  }
  function spawn() { mon = Combat.spawnMonster(data, $('monster').value); log('— ' + mon.name + ' aparece! —', 'dim'); render(); }
  function log(msg, cls) {
    const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = msg;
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
    log(s, r.isCrit ? 'crit' : '');
    if (r.reaction) log(`   Reação: ${r.reaction.name}${fx(r) ? ' [' + fx(r) + ']' : ''}`, 'react');
    if (r.bleeding) log('   Alvo sangrando', 'react');
  }
  function act(fn) { if (!mon || mon.hp <= 0) return log('Sem alvo vivo. Use "Reaparecer".', 'bad'); fn(); if (mon.hp <= 0) log(`${mon.name} foi derrotado!`, 'crit'); render(); }
  function cast(id) { const sp = data.maps.spells.get(id); act(() => report('Você', sp.name, Combat.castSpell(data, hero, sp, mon, now(), { allies: [], nearby: [] }))); }
  function melee() { act(() => report('Você', 'ataque com arma', Combat.physicalAttack(data, hero, mon, { now: now() }))); }

  function buildActions() {
    const box = $('actions'); box.innerHTML = '';
    const b = document.createElement('button'); b.textContent = 'Atacar (arma)'; b.onclick = melee; box.appendChild(b);
    for (const sp of data.maps.spells.values()) {
      const x = document.createElement('button'); x.dataset.spell = sp.id;
      x.textContent = `${sp.name} (${ename(sp.school)}, ${sp.cost_type === 'hp_percent' ? Math.round(sp.cost * 100) + '% HP' : sp.cost + ' mana'})`;
      x.title = sp.description || ''; x.onclick = () => cast(sp.id); box.appendChild(x);
    }
  }
  const bar = (id, v, max) => ($(id).style.width = Math.max(0, Math.min(100, (100 * v) / max)) + '%');
  function render() {
    const n = now();
    $('hp').textContent = `${Math.max(0, Math.round(hero.hp))}/${hero.stats.hp}`; bar('hpb', hero.hp, hero.stats.hp);
    $('mp').textContent = `${Math.round(hero.mana)}/${hero.stats.mana}`; bar('mpb', hero.mana, hero.stats.mana);
    $('mname').textContent = `${mon.name} (nv ${mon.level})`;
    $('mhp').textContent = `${Math.max(0, Math.round(mon.hp))}/${mon.stats.hp}`; bar('mhpb', mon.hp, mon.stats.hp);
    const e = mon.elements || {};
    $('mfacts').textContent = `Fraco: ${(e.weak_to || []).map(ename).join(', ') || '—'} | Resiste: ${(e.resistant_to || []).map(ename).join(', ') || '—'} | Imune: ${(e.immune_to || []).map(ename).join(', ') || '—'}`;
    const tags = [];
    for (const [el, at] of Object.entries(mon.auras || {})) if (n - at <= meta.reaction_window_seconds) tags.push(`Aura ${ename(el)} (${(meta.reaction_window_seconds - (n - at)).toFixed(1)}s)`);
    for (const k of Object.keys(mon.statuses || {})) if (St.getStatus(mon, k, n)) tags.push(k);
    $('mSt').innerHTML = tags.map((x) => `<span class="tag">${x}</span>`).join('');
    $('heroSt').textContent = Object.keys(hero.statuses || {}).filter((k) => St.getStatus(hero, k, n)).join(', ');
    for (const x of document.querySelectorAll('#actions button[data-spell]')) {
      const sp = data.maps.spells.get(x.dataset.spell), cd = (hero.cooldowns[sp.id] || 0) - n;
      x.disabled = (+$('mastery').value < sp.grade) || cd > 0 || hero.hp <= 0;
      x.style.opacity = ''; if (cd > 0) x.textContent = x.textContent.replace(/ \[\d+s\]$/, '') + ` [${Math.ceil(cd)}s]`; else x.textContent = x.textContent.replace(/ \[\d+s\]$/, '');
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
      mTimer += dt;
      if (mTimer >= 3 && mon.hp > 0 && hero.hp > 0 && !St.isImmobilized(mon, n)) {
        mTimer = 0; const dmg = Math.max(1, Math.round(mon.stats.attack - hero.stats.defense * 0.5));
        hero.hp -= dmg; log(`${mon.name} ataca: ${dmg} de dano`, 'bad');
        if (hero.hp <= 0) log('Você caiu! Use "Reaparecer".', 'bad');
      }
      render();
    }, 500);
  }
  init();
})();
