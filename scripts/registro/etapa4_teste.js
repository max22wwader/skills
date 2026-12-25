// Excecao registrada: o NPC fixo 'alquimista' foi substituido pelo aldeao alquimista (etapa 21), entao sai da comparacao.
// Teste da Etapa 4: o mundo cresce para 440x270 (15x a area 110x72) sem mudar a area original.
// Compara a area antiga com a versao anterior do jogo (commit de referencia, padrao 9f17cec).
// Uso: node scripts/registro/etapa4_teste.js [commit_base]
const { chromium } = require('playwright');
const path = require('path');
const { execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const base = process.argv[2] || '9f17cec';
const REL = 'web2d/aetherion_soulknight.html';
const ROOT = path.resolve(__dirname, '..', '..');
const novo = path.join(ROOT, REL);
const antigo = path.join(os.tmpdir(), 'aeth_base_' + base + '.html');
fs.writeFileSync(antigo, execSync(`git -C "${ROOT}" show ${base}:${REL}`, { maxBuffer: 1 << 26 }));

async function fingerprint(b, file) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const erros = [];
  p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + file);
  await p.waitForTimeout(900);
  await p.evaluate(() => startGame());
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const w = hubWorld, ow = 110, oh = 72;
    const h = (a) => { let s = 0; for (const v of a) s = (s * 31 + v) >>> 0; return s };
    const tiles = [], path_ = [];
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const rim = x === ow - 1 || y === oh - 1;
      tiles.push(rim ? 0 : w.tiles[y * w.w + x]);
      path_.push(w.path[y * w.w + x]);
    }
    return {
      dim: [w.w, w.h],
      tiles: h(tiles), path: h(path_),
      // fora as 7 bases da Vila trocadas junto com o desenho das construcoes (conferidas na etapa 46)
      resto: JSON.stringify({ solids: w.solids.filter(s => !['48,84', '560,84', '64,196', '148,222', '572,196', '34,326', '594,326'].includes(s.x + ',' + s.y)), doors: w.doors, npcs: w.npcs.filter(n => !n.vil && !n.school && !['alquimista', 'almas', 'escriba', 'sedna', 'vesper', 'bau'].includes(n.id)).map(n => [n.id, n.x, n.y]), portal: w.portal, camp: w.camp, lights: w.lights, torches: w.torches, veg: w.veg.map(v => [v.k, v.x, v.y, v.sp, v.v, v.ph]) }),
    };
  });
  r.resto = crypto.createHash('md5').update(r.resto).digest('hex');
  r.erros = erros;
  await p.close();
  return r;
}

(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const A = await fingerprint(b, antigo);
  const N = await fingerprint(b, novo);
  const out = {
    base: base,
    antes_dim: A.dim, depois_dim: N.dim,
    area_15x: (N.dim[0] * N.dim[1]) / (A.dim[0] * A.dim[1]),
    tiles_area_original_igual: A.tiles === N.tiles,
    path_area_original_igual: A.path === N.path,
    posicoes_vila_iguais: A.resto === N.resto,
    erros: N.erros.length ? N.erros : 'nenhum',
  };
  console.log(JSON.stringify(out, null, 1));
  await b.close();
  const ok = out.tiles_area_original_igual && out.path_area_original_igual && out.posicoes_vila_iguais && out.area_15x === 15 && N.erros.length === 0;
  process.exit(ok ? 0 : 1);
})();
