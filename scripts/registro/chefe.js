// Ataques e fases do Ashen Weaver, lidos do código ao vivo. Grava docs/registro/CHEFE.md.
// Cada número sai de uma regex que deve casar exatamente uma vez; se o código mudar, o script falha.
// Uso: node scripts/registro/chefe.js
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
function one(src, re, nome) {
  const m = src.match(re);
  if (!m) throw new Error('não encontrado: ' + nome);
  if (src.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')).length !== 1) throw new Error('ambíguo: ' + nome);
  return m.slice(1);
}
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto('file://' + path.join(ROOT, 'web2d', 'aetherion_soulknight.html')); await p.waitForTimeout(1000);
  const c = await p.evaluate(() => ({
    bpat: BPAT, hp: ED.boss.hp, dmg: ED.boss.dmg,
    upd: updBoss.toString(), fx: updFx.toString(), haz: updHazards.toString(), bs: bossShot.toString(),
    spawn: (typeof bossWave === 'function') ? bossWave.toString() : '',
  }));
  const U = c.upd, H = c.haz, F = c.fx;
  const [limFuria, limF2] = one(U, /hr<\.(\d+)\?2:hr<\.(\d+)\?1:0/, 'limites de fase');
  const f1 = Math.round(Number('0.' + limF2) * 100), f2 = Math.round(Number('0.' + limFuria) * 100);
  const [fastK] = one(U, /fast=1\+([\d.]+)\*ph/, 'coef. velocidade');
  const [chStT] = one(U, /pat==='chains'\)\{e\.stT=([\d.]+)/, 'duração correntes');
  const [chN] = one(U, /ch=\{n:(\d)\+ph/, 'braços correntes');
  const [chCap, chBase] = one(U, /Math\.min\((\d+),(\d+)\+c\.t\*85\)/, 'alcance correntes');
  const [chInt] = one(U, /ph>=1&&e\.sp2<=0\)\{e\.sp2=([\d.]+)\/fast/, 'intervalo lanças');
  const [lanSpd, lanLife] = one(U, /an\+c\.spin\*1\.2,(\d+),'#ffb43a',(\d+)\)/, 'velocidade lanças');
  const [wnBase] = one(U, /e\.wn=(\d)\+ph/, 'ondas (quantidade)');
  const [wInt, wIntK] = one(U, /e\.sp2=([\d.]+)\/ \(1\+([\d.]+)\*ph\)/, 'intervalo ondas');
  const [wGapHi, wGapLo, wSpdBase, wSpdK] = one(U, /ph>1\?([\d.]+):([\d.]+),(\d+)\+ph\*(\d+)\)/, 'abertura/velocidade ondas');
  const [flN, flN2] = one(U, /const n=(\d)\+ph\*(\d);/, 'chamas (quantidade)');
  const [flT0, flTk] = one(U, /t:([\d.]+)\+i\*([\d.]+),max/, 'telegrafia chamas');
  const [flStT] = one(U, /pat==='flames'\)\{e\.stT=([\d.]+)/, 'duração chamas');
  const [flR] = one(U, /k:'tele',x:px,y:py,r:(\d+)/, 'raio marca chamas');
  const [fireLife] = one(F, /k:'fire',x:f\.x,y:f\.y,r:f\.r\*\.9,life:([\d.]+)/, 'vida fogo');
  const [expR] = one(F, /<f\.r\+(\d+)\)hurtP\(2,f\)/, 'raio explosão');
  const [lanDmg] = one(c.bs, /dmg:(\d)/, 'dano dos tiros');
  const [fireTk] = one(H, /h\.tk=([\d.]+);hurtP\(1\)/, 'intervalo fogo');
  const [chTele] = one(U, /tele:([\d.]+),reach:150/, 'telegrafia correntes');
  const [lpLand] = one(U, /e\.stT<=\.(\d+)&&!e\.landed/, 'pouso salto');
  const [spDur] = one(U, /pat==='spiral'\)\{e\.stT=([\d.]+)/, 'duração espiral');
  const [spInt] = one(U, /e\.st==='spiral'&&e\.sp2<=0\)\{e\.sp2=([\d.]+)\/fast/, 'intervalo espiral');
  const [spA, spB] = one(U, /const n=ph>0\?(\d):(\d);/, 'tiros espiral');
  const [spSpd] = one(U, /e\.ang\+i\*6\.283\/n,(\d+)/, 'velocidade espiral');
  const [brDur] = one(U, /pat==='burst'\)\{e\.stT=([\d.]+)/, 'duração rajada');
  const [brInt] = one(U, /e\.sp2=([\d.]+)\/fast;e\.ang\+=\.22/, 'intervalo rajada');
  const [brBase, brK] = one(U, /e\.ang\+=\.22;const n=(\d+)\+ph\*(\d+);/, 'tiros rajada');
  const [brSpd] = one(U, /bossShot\(cx,cy,e\.ang\+i\/n\*6\.283,(\d+)/, 'velocidade rajada');
  const [lpDur] = one(U, /pat==='leap'\)\{e\.stT=([\d.]+)/, 'duração salto');
  const [lpAir] = one(U, /if\(e\.stT<([\d.]+)\)e\.air=true/, 'início do voo');
  const [lpRad, lpDmg] = one(U, /Math\.hypot\(P\.x-e\.x,P\.y-e\.y\)<(\d+)\+5\)hurtP\((\d),/, 'pouso salto');
  const [lpTele, lpT] = one(U, /k:'tele',x:e\.lx,y:e\.ly,r:(\d+),t:([\d.]+)/, 'telegrafia salto');
  const [entN1, entN2] = one(U, /const n=ph===1\?(\d):(\d);/, 'invocações');
  const [entGap, entSpd] = one(U, /bossWave\(e\.x,e\.y,rnd\(\)\*6\.283,([\d.]+),(\d+)\)/, 'onda de entrada');
  const pools = c.bpat;
  const nomes = { chains: 'correntes', waves: 'ondas', flames: 'chamas', burst: 'rajada', spiral: 'espiral', leap: 'salto' };
  const pn = arr => arr.map(x => nomes[x]).join(', ');
  const k1 = 1 + +fastK, k2 = 1 + 2 * +fastK; // velocidade da fase 2 e da fúria
  const ef = (base) => `${v(base)} s (fase 1), ${v(base / k1)} s (fase 2), ${v(base / k2)} s (fúria)`;
  const v = (x) => { const t = String(Math.round(Number(x) * 100) / 100).replace('.', ','); return t.startsWith(',') ? '0' + t : t; };
  const L = ['# Chefe Ashen Weaver (trama)', '', 'Gerado por `scripts/registro/chefe.js` a partir do código (`updBoss`, `updFx`, `updHazards`, `BPAT`). Não editar à mão.', '',
    `Chefe com ${c.hp} PV. Contato: dano ${c.dmg} (sem contato durante a introdução).`,
    'Invencibilidade de 0,9 s após cada dano recebido. A armadura absorve dano antes da vida.', '',
    '## Fases', '', '| Fase | Limite de PV | Padrões possíveis | Velocidade | Ao entrar |', '|---|---|---|---|---|',
    `| 1 | acima de ${f1}% | ${pn(pools[0])} | ×1,00 | - |`,
    `| 2 | ${f2}% a ${f1}% | ${pn(pools[1])} | ×${v((1 + +fastK * 1).toFixed(2))} | onda de ${entSpd} px/s, ${entN1} cultistas |`,
    `| 3 (fúria) | abaixo de ${f2}% | ${pn(pools[2])} | ×${v((1 + +fastK * 2).toFixed(2))} | onda de ${entSpd} px/s com dano 2, ${entN2} cultista |`, '',
    '## Ataques', '', '| Padrão | Efeito | Dano | Quantidade (fase 1/2/3) | Cadência e duração |', '|---|---|---|---|---|',
    `| correntes | braços giram em volta do chefe, alcance até ${chCap} px; na fase 2+ lançam lanças | 1 por contato; lança ${lanDmg} | braços ${+chN}/${+chN + 1}/${+chN + 2}; lanças na fase 2+ | lanças após ${v(chTele)} s de telegrafia, a cada ${v(chInt / k1)} s (fase 2) e ${v(chInt / k2)} s (fúria); braços por ${v(chStT)} s |`,
    `| ondas | anéis com abertura de passagem | 1 (fase 1-2); 2 (fúria) | ${+wnBase}/${+wnBase + 1}/${+wnBase + 2} ondas | intervalo ${v(wInt)} s ÷ (1 + ${v(wIntK)} × fase); velocidade ${wSpdBase}/${+wSpdBase + +wSpdK}/${+wSpdBase + 2 * +wSpdK} px/s; abertura ${v(wGapLo)} rad (fase 1-2) ou ${v(wGapHi)} rad (fúria) |`,
    `| chamas | marca ${flN}/${+flN + +flN2}/${+flN + 2 * +flN2} pontos (o primeiro sobre o jogador); ao explodir, zona de fogo | explosão 2 em raio ${+flR + +expR} px; fogo: dano 1 a cada ${v(fireTk)} s por ${v(fireLife)} s, raio ${+flR * 0.9} px | ${flN}/${+flN + +flN2}/${+flN + 2 * +flN2} explosões | telegrafia de ${v(flT0)} s + ${v(flTk)} s por marca; duração ${v(flStT)} s |`,
    `| espiral | tiros em espiral girando | 1 por tiro | ${spB} tiros (fase 1); ${spA} (fases 2 e 3) por disparo | disparo a cada ${ef(+spInt)}; ${v(spDur)} s de duração; velocidade ${spSpd} |`,
    `| rajada | anel de tiros | 1 por tiro | ${brBase}/${+brBase + +brK}/${+brBase + 2 * +brK} tiros | disparo a cada ${ef(+brInt)}; ${v(brDur)} s de duração; velocidade ${brSpd} |`,
    `| salto | pousa sobre a posição do jogador e cria onda | pouso ${lpDmg} em raio ${+lpRad + 5} px (marca ${lpRad} px + jogador 5 px); onda 1 (fase 2) ou 2 (fúria) | 1 pouso | marca no chão de ${v(lpT)} s; voo entre ${v(+lpDur - +lpAir)} s e ${v(+lpDur - +('0.' + lpLand))} s do ataque (pouso no fim); duração ${v(lpDur)} s |`, '',
    'Observação: a velocidade da fase também acelera as cadências (lanças, espiral e rajada). Ataques não se repetem em sequência (o último padrão sai do sorteio).', ''];
  fs.writeFileSync(path.join(ROOT, 'docs', 'registro', 'CHEFE.md'), L.join('\n'), 'utf-8');
  console.log('ok chefe');
  await b.close();
})().catch(e => { console.error('ERRO:', e.message); process.exit(1); });
