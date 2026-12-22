// Padrões de dano por ataque dos monstros, lidos do código ao vivo (AIT, ED, updEnemies).
// Grava docs/registro/DANOS.md. Uso: node scripts/registro/danos.js
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const FAM = {
  lungeAI: 'Bote dirigido. Dano só por contato durante o bote.',
  chargeAI: 'Investida: telegrafa, avança e atordoa ao bater. Dano de contato durante a carga é `cdmg`; atordoado não causa dano.',
  recuoAI: 'Recua e depois dá o bote. Dano só por contato.',
  esporoAI: 'Solta 8 esporos em anel, projéteis de dano 1.',
  cuspeAI: 'Cuspe venenoso em projétil de dano 1, alternado com saltos.',
  impAI: 'Lança 2 projéteis de dano 1 após conjurar e teleporta para perto do jogador.',
  treantAI: 'Invoca raízes no jogador (2, ou 3 no andar 3+). A 1ª raiz dá dano 1 após 0,9 s; a 2ª e a 3ª, após 1,05 s e 1,2 s. Raio de acerto 24 px.',
  fleeAI: 'Foge do jogador. Sem ataque.',
};
// Alcance (px) e recarga (s) lidos do código de cada IA própria: d<N e rr(a,b) em atk.
const ALC = {
  cultista: '190 px / 1,5–2,2 s (÷ (1+0,1·(andar−1)))', esqueleto: '190 px / 1,5–2,2 s (÷ (1+0,1·(andar−1)))',
  esqueleto_pantano: '190 px / 1,5–2,2 s (÷ (1+0,1·(andar−1)))', esqueleto_gelo: '190 px / 1,5–2,2 s (÷ (1+0,1·(andar−1)))',
  golem: '54 px (ativa o golpe) / 1,8–2,6 s', urso: '54 px (ativa o golpe) / 1,8–2,6 s',
  golem_fogo: '54 px (ativa o golpe) / 1,8–2,6 s', golem_gelo: '54 px (ativa o golpe) / 1,8–2,6 s',
  cogu_esporo: '72 px / 3–4 s', diabrete: '- / 2,2–3,2 s', elemental_gelo: '- / 2,2–3,2 s',
  treant: '- / 2,4–3,2 s',
  ra_toxica: '130 px (cuspe) / 2,2–3 s',
};
const TIPO = {
  rata: 'Bote rápido (lunge). Dano só por contato.',
  cultista: 'Projéteis de dano 1 em leque: 1 projétil; 3 a partir do andar 2.',
  esqueleto: 'Projéteis de dano 1 em leque: 1 projétil; 3 a partir do andar 2.',
  esqueleto_pantano: 'Projéteis de dano 1 em leque: 1 projétil; 3 a partir do andar 2.',
  esqueleto_gelo: 'Projéteis de dano 1 em leque: 1 projétil; 3 a partir do andar 2.',
  ra_toxica: 'Cuspe a até 130 px: telegrafa 0,45 s e dispara 1 projétil de dano 1 (110 px/s, dura 2 s). Entre os cuspes, salta com alcance de 110 px.',
  golem: 'Onda de impacto após telegrafia de 0,7 s, raio 45 px, dano 2 no jogador.',
  urso: 'Onda de impacto após telegrafia de 0,7 s, raio 45 px, dano 2 no jogador.',
  golem_fogo: 'Onda de impacto após telegrafia de 0,7 s, raio 45 px, dano 2 no jogador.',
  golem_gelo: 'Onda de impacto após telegrafia de 0,7 s, raio 45 px, dano 2 no jogador.',
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto('file://' + path.join(ROOT, 'web2d', 'aetherion_soulknight.html')); await p.waitForTimeout(1000);
  const r = await p.evaluate(() => {
    const out = {};
    const upd = updEnemies.toString();
    for (const k of Object.keys(ED)) {
      if (k === 'boss') continue;
      const src = AIT[k] ? AIT[k].toString() : '';
      out[k] = { dmg: ED[k].dmg, src: src.slice(0, 600), upd: upd.includes("e.type==='" + k + "'") };
    }
    out.__ramo = { rata: upd.includes("e.type==='rata'"), golem: upd.includes("e.type==='golem'") };
    return out;
  });
  const L = ['# Padrões de dano por ataque dos monstros', '', 'Gerado por `scripts/registro/danos.js` a partir do código (`ED`, `AIT`, `updEnemies`). Não editar à mão.', '',
    '- Contato: todo monstro causa `dmg` de `ED` ao encostar (exceto o cervo, com 0). O jogador tem 0,9 s de invencibilidade após cada dano.',
    '- Dano recebido passa primeiro pela armadura (`P.armor`), depois pela vida.', '',
    '| Tipo | Família (IA) | Dano de contato | Ataque especial | Alcance / recarga |', '|---|---|---|---|---|'];
  const fam = s => { const m = s.match(/(lungeAI|chargeAI|recuoAI|esporoAI|cuspeAI|impAI|treantAI|fleeAI)/); return m ? m[1] : (s ? 'própria' : 'ramo próprio'); };
  const opts = s => { const m = s.match(/\{([^{}]*)\}/); return m ? m[1] : ''; };
  const missing = [];
  for (const k of Object.keys(r).filter(x => !x.startsWith('__'))) {
    const v = r[k]; const f = fam(v.src); const o = opts(v.src);
    const cdmg = (o.match(/cdmg:(\d+)/) || [])[1];
    const range = (o.match(/range:(\d+)/) || [])[1];
    const cdraw = (o.match(/cd:(\[[^\]]*\]|[\d.]+)/) || [])[1];
    const cd = cdraw ? cdraw.replace(/[\[\]]/g, '').split(',').join('–') : null;
    let especial = TIPO[k] || FAM[f] || 'Sem ataque';
    if (k === 'cervo') especial = FAM.fleeAI;
    if (!v.upd && !AIT_OK(v.src)) missing.push(k);
    const contato = cdmg ? `${v.dmg} (${cdmg} na carga)` : String(v.dmg);
    const alc = range ? `${range} px / ${cd} s` : (ALC[k] || (cd ? `- / ${cd} s` : '-'));
    L.push(`| ${k} | ${f} | ${contato} | ${especial} | ${alc} |`);
  }
  function AIT_OK(s) { return !!s; }
  L.push('', '## Ramos por tipo (em `updEnemies`)', '', `- Rato: ${r.__ramo.rata ? 'presente' : 'AUSENTE'}. Golem/urso: ${r.__ramo.golem ? 'presente' : 'AUSENTE'}.`, '');
  fs.writeFileSync(path.join(ROOT, 'docs', 'registro', 'DANOS.md'), L.join('\n'), 'utf-8');
  console.log('ok', Object.keys(r).filter(x => !x.startsWith('__')).length, 'tipos', missing.length ? 'sem IA: ' + missing.join(',') : '');
  await b.close();
})();
