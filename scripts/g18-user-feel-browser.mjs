import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('g18-polish-evidence',{recursive:true});
const expedition=process.argv.includes('--g22'),content=process.argv.includes('--g21')||expedition,evolution=process.argv.includes('--g20')||content;
const port=4181,url='http://127.0.0.1:'+port+'/bridgebound/g18-reforged-review.html?'+(expedition?'g22=1':content?'g21=1':evolution?'g20=1':'feel=1');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--config','vite.g18.config.mjs','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const results=[];
 for(const weapon of ['warGauntlets','dualBlades','claws']){
  const page=await browser.newPage({viewport:{width:1100,height:800}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{
   await page.goto(url);await page.bringToFront();
   if(content&&process.argv.includes('--meta')&&weapon==='warGauntlets'){
    await page.locator('#g21-profile-panel > summary').click();
    assert.match(await page.locator('#g21-profile-summary').textContent(),/Soul Shards/);
    await page.locator('#g21-contract').selectOption('peril');
    await page.reload();await page.locator('#g21-profile-panel > summary').click();assert.equal(await page.locator('#g21-contract').inputValue(),'peril');
    await page.locator('#g21-contract').selectOption('standard');
    await page.locator('#g21-profile-panel > summary').click();
   }assert(await page.locator(evolution?'#combat-evolution':'#playtest-feel').isChecked());
   await page.locator('#starter').selectOption(weapon);await page.locator('#start').click({timeout:30000});
   await page.waitForFunction(()=>{try{const s=JSON.parse(document.querySelector('#telemetry').textContent);return s.visual.warrior.skinned.active&&s.recentReceipts.some(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);}catch{return false;}},{},{timeout:60000});
   const read=()=>page.evaluate(()=>JSON.parse(document.querySelector('#telemetry').textContent));
   const s=await read();assert.equal(s.weaponId,weapon);assert.equal(s.visual.warrior.skinned.visualScale,.60);assert.ok(Math.abs(s.visual.warrior.skinned.driver.headScale-.70)<1e-8);assert.equal(errors.length,0,errors.join('\n'));
   assert((await page.locator('#deck-profile').textContent()).includes(expedition?'G22 Expedition':content?'G21 Content & Progression':evolution?'G20 Combat Evolution':'Tuned playtest'));
   assert.equal(s.combatEvolution?.profile,evolution?'g20':undefined);
   if(evolution)assert.match(await page.locator('#combat-pressure').textContent(),/^Opening(?:$| · )/);
   if(content){
    assert.equal(s.contentProgression?.profile,'g21');
    if(expedition){assert.equal(s.expedition?.profile,'g22');assert.match(await page.locator('#g22-region').textContent(),/The Fallen Gate/);}
    if(process.argv.includes('--meta'))assert.deepEqual(s.contentProgression.loadout,{charm:'none',contract:'standard'});
    await page.waitForFunction(()=>{try{return JSON.parse(document.querySelector('#telemetry').textContent).contentProgression.offer!==null;}catch{return false;}},{},{timeout:90000});
    const offer=(await read()).contentProgression.offer;
    assert.equal(offer.options.length,3);await page.locator('#g21-choices button').first().click();
    await page.waitForFunction(id=>JSON.parse(document.querySelector('#telemetry').textContent).contentProgression.talents.some(t=>t.id===id),offer.options[0].id,{timeout:30000});
    await page.locator('[data-ability="weaponArt"]').click();
    await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).contentProgression.abilities.find(a=>a.id==='weaponArt').readyTick>0,{},{timeout:30000});
    if(process.argv.includes('--evolution')&&weapon==='warGauntlets'){
     // Core simulation tests prove the 180 XP unlock and all nine real evolution paths.
     // Exercise the real browser view with a deterministic offer fixture instead of
     // waiting for a long, enemy-AI-dependent automated run to earn 180 XP.
     const selected=await page.evaluate(async()=>{
      const {createG21ContentView}=await import('/bridgebound/g21-content-view.mjs');
      const frame=document.createElement('iframe');frame.hidden=true;document.body.append(frame);
      frame.contentDocument.write('<main><section id="g21-panel"><strong id="g21-chapter"></strong><p id="g21-objective"></p><p id="g21-build"></p><p id="g21-enemies"></p><div id="g21-actions"><button data-ability="dash"></button><button data-ability="brace"></button><button data-ability="weaponArt"></button></div><div id="g21-choices"></div><section id="g22-panel"><strong id="g22-region"></strong><p id="g22-coins"></p><p id="g22-merchant"></p><div id="g22-stock"></div></section></section></main>');
      let chosen=null;
      const view=createG21ContentView({document:frame.contentDocument,choose(){},ability(){},evolve:id=>{chosen=id;},merchant(){}});
      view.update({status:'running',tick:1,player:{position:{x:0,y:0}},creatures:[],contentProgression:{
       profile:'g21',chapter:'Weapon Awakening',objective:null,relics:{},talents:[],
       loadout:{charm:'none',contract:'standard'},hazards:[],
       abilities:[{id:'dash',name:'Dash',ready:true,readyTick:0,activeUntil:0},{id:'brace',name:'Brace',ready:true,readyTick:0,activeUntil:0},{id:'weaponArt',name:'Weapon Art',ready:true,readyTick:0,activeUntil:0}],
       offer:null,evolutionOffer:{xp:180,options:[
        {id:'titanBrawler',name:'Titan Brawler',description:'Powerful first contact.'},
        {id:'flameMonk',name:'Flame Monk',description:'Ignites surviving targets.'},
        {id:'counterGuardian',name:'Counter Guardian',description:'Strengthens Brace.'}
       ]}
      }},true);
      frame.contentDocument.querySelector('[data-evolution="flameMonk"]').click();
      view.reset();frame.remove();return chosen;
     });
     assert.equal(selected,'flameMonk','evolution choice must reach the browser view callback');
    }
    if(expedition&&weapon==='warGauntlets'){
     await page.waitForFunction(()=>{try{return JSON.parse(document.querySelector('#telemetry').textContent).expedition.merchant!==null;}catch{return false;}},{},{timeout:180000});
     assert.match(await page.locator('#g22-coins').textContent(),/coins/);
     assert.ok(await page.locator('#g22-stock button:not([hidden])').count()>0);
    }
    await page.locator('#arena').focus();await page.keyboard.press('q');
    await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).contentProgression.abilities.find(a=>a.id==='dash').readyTick>0,{},{timeout:30000});
   }
   await page.waitForFunction(()=>[...document.querySelectorAll('.damage-number')].some(e=>!e.hidden&&e.dataset.incoming==='false'&&Number(e.textContent)>0),{},{timeout:60000});
   await page.screenshot({path:'g18-polish-evidence/'+weapon+'-combat.png'});
   await page.locator('#setup > summary').click();
   await page.waitForFunction(()=>document.querySelector('#run-state').textContent==='Paused');
   const menuTick=(await read()).tick;await page.waitForTimeout(400);assert.equal((await read()).tick,menuTick);
   assert.equal(await page.locator('#resume-menu').textContent(),'Return to battle');
   await page.locator('#resume-menu').click();
   await page.waitForFunction(t=>JSON.parse(document.querySelector('#telemetry').textContent).tick>t,menuTick,{timeout:30000});
   await page.locator('#pause').click();const stopped=await read();await page.waitForTimeout(400);assert.equal((await read()).tick,stopped.tick);
   await page.locator('#setup > summary').click();
   // The details element changes its open property before the queued toggle
   // event updates menu ownership. Check the actual paused-state transition.
   await page.waitForFunction(()=>document.querySelector('main').dataset.menu==='true');
   await page.locator('#camera-mode').selectOption('wide');const wide=await read();assert.equal(wide.tick,stopped.tick);assert.equal(wide.camera.mode,'wide');assert.ok(wide.camera.distance>stopped.camera.distance);assert.equal(wide.visual.warrior.skinned.visualScale,.60);
   assert.equal(await page.locator('#resume-menu').textContent(),'Close menu');
   await page.locator('#setup > summary').click();await page.waitForTimeout(200);assert.equal((await read()).tick,stopped.tick);
   await page.screenshot({path:'g18-polish-evidence/'+weapon+'-desktop.png'});
   if(evolution){
    await page.locator('#retry').click();
    await page.waitForFunction(id=>{try{const cur=JSON.parse(document.querySelector('#telemetry').textContent);return cur.runId!==id&&cur.tick>0&&cur.visual.warrior.skinned.active;}catch{return false;}},s.runId);
    const restarted=await read();
    assert.equal(restarted.combatEvolution?.profile,'g20');
    if(content){assert.equal(restarted.contentProgression?.profile,'g21');assert.deepEqual(restarted.contentProgression.talents,[]);if(process.argv.includes('--evolution'))assert.equal(restarted.contentProgression.evolution,null);}
    assert.equal(restarted.visual.warrior.skinned.failed,null);
   }
   results.push({weapon,tick:s.tick,scale:s.visual.warrior.skinned.visualScale,headScale:s.visual.warrior.skinned.driver.headScale,pausedTick:stopped.tick,wideDistance:wide.camera.distance});
  }finally{await page.close();}
 }
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); 
 try{
  await mobile.goto(url);await mobile.bringToFront();
  const inside=async selector=>{const box=await mobile.locator(selector).boundingBox();assert(box&&box.x>=-1&&box.y>=-1&&box.x+box.width<=391&&box.y+box.height<=845,selector+' escapes viewport');};
  await inside('#arena');await inside('#setup');
  await mobile.locator('#auto').uncheck();await mobile.locator('#start').click({timeout:30000});
  await mobile.waitForFunction(()=>{try{return JSON.parse(document.querySelector('#telemetry').textContent).visual.warrior.skinned.active;}catch{return false;}},{},{timeout:30000});
  const mobileKnight=await mobile.evaluate(()=>JSON.parse(document.querySelector('#telemetry').textContent).visual.warrior.skinned);
  assert.equal(mobileKnight.visualScale,.60);
  assert.ok(Math.abs(mobileKnight.driver.headScale-.70)<1e-8);
  for(const selector of ['#arena','.combat-hud','.controls','.movement','.tray','#setup'])await inside(selector);
  if(content){await inside('#g21-panel');await inside('#g21-actions');await mobile.locator('[data-ability="dash"]').tap();
   await mobile.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).contentProgression.abilities.find(a=>a.id==='dash').readyTick>0,{},{timeout:30000});}
  const move=mobile.locator('[data-move="ArrowRight"]'),b=await move.boundingBox();
  // A held pointer exercises the same input path as touch movement; inspect two live stride samples.
  await mobile.mouse.move(b.x+b.width/2,b.y+b.height/2);await mobile.mouse.down();
  try{
   const first=await mobile.waitForFunction(()=>{try{const s=JSON.parse(document.querySelector('#telemetry').textContent),d=s.visual.warrior.skinned.driver;return d.mode==='loop'&&d.stridePhase!==null&&d.strideHz>0&&d.gaitRate>=.55&&d.gaitRate<=1.9?{tick:s.tick,phase:d.stridePhase,hz:d.strideHz,rate:d.gaitRate}:false;}catch{return false;}},{},{timeout:30000});
   const sample=await first.jsonValue();
   await mobile.waitForFunction(p=>{try{const s=JSON.parse(document.querySelector('#telemetry').textContent),d=s.visual.warrior.skinned.driver;return s.tick>p.tick&&d.mode==='loop'&&d.stridePhase!==null&&Math.abs(d.stridePhase-p.phase)>1e-4&&Number.isFinite(d.strideHz)&&d.strideHz>0&&d.gaitRate<=1.9;}catch{return false;}},sample,{timeout:30000});
  }finally{await mobile.mouse.up();}
  await mobile.screenshot({path:'g18-polish-evidence/portrait.png'});
  await mobile.locator('#setup > summary').click();await inside('#setup');
  await mobile.waitForFunction(()=>document.querySelector('#run-state').textContent==='Paused');
  const menuTick=await mobile.evaluate(()=>JSON.parse(document.querySelector('#telemetry').textContent).tick);
  await mobile.waitForTimeout(400);
  assert.equal(await mobile.evaluate(()=>JSON.parse(document.querySelector('#telemetry').textContent).tick),menuTick);
  await mobile.locator('#resume-menu').click();
  await mobile.waitForFunction(t=>JSON.parse(document.querySelector('#telemetry').textContent).tick>t,menuTick,{timeout:30000});
 }finally{await mobile.close();}
 console.log('G18_USER_FEEL_BROWSER '+JSON.stringify(results));
}finally{await browser?.close();server.kill();}
