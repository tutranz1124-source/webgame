import assert from 'node:assert/strict';import {chromium} from 'playwright';import {mkdir,writeFile} from 'node:fs/promises';
const dir='artifacts/g15-shell';await mkdir(dir,{recursive:true});const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:2}),errors=[];page.on('pageerror',e=>errors.push(e.message));const base='http://127.0.0.1:4174/bridgebound/';
 await page.goto(base+'mixed-arena-review.html');await page.locator('canvas').waitFor();await page.locator('#start').click();const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=30,null,{timeout:60000});
 await page.locator('#pause').click();const paused=await read(),count=Number(await page.locator('#render-count').textContent());
 await page.waitForTimeout(250);assert.deepEqual(await read(),paused);assert.equal(Number(await page.locator('#render-count').textContent()),count);
 const dims=()=>page.locator('#arena canvas').evaluate(c=>({w:c.width,h:c.height,cw:c.clientWidth,ch:c.clientHeight}));
 const standard=await dims();assert.ok(Math.abs(standard.w-standard.cw*1.5)<=1&&Math.abs(standard.h-standard.ch*1.5)<=1);
 await page.locator('#quality').selectOption('light');const light=await dims();assert.equal(light.w,light.cw);assert.equal(light.h,light.ch);assert.deepEqual(await read(),paused);
 await page.locator('#quality').selectOption('standard');assert.deepEqual(await dims(),standard);assert.deepEqual(await read(),paused);
 await page.locator('#retry').click();assert.notEqual((await read()).runId,paused.runId);
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
 try{
  mobile.on('pageerror',e=>errors.push(e.message));
  await mobile.goto(base+'mixed-arena-review.html');await mobile.locator('#auto').uncheck();await mobile.locator('#start').tap();
  const mr=()=>mobile.locator('#telemetry').textContent().then(JSON.parse);
  await mobile.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=5);
  const before=await mr(),right=mobile.getByRole('button',{name:'Move right'});await right.scrollIntoViewIfNeeded();
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const b=await right.boundingBox(),session=await mobile.context().newCDPSession(mobile);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id:1}]});
  await mobile.waitForFunction(x=>JSON.parse(document.querySelector('#telemetry').textContent).position.x>x+5,before.position.x);
  assert.equal(await right.getAttribute('aria-pressed'),'true');
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await mobile.waitForFunction(()=>document.querySelector('[data-move=ArrowRight]').getAttribute('aria-pressed')==='false');
  const released=await mr();await mobile.waitForFunction(t=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=t+12,released.tick);
  assert.equal((await mr()).position.x,released.position.x);
  const meter=await mobile.locator('#hp-meter').evaluate(el=>el.value);assert.equal(meter,(await mr()).hp);
  await mobile.locator('#pause').tap();const p=await mr();await mobile.waitForTimeout(200);assert.deepEqual(await mr(),p);
  await mobile.screenshot({path:dir+'/mixed-mobile.png'});
  console.log('G15_D_MOBILE '+JSON.stringify({before:before.position,released:released.position,pausedTick:p.tick,viewport:390}));
 }finally{await mobile.close();}
 await page.bringToFront();
 await page.goto(base+'mixed-arena-capture.html');await page.waitForFunction(()=>document.body.dataset.ready==='true');const rows=[],performance=[];
 for(const kind of ['mixed','warning','death','heavy','signature','elemental']){const r=await page.evaluate(k=>window.captureMixed(k),kind);assert.equal(r.kind,kind);assert.ok(r.drawCalls>0&&r.triangles>0);
  if(kind==='mixed')assert.ok(r.visual.warrior.visible&&r.visual.crawlers.visible&&r.visual.elite.actors.some(a=>a.kind==='active'));
  rows.push(r);await page.locator('canvas').screenshot({path:dir+'/mixed-'+kind+'.png'});
  if(kind==='mixed'||kind==='signature'||kind==='elemental'){
   const pair=[];
   for(const q of ['standard','light','light','standard'])pair.push(await page.evaluate(q=>window.measureMixed(q),q));
   for(const v of pair){assert.equal(v.tick,r.tick);assert.equal(v.cursor,r.visual.cursor);assert.equal(v.drawCalls,r.drawCalls);assert.equal(v.triangles,r.triangles);assert.equal(v.samples,30);assert.ok(v.rafP50>0&&v.rafP95>=v.rafP50);}
   assert.equal(pair[0].ratio,1.5);assert.equal(pair[1].ratio,1);assert.equal(pair[0].width,1470);assert.equal(pair[1].width,980);assert.equal(pair[0].height,1050);assert.equal(pair[1].height,700);
   assert.ok(pair.every(v=>v.hp===pair[0].hp&&v.xp===pair[0].xp));performance.push({kind,pair});
  }
 }
 assert.ok(await page.evaluate(()=>window.finish()));assert.deepEqual(errors,[]);await writeFile(dir+'/mixed-manifest.json',JSON.stringify(rows,null,2));console.log('G15_D_MIXED_WEBGL '+JSON.stringify(rows));await writeFile(dir+'/mixed-performance.json',JSON.stringify(performance,null,2));console.log('G15_D_MIXED_PERFORMANCE '+JSON.stringify(performance));
}finally{await browser.close();}
