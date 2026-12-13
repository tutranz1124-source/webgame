// Approved A03/B06 active sampler. Actual core and live D09 arena.
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('bridgebound/simulation-review.html',process.env.G15_DEV_URL??'http://127.0.0.1:4174/').href);
 const result=await page.evaluate(async()=>{
   const {BridgeboundRun,BRIDGEBOUND_V1:R,BRIDGEBOUND_ANCHORS}=await import('/src/core/bridgebound.ts');
   const {createArenaReview}=await import('/bridgebound/arena-review.mjs');
   const container=document.createElement('div');Object.assign(container.style,{position:'fixed',inset:'0',background:'#12151b',zIndex:'10000'});
   document.body.append(container);
   const arena=createArenaReview(container,R,BRIDGEBOUND_ANCHORS);
   const run=new BridgeboundRun('actual-active-review',0),captures=[],counts={climb:0,admission:0,punch:0,bite:0,stagger:0};
   const has=name=>captures.some(c=>c.name===name);
   const save=(name,s,events)=>{arena.render(s);const d=arena.diagnostics();captures.push({name,tick:s.tick,diag:d,contacts:events.filter(e=>e.kind==='contact'&&e.hpDamage>0).map(e=>({eventId:e.eventId,sourceId:e.sourceId,targetId:e.targetId})),png:container.querySelector('canvas').toDataURL('image/png')});};
   try{
    arena.render(run.snapshot());
    for(let i=0;i<3600;i++){
      const events=run.step(),s=run.snapshot();arena.step(s,events);
      const climb=s.creatures.some(a=>a.state==='climb');
      const admission=events.some(e=>e.kind==='ingress'&&e.state==='active');
      const punch=events.some(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0&&e.result==='hit');
      const bite=events.some(e=>e.kind==='contact'&&e.targetId===0&&e.hpDamage>0);
      const stagger=events.some(e=>e.kind==='attackInterrupted');
      for(const [name,yes] of Object.entries({climb,admission,punch,bite,stagger}))if(yes)counts[name]++;
      if(climb&&!has('climb'))save('climb',s,events);
      if(admission&&!has('admission'))save('admission',s,events);
      // Prefer a noninterrupting punch, then capture a separate actual stagger.
      if(punch&&!stagger&&!has('punch'))save('punch',s,events);
      if(bite&&!has('bite'))save('bite',s,events);
      if(stagger&&!has('stagger'))save('stagger',s,events);
      if(captures.length===5)break;
    }
    return {captures,counts};
   }finally{arena.dispose();container.remove();}
 });
 const {captures,counts}=result;
 console.log('G15_D10_CAPTURE_COVERAGE',counts,captures.map(c=>({name:c.name,tick:c.tick})));
 const {writeFile}=await import('node:fs/promises');
 for(const c of captures)await writeFile('artifacts/g15-shell/full-crawler-review-'+c.name+'.png',Buffer.from(c.png.split(',')[1],'base64'));
 assert.deepEqual(captures.map(c=>c.name).sort(),['admission','bite','climb','punch','stagger']);assert.deepEqual(errors,[]);
 assert.ok(captures.every(c=>c.diag.activeMarkers===0));
 assert.ok(captures.find(c=>c.name==='admission').diag.crawlers.admissions>0);
 assert.ok(captures.find(c=>c.name==='punch').diag.crawlers.reactionFrames>0);
 assert.ok(captures.find(c=>c.name==='bite').diag.crawlers.contactFrames>0);
 for(const name of ['punch','bite','stagger']){
  const c=captures.find(c=>c.name===name),p=c.diag.paired;
  assert.ok(p.instances>0&&p.instances<=32&&p.cursor===c.diag.cursor);
  assert.ok(p.rows.some(r=>r.source&&r.target&&r.age===0&&c.contacts.some(e=>e.eventId===r.eventId&&e.sourceId===r.sourceId&&e.targetId===r.targetId)));
 }
 assert.equal(new Set(captures.map(c=>c.png)).size,5);
 console.log('G15_D09_REAL_ACTIVE_BROWSER',captures.map(({png,...c})=>c));
}finally{await browser.close();}
