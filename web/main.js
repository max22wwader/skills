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
  function cast(id) { const sp = data.maps.spells.get(id); discoverId(sp.id); discoverId(sp.school); act(() => report('Você', sp.name, Combat.castSpell(data, hero, sp, mon, now(), { allies: [], nearby: [] }))); }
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
  function saveNow() { const r = Store.saveGame(adapter, 'web', toState(), data, { gameTime: now() }); log(r.ok ? 'Jogo salvo neste navegador.' : 'Não foi possível salvar (' + r.reason + ')', r.ok ? 'dim' : 'bad'); }
  function loadNow(text) {
    const r = text ? (() => { const i = Store.importSave(adapter, 'web', text, data); return i.ok ? Store.loadGame(adapter, 'web', data, { now: now() }) : i; })() : Store.loadGame(adapter, 'web', data, { now: now() });
    if (!r.ok) return log('Não foi possível carregar (' + r.reason + ')', 'bad');
    const s = r.state; hero.hp = Math.min(hero.stats.hp, s.survival.hp); hero.mana = Math.min(s.survival.mana, hero.stats.mana); hero.cooldowns = s.cooldowns; hero.summons = s.summons; hero.defeated = s.defeated; heroDefeated = s.defeated; discovered = s.discovered;
    log(r.recovered ? 'Carregado a partir da cópia de segurança.' : 'Jogo carregado.', 'dim'); renderEnc(); render();
  }
  function init() {
    $('saveBtn').onclick = saveNow; $('loadBtn').onclick = () => loadNow();
    $('expBtn').onclick = () => { const e = Store.exportSave(adapter, 'web'); if (!e.ok) return log('Nada para exportar: salve primeiro.', 'bad'); $('ioText').value = e.text; log('Save exportado na caixa de texto abaixo.', 'dim'); };
    $('impBtn').onclick = () => { const t = $('ioText').value.trim(); if (t) loadNow(t); else log('Cole o texto do save na caixa.', 'bad'); };
    $('encSec').innerHTML = enc.sections.map((s) => `<option value="${s.id}">${s.title}</option>`).join(''); $('encSec').value = encSection;
    $('encSec').onchange = () => { encSection = $('encSec').value; $('encQ').value = ''; renderEnc(); }; $('encQ').oninput = renderEnc;
    for (let g = 1; g <= 7; g++) { const o = document.createElement('option'); o.value = g; o.textContent = `Grau ${g}`; $('mastery').appendChild(o); }
    $('mastery').value = 3;
    const w = $('weapon'); w.innerHTML = '<option value="">Sem arma</option>';
    for (const m of [data.maps.items, data.maps.relics]) for (const it of m.values()) if (it.slot === 'main_hand') w.insertAdjacentHTML('beforeend', `<option value="${it.id}">${it.name}</option>`);
    for (const m of data.maps.monsters.values()) $('monster').insertAdjacentHTML('beforeend', `<option value="${m.id}">${m.name} (nv ${m.level})</option>`);
    newHero(); buildActions(); spawn(); renderEnc();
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
