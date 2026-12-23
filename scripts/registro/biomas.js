const { chromium } = require('playwright');
const fs=require('fs');const OUT=process.argv[2]||'.';
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(800);
  await p.evaluate(() => startGame()); await p.waitForTimeout(600);
  const res = await p.evaluate(() => {
    const T=16, S=4, n=BIOMES.length; const sheet=document.createElement('canvas'); sheet.width=T*3*S*n; sheet.height=T*3*S;
    const sc=sheet.getContext('2d'); sc.imageSmoothingEnabled=false;
    BIOMES.forEach((bm,i)=>{ const bt=biomeTiles(bm); const f=bt.floor; for(let y=0;y<3;y++)for(let x=0;x<3;x++){ const tile=f[(x+y*2)%f.length]; sc.drawImage(tile,(i*3+x)*T*S/ (1), y*T*S, T*S, T*S); } });
    return {png:sheet.toDataURL('image/png'), names:BIOMES.map(b=>b.n)};
  });
  fs.writeFileSync(OUT+'/biomas_sheet.png', Buffer.from(res.png.split(',')[1],'base64'));
  fs.writeFileSync(OUT+'/biomas_names.json', JSON.stringify(res.names));
  console.log('ok', res.names.length);
  await b.close();
})();
