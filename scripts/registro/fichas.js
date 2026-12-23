const { chromium } = require('playwright');
const fs=require('fs');const OUT=process.argv[2]||'.';
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/user/skills/web2d/aetherion_soulknight.html'); await p.waitForTimeout(800);
  await p.evaluate(() => startGame()); await p.waitForTimeout(600);
  await p.evaluate(() => startRun(0)); await p.waitForTimeout(2500);
  const types=await p.evaluate(()=>Object.keys(ED));
  const res=await p.evaluate((types)=>{
    const cv=document.querySelector('canvas'); const out={};
    const S=4, CW=64, CH=56;
    const sheet=document.createElement('canvas'); sheet.width=CW*S*Math.min(8,types.length); sheet.height=CH*S*Math.ceil(types.length/8);
    const sc=sheet.getContext('2d'); sc.imageSmoothingEnabled=false;
    types.forEach((t,i)=>{
      ctx.setTransform(1,0,0,1,0,0);
      ctx.fillStyle='#2a2030'; ctx.fillRect(0,0,cv.width,cv.height);
      ents.en.length=0; const e=mkEnemy(t, 0,0); e.x=cv.width/2; e.y=cv.height/2; e.st=0; e.dead=false;
      ents.en.push(e); e.hp=e.hp||1;
      const k=cv.width/480;
      ctx.save(); ctx.scale(k,k); ctx.translate(0,0); ctx.restore();
      ctx.save(); ctx.scale(k,k); try{drawEnemy(e)}catch(err){} ctx.restore();
      const cx=Math.round(e.x), cy=Math.round(e.y);
      const col=(i%8)*CW*S, row=Math.floor(i/8)*CH*S;
      sc.drawImage(cv, (cx-CW/2)*k, (cy-CH/2)*k, CW*k, CH*k, col, row, CW*S, CH*S);
      out[t]={n:ED[t].n,hp:ED[t].hp,dmg:ED[t].dmg};
    });
    ents.en.length=0;
    return {png:sheet.toDataURL('image/png'), w:sheet.width, h:sheet.height, info:out, cols:Math.min(8,types.length), rows:Math.ceil(types.length/8)};
  }, types);
  fs.writeFileSync(OUT+'/fichas_sheet.png', Buffer.from(res.png.split(',')[1],'base64'));
  fs.writeFileSync(OUT+'/fichas_info.json', JSON.stringify({types, info:res.info}));
  console.log('types',types.length,'size',res.w,res.h,'errors',errs.length?errs.slice(0,3):'none');
  await b.close();
})();
