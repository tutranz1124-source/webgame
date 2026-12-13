// Deterministic real-core WebGL capture, no forced death or synthetic pose.
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:820}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('bridgebound/simulation-review.html',process.env.G15_DEV_URL??'http://127.0.0.1:4174/').href);
 const result=await page.evaluate(async()=>{
  const {BridgeboundRun,BRIDGEBOUND_V1:R,BRIDGEBOUND_ANCHORS}=await import('/src/core/bridgebound.ts');
  const {createArenaReview}=await import('/bridgebound/arena-review.mjs');
  const container=document.createElement('div');Object.assign(container.style,{position:'fixed',inset:'0',zIndex:'10000'});document.body.append(container);
  const arena=createArenaReview(container,R,BRIDGEBOUND_ANCHORS),run=new BridgeboundRun('fatal-browser',0);
  let target=null,origin=null;const captures=[];
  try{
   arena.render(run.snapshot());
   for(let i=0;i<3600;i++){
    const events=run.step(),s=run.snapshot();arena.step(s,events);
    if(target===null){const kill=events.find(e=>e.kind==='kill');if(kill){target=kill.actorId;origin=s.tick;}}
    if(target!==null&&[0,15,45,60].includes(s.tick-origin)){
     arena.render(s);const row=arena.diagnostics().fatal.rows.find(r=>r.actorId===target);
     captures.push({age:s.tick-origin,row:row??null,png:container.querySelector('canvas').toDataURL('image/png'),live:s.creatures.some(a=>a.id===target)});
    }
    if(captures.length===4)break;
   }
   return {target,captures};
  }finally{arena.dispose();container.remove();}
 });
 assert.ok(result.target>0);assert.deepEqual(result.captures.map(c=>c.age),[0,15,45,60]);
 for(const c of result.captures){assert.equal(c.live,false);if(c.age<60){assert.ok(c.row);assert.ok(Math.abs(c.row.floor)<1e-5);}}
 assert.equal(result.captures[3].row,null);assert.ok(result.captures[2].row.fade>0);
 assert.equal(new Set(result.captures.map(c=>c.png)).size,4);assert.deepEqual(errors,[]);
 const {writeFile}=await import('node:fs/promises');
 for(const c of result.captures)await writeFile('artifacts/g15-shell/crawler-fatal-age-'+c.age+'.png',Buffer.from(c.png.split(',')[1],'base64'));
 console.log('G15_D13_FATAL_BROWSER',result.captures.map(({png,...c})=>c));
}finally{await browser.close();}
