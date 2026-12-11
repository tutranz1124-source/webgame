import {heroScreenshotCrop} from '../experiments/three-lab/engine/crowded-hero-review.mjs';
import {attachmentAcceptance,inheritedBrowserRef} from '../experiments/three-lab/engine/humanoid-attachment-acceptance.mjs';
import {scorePosedClearance,summarizeClearance} from '../experiments/three-lab/engine/humanoid-clearance-evidence.mjs';
// Production preview smoke using an isolated browser profile. Never touches a user's real save.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const host='http://127.0.0.1:4173',key='mutation-mayhem:profile';
// D14/D15 descend from D13; preserve its inherited acceptance contract.
const meleeReview=process.env.GITHUB_REF==='refs/heads/dev/g08-g14d41-melee-weapon-posture-review';
const stabilizationReview=meleeReview||process.env.GITHUB_REF==='refs/heads/dev/g08-g14d40-animation-stabilization-review';
const layerReview=stabilizationReview||process.env.GITHUB_REF==='refs/heads/dev/g08-g14d39-layered-recoil-review';
const velocityReview=layerReview||process.env.GITHUB_REF==='refs/heads/dev/g08-g14d38-velocity-posture-review';
const limbReview=velocityReview||process.env.GITHUB_REF==='refs/heads/dev/g08-g14d37-articulated-enemy-review';
const wristReview=limbReview||process.env.GITHUB_REF==='refs/heads/dev/g08-g14d36-piston-wrist-review';
const choreographyReview=wristReview||process.env.GITHUB_REF==='refs/heads/dev/g08-g14d35-contact-choreography-review';
const livingContactReview=choreographyReview||process.env.GITHUB_REF==='refs/heads/dev/g08-g14d34-living-contact-review';
const linkedContactReview=livingContactReview||process.env.GITHUB_REF==='refs/heads/dev/g08-g14d33-linked-contact-review';
const actualRef=linkedContactReview?'refs/heads/dev/g08-g14d32-contact-trace-host-review':process.env.GITHUB_REF;
const reviewRef=inheritedBrowserRef(actualRef);
const output='preview/g03-smoke';
// D4 descends from D3: retain every inherited browser gate, including archive recovery.
const heroReviewGate=['refs/heads/dev/g08-g13d3-hero-camera-review','refs/heads/dev/g08-g13d4-receipt-host-review','refs/heads/dev/g08-g13d6-hero-face-review','refs/heads/dev/g08-g13d7-hero-torso-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef);
const integrated=['refs/heads/integration/g08','refs/heads/dev/g08-integration-review','refs/heads/dev/g08-d24-archive-integration-review','refs/heads/dev/g08-g13d1-visual-review','refs/heads/dev/g08-g13d2-quality-review','refs/heads/dev/g08-g13d3-hero-camera-review','refs/heads/dev/g08-g13d4-receipt-host-review','refs/heads/dev/g08-g13d6-hero-face-review','refs/heads/dev/g08-g13d7-hero-torso-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef);
await mkdir(output,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
let browser;
const evidence={checks:[],metrics:[],errors:[]};
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const pass=name=>{evidence.checks.push(name);console.log('PASS',name);};
async function ready(){
 for(let i=0;i<80;i++){if(server.exitCode!==null)throw Error('Preview exited');try{if((await fetch(host)).ok)return;}catch{}await delay(250);}
 throw Error('Preview unavailable');
}
function observe(page){page.on('pageerror',e=>evidence.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')evidence.errors.push(m.text());});}
async function gameReady(page){try{await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('HP ')&&!document.querySelector('#restart').disabled,{},{timeout:30000});}catch(e){const state=await page.evaluate(()=>({status:document.querySelector('#status')?.textContent,bootError:document.querySelector('#boot-error')?.textContent,stage:{...document.querySelector('#stage')?.dataset}})).catch(()=>null);console.error('GAME_BOOT_FAILURE',JSON.stringify({url:page.url(),state,errors:evidence.errors.slice(-12)}));throw e;}}
async function requiredGate(page,name){const actual=await page.locator('#stage').getAttribute('data-'+name)==='true';if(integrated)assert.equal(actual,true,'Required integrated gate missing: '+name);return actual;}
async function openSettings(page){const details=page.locator('#advanced-settings');if(!await details.evaluate(el=>el.open))await details.locator('summary').click();}
async function adaptiveSurface(page,count,mapped){
 const handle=await page.waitForFunction(({count,mapped})=>{
  const d=document.querySelector('#stage')?.dataset;if(!d?.organSurface)return false;
  const surface=JSON.parse(d.organSurface),rows=surface.regions.filter(r=>r.tag==='adaptive');
  return surface.enabled===mapped&&rows.reduce((n,r)=>n+r.count,0)===count?{surface,rows,skin:JSON.parse(d.skinTexture)}:false;
 },{count,mapped});
 const actual=await handle.jsonValue();await handle.dispose();
 assert.equal(actual.rows.reduce((n,r)=>n+r.count,0),count);
 assert.equal(actual.skin.textureCount,mapped?3:0);
 for(const row of actual.rows){
  assert.equal(row.uv,true);assert.equal(row.mapped,mapped);assert.equal(row.expectedMapped,mapped);
  if(mapped){
   assert.deepEqual(row.normal,row.expectedNormal);
   // C2 isotropic recipe and C4 directional successor are both supported.
   assert.equal(row.normal[0],.12);assert.ok([.12,.30].includes(row.normal[1]));
  }
 }
 return actual;
}
async function seed(page){await page.addInitScript(({key})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify({version:1,revision:0,gold:100}));},{key});}
async function balance(page){return page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);}
try{
 await ready();
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 // First end-to-end weapon: real rank-one starter, accepted core hit, pose and geometry.
 if(['refs/heads/dev/g08-g14d19-piston-live-review','refs/heads/dev/g08-g14d20-duel-camera-review','refs/heads/dev/g08-g14d21-spine-live-review','refs/heads/dev/g08-g14d23-bridge-live-review','refs/heads/dev/g08-g14d24-spine-yaw-review','refs/heads/dev/g08-g14d25-grounded-bridge-review','refs/heads/dev/g08-g14d26-combat-consolidation-review','refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  const rows=[],url=host+'/?practice=1&g08=1&profile=1&director=1&heroCamera=1&heroFraming=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1&humanoidJointDeformation=1&humanoidPalette=infernal&pistonReview=1&pistonFixture=1&preset=piston-fist';
  const save=()=>writeFile(output+'/g14-live-piston.json',JSON.stringify({commit:process.env.GITHUB_SHA,rows,scope:'real core rank-one starter, accepted hit and rendered pose; practice only'},null,2));
  try{
   await seed(page);
   await page.goto(url);await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-piston-review'),'true');
   const savedProfile=await page.evaluate(k=>localStorage.getItem(k),key);assert.deepEqual(JSON.parse(savedProfile),{version:1,revision:0,gold:100});assert.equal(await page.locator('#preset').inputValue(),'piston-fist');
   const h=await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.pistonEvidence??'null');return v?.rank===1&&v.spit===0&&v.art?.mode==='piston'&&v.mode==='articulated'&&v.receipt?.target?.hpDamage>0&&v.motion?.piston?.id===v.receipt.attackId?v:false;},{},{timeout:30000});
   const active=await h.jsonValue();await h.dispose();rows.push({label:'accepted',active});await save();
   assert.equal(active.art.triangles,720);assert.equal(active.art.vertices,active.handGeometryVertices);assert.ok(active.accepted.some(a=>a.weapon==='pistonFist'&&a.id===active.receipt.attackId));assert.ok(active.receiptCount>=1);
   await page.screenshot({path:output+'/g14-live-piston.png'});
   await page.locator('#pause').click();await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.pistonEvidence??'null')?.paused===true);
   const paused=JSON.parse(await page.locator('#stage').getAttribute('data-piston-evidence'));await page.waitForTimeout(250);const held=JSON.parse(await page.locator('#stage').getAttribute('data-piston-evidence'));assert.equal(held.time,paused.time);assert.equal(held.receiptCount,paused.receiptCount);
   rows.push({label:'paused',paused,held});await save();
   // Cancel first: the exact paused run, preset and accepted receipt must survive.
   const dialogs=[];
   const changePreset=async accept=>{
    const handle=async d=>{dialogs.push({type:d.type(),message:d.message(),accept});if(accept&&d.type()==='confirm'&&d.message().startsWith('Abandon this run and forfeit '))await d.accept();else await d.dismiss();};
    page.on('dialog',handle);try{await page.locator('#preset').selectOption('base');}finally{page.off('dialog',handle);}
   };
   await changePreset(false);
   assert.equal(await page.locator('#preset').inputValue(),'piston-fist');
   const cancelled=JSON.parse(await page.locator('#stage').getAttribute('data-piston-evidence'));
   assert.equal(cancelled.runId,held.runId);assert.equal(cancelled.paused,true);assert.equal(cancelled.time,held.time);assert.equal(cancelled.receiptCount,held.receiptCount);assert.equal(cancelled.rank,1);
   rows.push({label:'cancelled',cancelled,dialogs:[...dialogs]});await save();
   assert.equal(dialogs.length,1);assert.equal(dialogs[0].type,'confirm');assert.match(dialogs[0].message,/^Abandon this run and forfeit /);
   await changePreset(true);assert.equal(await page.locator('#preset').inputValue(),'base');await gameReady(page);await page.waitForFunction(runId=>{const v=JSON.parse(document.querySelector('#stage').dataset.pistonEvidence??'null');return v?.runId>runId&&v.rank===0&&v.spit===1&&v.receiptCount===0;},active.runId);assert.equal(dialogs.length,2);assert.equal(dialogs[1].type,'confirm');assert.match(dialogs[1].message,/^Abandon this run and forfeit /);rows.push({label:'base',value:JSON.parse(await page.locator('#stage').getAttribute('data-piston-evidence'))});
   assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:run-archive')),null);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),savedProfile);
   await save();pass('G14D19 actual Piston starter core receipt, animated right hand and reversible gauntlet');
   if(meleeReview){
    await page.goto(url+'&meleePosture=1');await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-melee-posture-review'),'true');await page.locator('#auto').uncheck();
    try{
     const h=await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.pistonEvidence??'null');return v?.receipt?.target?.hpDamage>0&&v.meleePosture?.clips?.some(c=>c.weapon==='pistonFist'&&c.attackId===v.receipt.attackId&&c.weight>0)&&v.mode==='articulated'&&v.art?.mode==='piston'?v:false;},{},{timeout:30000});
     const v=await h.jsonValue();await h.dispose();assert.deepEqual(v.appliedBody,v.meleePosture.body);assert.ok(v.meleePosture.bodyY<0&&v.meleePosture.bodyY>=-1&&Math.abs(v.meleePosture.pitch)<=.11&&Math.abs(v.meleePosture.roll)<=.10);assert.ok(v.accepted.some(a=>a.id===v.receipt.attackId&&a.weapon==='pistonFist'));rows.push({label:'accepted melee torso and rendered Piston',value:v});await save();await page.screenshot({path:output+'/g14-melee-piston.png'});
     await page.locator('#reduced').check();const q=await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.pistonEvidence??'null');return v?.reduced&&v.meleePosture?.clips?.length===0?v:false;});const muted=await q.jsonValue();await q.dispose();assert.equal(muted.meleePosture.bodyY,0);assert.equal(muted.meleePosture.pitch,0);assert.equal(muted.meleePosture.roll,0);await page.locator('#reduced').uncheck();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),savedProfile);pass('G14D41 accepted Piston melee torso, actual rig and reduced-motion suppression');
    }catch(e){rows.push({label:'melee acceptance failure',error:String(e),value:await page.locator('#stage').getAttribute('data-piston-evidence')});await save();throw e;}
   }
   if(layerReview){
    const layerURL=url+'&heroDanger=1&combatStage=duel&visualLighting=1&visualContact=1&groundedCombat=1&combatTrace=1&contactTrace=1&contactChoreography=1&combatLayering=1';
    const startLayer=async()=>{await page.goto(layerURL);await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-combat-layer-review'),'true');await page.locator('#auto').uncheck();assert.equal(await page.locator('#auto').isChecked(),false);};
    const capture=async incoming=>{const h=await page.waitForFunction(incoming=>{const rows=JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]');for(const r of rows){const e=r.enemies.find(e=>e.target===99601),layer=e?.combatLayer;if(!layer)continue;if(incoming){const c=r.contacts.find(c=>c.linked&&c.actorId===e.target&&c.id===layer.contactId);if(c&&Math.hypot(layer.accent.armSide,layer.accent.armForward,layer.accent.armLift)>0)return {r,e,c};}else{const hit=r.events.find(x=>x.target===e.target&&!x.dead&&x.id===layer.impactId);if(hit&&layer.angularMode==='replace'&&Math.hypot(layer.accent.pitch,layer.accent.roll)>0)return {r,e,hit};}}return false;},incoming,{timeout:30000});const v=await h.jsonValue();await h.dispose();rows.push({label:incoming?'layered actual enemy source strike':'layered actual enemy HP angular replacement',value:v});await save();return v;};
    try{await startLayer();const hit=await capture(false);assert.equal(hit.e.combatLayer.legacyRollApplied,0);assert.ok(Math.abs(hit.e.combatLayer.accent.pitch)<=.22&&Math.abs(hit.e.combatLayer.accent.roll)<=.24);assert.ok(hit.e.combatLayer.applied.every(Number.isFinite));assert.ok(Math.abs(hit.e.rotation[0]-hit.e.combatLayer.applied[1])<1e-7&&Math.abs(hit.e.rotation[2]-hit.e.combatLayer.applied[2])<1e-7&&Math.abs(hit.e.body[1]-hit.e.combatLayer.applied[0])<1e-7);
    await startLayer();const source=await capture(true);assert.equal(source.c.id,source.e.combatLayer.contactId);assert.ok(source.e.impactIds.every(Number.isSafeInteger));assert.ok(Math.abs(source.e.rotation[0]-source.e.combatLayer.applied[1])<1e-7&&Math.abs(source.e.rotation[2]-source.e.combatLayer.applied[2])<1e-7);await page.screenshot({path:output+'/g14-layered-enemy.png'});assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),savedProfile);pass('G14D39 actual fixture enemy angular replacement and accepted source contact');}catch(e){rows.push({label:'layered enemy acceptance failure',error:String(e),value:await page.evaluate(()=>JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]')).catch(()=>[])});await save();throw e;}
   }
   if(velocityReview){
    const vurl=url.replace('&pistonFixture=1','')+'&heroDanger=1&combatStage=duel&battlefield=bridge&bridgeOpening=paced&bridgeSize=compact&groundedCombat=1&velocityPosture=1';
    await page.goto(vurl);await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-bridge-review'),'true');assert.equal(await page.locator('#stage').getAttribute('data-bridge-size'),'compact');assert.equal(await page.locator('#stage').getAttribute('data-velocity-review'),'true');assert.equal(await page.locator('#auto').isChecked(),false);
    const captures=[];
    const capture=async mode=>{const h=await page.waitForFunction(mode=>{const v=JSON.parse(document.querySelector('#stage').dataset.velocityEvidence??'null'),p=v?.player;if(!p||!v.feet||v.feet.floorBottoms.some(y=>y< -1e-5))return false;const magnitude=Math.hypot(p.pitch,p.roll);if(mode==='move')return p.moving&&p.speed>0&&magnitude>.002?v:false;if(mode==='settle')return !p.moving&&p.speed<1e-5&&p.settling?v:false;if(mode==='neutral')return !p.moving&&!p.settling&&magnitude===0?v:false;if(mode==='reduced')return v.reduced&&p.pitch===0&&p.roll===0&&p.bodyY===0?v:false;return false;},mode,{timeout:10000});const v=await h.jsonValue();await h.dispose();captures.push({mode,v});rows.push({label:'actual velocity '+mode,value:v});await save();return v;};
    try{
     await capture('neutral');await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.down('d');try{await capture('move');}finally{await page.keyboard.up('d');}
     await capture('settle');await capture('neutral');
     await page.keyboard.down('s');try{await capture('move');}finally{await page.keyboard.up('s');}
     await page.locator('#reduced').check();await capture('reduced');await page.screenshot({path:output+'/g14-velocity-reduced.png'});await page.locator('#reduced').uncheck();
     assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),savedProfile);assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:run-archive')),null);pass('G14D38 actual compact fixed-step movement, braking, direction change and reduced pose');
    }catch(e){rows.push({label:'velocity acceptance failure',error:String(e),value:await page.locator('#stage').getAttribute('data-velocity-evidence')});await save();throw e;}
   }
   if(wristReview){
    await page.goto(url+'&pistonWrist=1');await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-piston-wrist-review'),'true');
    let h;try{h=await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.pistonEvidence??'null');return v?.art?.mode==='piston'&&v.wristAlignment?.mode==='aligned'&&v.receipt?.target?.hpDamage>0&&v.motion?.piston?.id===v.receipt.attackId?v:false;},{},{timeout:30000});}catch(e){rows.push({label:'wrist acceptance failure',error:String(e),value:JSON.parse(await page.locator('#stage').getAttribute('data-piston-evidence')??'null')});await save();throw e;}
    const v=await h.jsonValue();await h.dispose();assert.deepEqual(v.handQuaternion,v.wristAlignment.quaternion);assert.deepEqual(v.hand,v.wristAlignment.wrist);assert.ok(v.wristAlignment.bottom>=-1e-6);assert.ok(Math.abs(Math.hypot(...v.handQuaternion)-1)<1e-6);
    rows.push({label:'actual accepted wrist-aligned Piston hit',value:v});await save();await page.screenshot({path:output+'/g14-piston-wrist.png'});
    await page.goto(url);await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-piston-wrist-review'),'false');
    const old=await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.pistonEvidence??'null');return v?.art?.mode==='piston'?v:false;});const legacy=await old.jsonValue();await old.dispose();assert.deepEqual(legacy.handQuaternion,[0,0,0,1]);assert.equal(legacy.wristAlignment.mode,'disabled');assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),savedProfile);pass('G14D36 actual solved wrist alignment, rotated clearance and opt-out');
   }
  }finally{await save();await c.close();}
 }
 // D20: actual stationary duel practice; camera is visual only.
 if(['refs/heads/dev/g08-g14d20-duel-camera-review','refs/heads/dev/g08-g14d21-spine-live-review','refs/heads/dev/g08-g14d23-bridge-live-review','refs/heads/dev/g08-g14d24-spine-yaw-review','refs/heads/dev/g08-g14d25-grounded-bridge-review','refs/heads/dev/g08-g14d26-combat-consolidation-review','refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
  const rows=[],url=host+'/?practice=1&g08=1&profile=1&director=1&heroCamera=1&heroFraming=1&heroDanger=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1&humanoidJointDeformation=1&humanoidPalette=infernal&visualLighting=1&visualContact=1&arenaContrast=1&pistonReview=1&pistonFixture=1&preset=piston-fist&combatStage=duel&duelEvidence=1';
  const save=()=>writeFile(output+'/g14-duel-camera.json',JSON.stringify({commit:process.env.GITHUB_SHA,rows,scope:'actual stationary practice in existing arena; presentation experiment only'},null,2));
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const c=await browser.newContext({viewport,reducedMotion:'no-preference',deviceScaleFactor:1}),page=await c.newPage();observe(page);
   try{
    await page.goto(url);await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-duel-camera'),'true');assert.equal(await page.locator('#stage').getAttribute('data-duel-diagnostics'),'true');assert.equal(await page.locator('#auto').isChecked(),false);
    const first=await page.waitForFunction(()=>{const e=JSON.parse(document.querySelector('#stage').dataset.duelEvidence??'null');return e?.bounds?.vertices>0?e:false;});
    const initial=await first.jsonValue();await first.dispose();
    const hit=await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,e=JSON.parse(d.duelEvidence??'null'),p=JSON.parse(d.pistonEvidence??'null');return e?.bounds?.vertices>0&&p?.receipt?.target?.hpDamage>0&&p?.art?.mode==='piston'&&p.motion?.piston?.id===p.receipt.attackId?{e,p}:false;},{},{timeout:30000});
    const active=await hit.jsonValue();await hit.dispose();rows.push({viewport,initial,active});await save();
    assert.equal(active.e.automaticMovement,false);assert.deepEqual(active.e.position,initial.position);assert.equal(active.e.camera.mode,'hero');assert.ok(active.e.offset[0]>0&&active.e.bounds.heightFraction>0);assert.ok(active.p.receiptCount>=1);
    await page.screenshot({path:output+'/g14-duel-'+viewport.width+'.png'});
    // Idle-first is not movement-locked: check manual input on desktop only.
    if(viewport.width>viewport.height){
     await page.evaluate(()=>document.activeElement?.blur());
     await page.keyboard.down('d');
     try{
      const moved=await page.waitForFunction(start=>{const e=JSON.parse(document.querySelector('#stage').dataset.duelEvidence??'null');return e&&!e.automaticMovement&&e.position.x>start.x+1?e:false;},active.e.position,{timeout:10000});
      rows.push({label:'manual-movement',value:await moved.jsonValue()});await moved.dispose();
     }finally{await page.keyboard.up('d');}
     await page.goto(url.replace('&duelEvidence=1',''));await gameReady(page);
     assert.equal(await page.locator('#stage').getAttribute('data-duel-camera'),'true');assert.equal(await page.locator('#stage').getAttribute('data-duel-diagnostics'),'false');
     await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,p=JSON.parse(d.pistonEvidence??'null');return p?.receipt?.target?.hpDamage>0&&p.art?.mode==='piston';},{},{timeout:30000});
     assert.equal(await page.locator('#stage').getAttribute('data-duel-evidence'),null);assert.equal(await page.locator('#auto').isChecked(),false);
     rows.push({label:'normal-duel-no-exact-capture',accepted:true});
    }
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:run-archive')),null);
   }finally{await save();await c.close();}
  }
  pass('G14D20 stationary Piston practice in side-oriented desktop and portrait duel camera');
 }
 // D23: real bridge encounter, no injected enemies, deck matches authoritative bounds.
 if(['refs/heads/dev/g08-g14d23-bridge-live-review','refs/heads/dev/g08-g14d24-spine-yaw-review','refs/heads/dev/g08-g14d25-grounded-bridge-review','refs/heads/dev/g08-g14d26-combat-consolidation-review','refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
  const grounded=['refs/heads/dev/g08-g14d25-grounded-bridge-review','refs/heads/dev/g08-g14d26-combat-consolidation-review','refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef);
  const rows=[],url=host+'/?practice=1&g08=1&profile=1&director=1&heroCamera=1&heroFraming=1&heroDanger=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1&humanoidJointDeformation=1&humanoidPalette=infernal&visualLighting=1&visualContact=1&pistonReview=1&preset=piston-fist&combatStage=duel&battlefield=bridge'+(grounded?'&groundedCombat=1':'');
  const save=()=>writeFile(output+'/g14-live-bridge.json',JSON.stringify({commit:process.env.GITHUB_SHA,scope:livingContactReview?'separate live unmodified bridge and controlled existing high-HP fixture; not equivalent populations':'actual unseeded-host stationary bridge combat; no fixture enemies; visual bounds match core',rows},null,2));
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   await page.goto(url);await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-bridge-review'),'true');assert.equal(await page.locator('#stage').getAttribute('data-bridge-mode'),'bridge');assert.equal(await page.locator('#auto').isChecked(),false);
   const initial=await page.waitForFunction(()=>{const b=JSON.parse(document.querySelector('#stage').dataset.bridgeEvidence??'null');return b?.battlefield==='bridge'?b:false;});
   const first=await initial.jsonValue();await initial.dispose();rows.push({label:'initial',value:first});await save();
   assert.equal(first.openingMode,'standard');assert.equal(first.wave,null);assert.equal(first.bridgeSize,'wide');
   assert.deepEqual(first.bounds,{minX:300,maxX:900,minZ:510,maxZ:690});assert.deepEqual(first.visual.bounds,first.bounds);assert.deepEqual(first.visual.legacyVisible,[false,false,false]);assert.equal(first.visual.drawBudget,3);assert.deepEqual(first.position,{x:600,y:600});
   assert.equal(await page.locator('#stage').getAttribute('data-grounded-bridge-review'),String(grounded));
   const hit=await page.waitForFunction(grounded=>{const d=document.querySelector('#stage').dataset,b=JSON.parse(d.bridgeEvidence??'null'),p=JSON.parse(d.pistonEvidence??'null');return b?.counts.enemies>0&&p?.receipt?.target?.hpDamage>0&&p.art?.mode==='piston'&&(!grounded||(p.grounded?.delta?.[0]<-0.01&&p.motion?.piston&&p.mode==='articulated'))?{b,p}:false;},grounded,{timeout:90000});
   const active=await hit.jsonValue();await hit.dispose();rows.push({label:'actual hit',value:active});await save();assert.equal(active.b.playerInside,true);assert.equal(active.b.auto,false);assert.deepEqual(active.b.position,first.position);assert.equal(active.b.outside.enemies,0);assert.equal(active.b.outside.pickups,0);
   if(grounded){assert.ok(active.p.grounded.enabled);assert.ok(active.p.grounded.delta.every(Number.isFinite));assert.ok(active.p.grounded.delta[0]>=-.65*1.2-1e-8);assert.deepEqual(active.p.appliedBody,active.p.grounded.body);}
   await page.screenshot({path:output+'/g14-live-bridge.png'});
   const dialogs=[];page.on('dialog',d=>{dialogs.push(d.message());return d.accept();});await page.locator('#preset').selectOption('base');assert.equal(await page.locator('#preset').inputValue(),'base');assert.equal(await page.locator('#stage').getAttribute('data-bridge-mode'),'arena');assert.ok(dialogs.some(s=>s.includes('Abandon this run')));assert.equal(await page.locator('#stage').getAttribute('data-bridge-evidence'),null);
   assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:profile')),null);assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:run-archive')),null);rows.push({label:'restored arena'});await save();
   if(['refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
    await page.goto(url+'&focusedEnemies=1');await gameReady(page);
    assert.equal(await page.locator('#stage').getAttribute('data-focused-enemy-review'),'true');
    const sample=await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,f=JSON.parse(d.focusedEnemyEvidence??'null');return f?.focused>0?f:false;},{},{timeout:30000});
    const focused=await sample.jsonValue();await sample.dispose();assert.ok(focused.triangles>0);assert.ok(focused.maxLift>=0&&focused.maxLift<=3);rows.push({label:'focused approach',value:focused});await save();
    await page.screenshot({path:output+'/g14-focused-bridge.png'});
    const receipt=await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,p=JSON.parse(d.pistonEvidence??'null'),f=JSON.parse(d.focusedEnemyEvidence??'null');return p?.receipt?.target?.hpDamage>0&&f?{p,f}:false;},{},{timeout:90000});
    rows.push({label:'focused accepted hit',value:await receipt.jsonValue()});await receipt.dispose();await save();
    await page.locator('#preset').selectOption('base');assert.equal(await page.locator('#stage').getAttribute('data-bridge-mode'),'arena');assert.equal(await page.locator('#stage').getAttribute('data-focused-enemy-evidence'),null);assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:profile')),null);
    pass('G14D27 actual focused bridge enemy and accepted combat, arena fallback');
    if(limbReview){
     await page.goto(url+'&bridgeOpening=paced&bridgeSize=compact&focusedLimbs=1&combatTrace=1&contactTrace=1&contactChoreography=1');await gameReady(page);
     assert.equal(await page.locator('#stage').getAttribute('data-focused-limb-review'),'true');assert.equal(await page.locator('#stage').getAttribute('data-focused-enemy-review'),'false');
     let h;try{h=await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.focusedLimbEvidence??'null');return v?.moving>0&&v.sample?.moving&&v.sample.replacementVisible?v:false;},{},{timeout:30000});}catch(e){rows.push({label:'articulated approach failure',error:String(e),value:await page.locator('#stage').getAttribute('data-focused-limb-evidence')});await save();throw e;}
     const v=await h.jsonValue();await h.dispose();assert.equal(v.sample.visibleLimbs,0);assert.equal(v.sample.triangles,144);assert.ok(v.sample.bodyVisible&&v.sample.coreVisible&&v.sample.handsVisible&&v.sample.shadowVisible);rows.push({label:'actual moving articulated ordinary enemy',value:v});await save();await page.screenshot({path:output+'/g14-articulated-enemy-approach.png'});
     let contact;try{contact=await page.waitForFunction(()=>{const rows=JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]');for(const r of rows)for(const c of r.contacts){const e=r.enemies.find(e=>e.target===c.actorId);if(c.linked&&e?.focusedLimbs?.critical&&e.focusedLimbs.mode==='legacy'&&e.choreography?.strike?.receiptId===c.id)return {r,c,e};}return false;},{},{timeout:90000});}catch(e){rows.push({label:'articulated critical fallback failure',error:String(e),value:await page.evaluate(()=>JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]')).catch(()=>[])});await save();throw e;}
     const pair=await contact.jsonValue();await contact.dispose();assert.equal(pair.e.focusedLimbs.visibleLimbs,6);assert.equal(pair.e.focusedLimbs.replacementVisible,false);assert.ok(pair.e.focusedLimbs.bodyVisible&&pair.e.focusedLimbs.handsVisible);rows.push({label:'actual source-linked attack full rig fallback',value:pair});await save();await page.screenshot({path:output+'/g14-articulated-enemy-contact.png'});
     await page.locator('#preset').selectOption('base');assert.equal(await page.locator('#stage').getAttribute('data-focused-limb-evidence'),null);assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:profile')),null);
     pass('G14D37 live articulated enemy approach, source-linked full rig contact and arena reset');
    }
   }
   pass('G14D23 actual bridge core bounds, matching deck, stationary accepted Piston hit and arena restore');
   if(['refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
    await page.goto(url+'&bridgeAuto=anchored');await gameReady(page);
    assert.equal(await page.locator('#stage').getAttribute('data-bridge-auto-mode'),'anchored');assert.equal(await page.locator('#auto').isChecked(),false);
    await page.locator('#auto').check();
    const hold=await page.waitForFunction(()=>{const b=JSON.parse(document.querySelector('#stage').dataset.bridgeEvidence??'null');return b?.auto===true&&b.autoMode==='anchored'&&b.counts.enemies>0&&b.position.x===600&&b.position.y===600?b:false;},{},{timeout:30000});
    const holding=await hold.jsonValue();await hold.dispose();assert.equal(holding.playerInside,true);rows.push({label:'anchored hold with live enemy',value:holding});await save();
    const h=await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,b=JSON.parse(d.bridgeEvidence??'null'),p=JSON.parse(d.pistonEvidence??'null');return b?.auto===true&&b.autoMode==='anchored'&&b.playerInside&&p?.receipt?.target?.hpDamage>0&&p.art?.mode==='piston'?{b,p}:false;},{},{timeout:90000});
    const anchored=await h.jsonValue();await h.dispose();rows.push({label:'anchored actual hit',value:anchored});await save();
    assert.deepEqual(anchored.b.bounds,first.bounds);assert.equal(anchored.b.outside.enemies,0);await page.screenshot({path:output+'/g14-anchored-bridge.png'});
    await page.evaluate(()=>document.activeElement?.blur());const direction=anchored.b.position.x<=600?'d':'a';const sign=direction==='d'?1:-1;
    await page.keyboard.down(direction);
    try{const moved=await page.waitForFunction(({sign,start})=>{const b=JSON.parse(document.querySelector('#stage').dataset.bridgeEvidence??'null');return b?.auto===false&&b.playerInside&&(b.position.x-start)*sign>1?b:false;},{sign,start:anchored.b.position.x},{timeout:10000});rows.push({label:'anchored manual movement',value:await moved.jsonValue()});await moved.dispose();}finally{await page.keyboard.up(direction);}
    await page.locator('#preset').selectOption('base');assert.equal(await page.locator('#stage').getAttribute('data-bridge-mode'),'arena');assert.equal(await page.locator('#stage').getAttribute('data-bridge-auto-mode'),'standard');assert.equal(await page.locator('#stage').getAttribute('data-bridge-evidence'),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:profile')),null);assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:run-archive')),null);
    rows.push({label:'anchored manual override and arena reset'});await save();pass('G14D28 anchored auto holds under live approach, accepted hit, actual manual movement and arena reset');
   }
   if(['refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
    await page.goto(url+'&bridgeOpening=paced');await gameReady(page);
    assert.equal(await page.locator('#stage').getAttribute('data-bridge-opening-mode'),'paced');assert.equal(await page.locator('#auto').isChecked(),false);
    const h=await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,b=JSON.parse(d.bridgeEvidence??'null'),p=JSON.parse(d.pistonEvidence??'null');return b?.openingMode==='paced'&&b.elapsed<20&&b.wave?.phase==='pressure'&&b.wave.interval===1.8&&b.counts.enemies>0&&p?.receipt?.target?.hpDamage>0&&p.art?.mode==='piston'?{b,p}:false;},{},{timeout:90000});
    const paced=await h.jsonValue();await h.dispose();rows.push({label:'paced stationary accepted hit',value:paced});await save();
    assert.deepEqual(paced.b.bounds,first.bounds);assert.deepEqual(paced.b.position,first.position);assert.equal(paced.b.auto,false);assert.equal(paced.b.outside.enemies,0);assert.equal(paced.b.playerInside,true);
    await page.screenshot({path:output+'/g14-paced-bridge.png'});
    await page.locator('#preset').selectOption('base');assert.equal(await page.locator('#stage').getAttribute('data-bridge-mode'),'arena');assert.equal(await page.locator('#stage').getAttribute('data-bridge-opening-mode'),'standard');
    assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:profile')),null);assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:run-archive')),null);
    rows.push({label:'paced arena reset'});await save();pass('G14D28 actual paced stationary bridge accepted hit and arena reset');
   }
   const wideTraceGate=async()=>{
   if(['refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
    await page.goto(livingContactReview?url.replace('&battlefield=bridge','')+'&pistonFixture=1&combatTrace=1&contactTrace=1'+(choreographyReview?'&contactChoreography=1':''):url+'&bridgeOpening=paced&combatTrace=1&enemyDirector=1'+(linkedContactReview?'&contactTrace=1':''));await gameReady(page);
    assert.equal(await page.locator('#stage').getAttribute('data-combat-trace-review'),'true');if(livingContactReview){await page.locator('#auto').uncheck();}else assert.equal(await page.locator('#auto').isChecked(),false);
    // Capture bounded real simulation-frame sequences, not synthetic hits.
    const capture=async incoming=>{
     const h=await page.waitForFunction(({incoming,fixture})=>{
      const rows=JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]');
      for(const row of rows)for(const event of row.events){
       if(event.dead||!(event.amount>0)||(incoming?event.target!==-1:event.target<0))continue;
       if(fixture&&(row.scope!=='existing-piston-fixture'||(!incoming&&event.target!==99601)))continue;
       const source=fixture&&incoming?row.contacts.find(c=>c.linked&&c.actorId===99601&&c.targetId===-1&&c.impactId===event.id&&c.hpDamage===event.amount&&c.born===event.born&&c.fatal===event.dead):null;
       if(fixture&&incoming&&(!source||!row.enemies.some(e=>e.target===source.actorId&&e.coreMotion?.actorId===source.actorId)))continue;
       const get=r=>event.target===-1?r.player:r.enemies.find(e=>e.target===event.target);
       const contact=get(row);if(!contact?.visible||!contact.impactIds.includes(event.id))continue;
       const receipt=incoming?null:row.piston.find(p=>p.target?.impactId===event.id&&p.target.id===event.target&&p.target.hpDamage===event.amount);
       if(!incoming&&!receipt)continue;
       const before=rows.filter(r=>r.time<event.born&&get(r)?.visible).at(-1);
       const after=rows.find(r=>r.time>=event.born+(fixture ? .36 : .34)&&get(r)?.visible&&!get(r).impactIds.includes(event.id));
       if(!before||!after||(fixture&&!(get(before).hp>contact.hp)))continue;
       const sequence=rows.filter(r=>r.time>=before.time&&r.time<=after.time).map(r=>({time:r.time,actor:get(r)??null,motion:r.motion,player:r.player}));
       if((!fixture||sequence.length>=4)&&sequence.some(r=>r.actor?.impactIds.includes(event.id)&&Math.hypot(r.actor.body[0],r.actor.body[2])>1e-5))return {event,receipt,source,sequence};
      }return false;
     },{incoming,fixture:livingContactReview},{timeout:livingContactReview?30000:90000});const value=await h.jsonValue();await h.dispose();return value;
    };
    const diagnostic=async(label,error)=>{rows.push({label,error:String(error),value:await page.evaluate(()=>JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]')).catch(()=>[])});await save();};
    const outgoing=await capture(false).catch(async e=>{await diagnostic('outgoing trace timeout',e);throw e;});rows.push({label:livingContactReview?'controlled living fixture player to enemy contact sequence':'player to enemy contact sequence',value:outgoing});await save();assert.equal(outgoing.receipt.target.impactId,outgoing.event.id);
    const incoming=await capture(true).catch(async e=>{await diagnostic('incoming trace timeout',e);throw e;});rows.push({label:livingContactReview?'controlled living fixture source-linked enemy to player contact sequence':'enemy to player contact sequence',value:incoming});await save();assert.equal(incoming.event.target,-1);
    if(choreographyReview){assert.equal(await page.locator('#stage').getAttribute('data-contact-choreography-review'),'true');const h=await page.waitForFunction(()=>{const rows=JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]');for(const r of rows)for(const c of r.contacts){const e=r.enemies.find(e=>e.target===c.actorId);if(c.linked&&e?.choreography?.strike?.receiptId===c.id&&e.choreography.strike.impactId===c.impactId&&e.choreography.strike.weight>0)return {r,c,e};}return false;},{},{timeout:30000});rows.push({label:'actual ordinary enemy contact follow-through',value:await h.jsonValue()});await h.dispose();await save();}
    await page.screenshot({path:output+'/g14-combat-trace.png'});
    // Fresh run for real input movement, turn and stop, separate from damage capture.
    await page.goto(url+'&bridgeOpening=paced&combatTrace=1');await gameReady(page);
    const position=async()=>JSON.parse(await page.locator('#stage').getAttribute('data-combat-trace')).at(-1).player.position;
    await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]').length>0);
    const start=await position();await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.down('d');
    try{await page.waitForFunction(x=>JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]').some(r=>r.player.gait.moving&&r.player.position[0]>x+8),start[0],{timeout:10000});}finally{await page.keyboard.up('d');}
    const stopped=await page.waitForFunction(x=>{const r=JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]').at(-1);return r&&!r.player.gait.moving&&r.player.position[0]>x+8?r:false;},start[0],{timeout:10000});const stop=await stopped.jsonValue();await stopped.dispose();
    await page.keyboard.down('a');try{await page.waitForFunction(x=>{const r=JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]').at(-1);return r?.player.gait.moving&&r.player.position[0]<x-5;},stop.player.position[0],{timeout:10000});}finally{await page.keyboard.up('a');}
    rows.push({label:'manual movement stop reverse',value:JSON.parse(await page.locator('#stage').getAttribute('data-combat-trace'))});await save();
    await page.locator('#preset').selectOption('base');assert.equal(await page.locator('#stage').getAttribute('data-combat-trace'),null);assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:profile')),null);
    pass('G14D30 live bidirectional HP impacts with posed frame sequences and manual movement');
   }
   };
   const compactTraceGate=async()=>{
   if(['refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
    const compactURL=url+'&bridgeOpening=paced&bridgeSize=compact'+(actualRef==='refs/heads/dev/g08-g14d32-contact-trace-host-review'?'&combatTrace=1&contactTrace=1':'');
    for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
     await page.setViewportSize(viewport);await page.goto(compactURL);await gameReady(page);
     assert.equal(await page.locator('#stage').getAttribute('data-bridge-size'),'compact');assert.equal(await page.locator('#stage').getAttribute('data-bridge-opening-mode'),'paced');assert.equal(await page.locator('#auto').isChecked(),false);
     const h=await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,b=JSON.parse(d.bridgeEvidence??'null'),p=JSON.parse(d.pistonEvidence??'null');return b?.bridgeSize==='compact'&&b.counts.enemies>0&&p?.receipt?.target?.hpDamage>0&&p.art?.mode==='piston'?{b,p}:false;},{},{timeout:90000});
     const active=await h.jsonValue();await h.dispose();rows.push({label:'compact accepted hit',viewport,value:active});await save();
     assert.deepEqual(active.b.bounds,{minX:420,maxX:780,minZ:530,maxZ:670});assert.deepEqual(active.b.visual.bounds,active.b.bounds);assert.deepEqual(active.b.visual.legacyVisible,[false,false,false]);assert.equal(active.b.visual.drawBudget,3);assert.deepEqual(active.b.position,{x:600,y:600});assert.equal(active.b.playerInside,true);assert.equal(active.b.outside.enemies,0);assert.equal(active.b.auto,false);
     if(actualRef==='refs/heads/dev/g08-g14d32-contact-trace-host-review'){
      const traced=await page.waitForFunction(()=>{const rows=JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]');return rows.find(r=>r.piston.some(p=>p.target?.hpDamage>0&&r.events.some(e=>e.id===p.target.impactId&&e.target===p.target.id&&e.amount===p.target.hpDamage)))??false;},{},{timeout:30000});
      const sample=await traced.jsonValue();await traced.dispose();if(linkedContactReview){
       assert.equal(sample.contactStatus,'available');assert.equal(sample.player.coreMotion.actorId,-1);assert.ok(sample.player.coreMotion.speed<1e-7);assert.ok(sample.enemies.every(e=>e.coreMotion?.actorId===e.target));
       rows.push({label:'compact outgoing exact HP receipt and fixed-step velocity',viewport,value:sample});await save();
       let incoming;
       try{incoming=await page.waitForFunction(()=>{const rows=JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]');for(const r of rows)for(const c of r.contacts??[]){const e=r.events.find(e=>e.id===c.impactId&&e.target===-1&&e.amount===c.hpDamage&&e.born===c.born&&e.dead===c.fatal);const actor=r.enemies.find(e=>e.target===c.actorId);if(c.linked&&e&&actor?.coreMotion?.actorId===c.actorId&&r.player.impactIds.includes(e.id))return {r,c,e,actor};}return false;},{},{timeout:90000});}
       catch(e){rows.push({label:'compact linked incoming timeout',viewport,error:String(e),value:await page.evaluate(()=>JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]')).catch(()=>[])});await save();throw e;}
       const pair=await incoming.jsonValue();await incoming.dispose();assert.equal(pair.c.actorId,pair.actor.target);assert.equal(pair.c.impactId,pair.e.id);assert.equal(pair.r.contactGap,false);assert.equal(pair.r.player.coreMotion.actorId,-1);rows.push({label:'compact source-linked incoming actual contact and posed victim',viewport,value:pair});await save();
      }else{assert.equal(sample.contactStatus,'unsupported');assert.deepEqual(sample.contacts,[]);assert.equal(sample.player.coreMotion,null);assert.ok(sample.enemies.every(e=>e.coreMotion===null));rows.push({label:'compact real HP trace, unavailable contact API fallback',viewport,value:sample});await save();}
     }
     await page.screenshot({path:output+'/g14-compact-'+viewport.width+'.png'});
     await page.locator('#preset').selectOption('base');assert.equal(await page.locator('#stage').getAttribute('data-bridge-mode'),'arena');assert.equal(await page.locator('#stage').getAttribute('data-bridge-size'),'arena');assert.equal(await page.locator('#stage').getAttribute('data-bridge-evidence'),null);
     assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:profile')),null);assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:run-archive')),null);
    }
    await page.setViewportSize({width:1280,height:800});await page.goto(url+'&bridgeSize=compact');await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-bridge-size'),'wide');
    rows.push({label:'compact without paced opening retains wide'});await save();pass('G14D30 actual compact bridge matched deck, stationary hits desktop and portrait, arena reset and wide fallback');
   }
   };
   if(livingContactReview){
    const failures=[];for(const [name,gate] of [['living fixture and movement',wideTraceGate],['live compact bridge',compactTraceGate]]){try{await gate();}catch(e){failures.push(e);rows.push({label:name+' failure',error:String(e),value:await page.evaluate(()=>JSON.parse(document.querySelector('#stage').dataset.combatTrace??'[]')).catch(()=>[])});await save();await page.screenshot({path:output+'/g14-'+name.replaceAll(' ','-')+'-failure.png'}).catch(()=>{});}}
    if(failures.length)throw new AggregateError(failures,'Combat evidence acceptance failed');
   }else if(linkedContactReview){await compactTraceGate();await wideTraceGate();}else{await wideTraceGate();await compactTraceGate();}
  }finally{await save();await c.close();}
 }
 // D21: real accepted outbound, hit, return and catch; one core packet, no inferred flight.
 if(['refs/heads/dev/g08-g14d21-spine-live-review','refs/heads/dev/g08-g14d23-bridge-live-review','refs/heads/dev/g08-g14d24-spine-yaw-review','refs/heads/dev/g08-g14d25-grounded-bridge-review','refs/heads/dev/g08-g14d26-combat-consolidation-review','refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
  const rows=[],url=host+'/?practice=1&g08=1&profile=1&director=1&heroCamera=1&heroFraming=1&heroDanger=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1&humanoidJointDeformation=1&humanoidPalette=infernal&visualLighting=1&arenaContrast=1&spineReview=1&spineFixture=1&preset=returning-spine&combatStage=duel';
  const save=()=>writeFile(output+'/g14-live-spine.json',JSON.stringify({commit:process.env.GITHUB_SHA,scope:'actual single-drain core flight, art and catch; unsaved practice',rows},null,2));
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference',deviceScaleFactor:1}),page=await c.newPage();observe(page);
  const capture=async(label,predicate)=>{
   const h=await page.waitForFunction(({predicate})=>{const v=JSON.parse(document.querySelector('#stage').dataset.spineEvidence??'null');
    if(!v)return false;
    if(predicate==='outbound')return v.rank===1&&v.spit===0&&v.art?.mode==='spine'&&v.snapshot?.phase==='outbound'&&v.motion?.spine?.id===v.snapshot.attackId&&v.mode==='articulated'?v:false;
    if(predicate==='returning')return v.art?.mode==='spine'&&v.snapshot?.phase==='returning'&&v.receipts.last.hit?.target?.hpDamage>0?v:false;
    if(predicate==='catch')return v.catchPose?.id===v.receipts.last.catch?.id&&v.catchPose?.weight>0&&v.art?.mode==='inactive'&&v.mode==='articulated'?v:false;
    return false;
   },{predicate},{timeout:30000});
   const v=await h.jsonValue();await h.dispose();rows.push({label,value:v});await save();return v;
  };
  try{
   await page.goto(url);await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-spine-review'),'true');assert.equal(await page.locator('#preset').inputValue(),'returning-spine');assert.equal(await page.locator('#auto').isChecked(),false);
   const out=await capture('outbound','outbound');assert.equal(out.art.id,out.snapshot.id);assert.equal(out.art.attackId,out.snapshot.attackId);assert.deepEqual(out.art.position,[out.snapshot.x,12,out.snapshot.y]);assert.ok(Number.isFinite(out.art.yaw)&&Number.isFinite(out.snapshot.angle)&&out.art.yaw===-out.snapshot.angle,'Spine yaw must match the authoritative angle (JSON signed zero normalized)');assert.equal(out.art.triangles,720);assert.ok(out.receipts.counts.launch>=1);
   await page.screenshot({path:output+'/g14-live-spine-outbound.png'});
   const ret=await capture('returning','returning');assert.equal(ret.art.id,ret.snapshot.id);assert.equal(ret.art.returning,true);assert.deepEqual(ret.art.position,[ret.snapshot.x,12,ret.snapshot.y]);assert.ok(ret.receipts.counts.turn>=1);
   await page.screenshot({path:output+'/g14-live-spine-return.png'});
   const caught=await capture('catch','catch');assert.equal(caught.catchPose.projectileId,caught.receipts.last.catch.projectileId);assert.equal(caught.catchPose.attackId,caught.receipts.last.catch.attackId);assert.equal(caught.snapshot,null);assert.ok(caught.receipts.counts.catch>=1);
   const dialogs=[];page.on('dialog',d=>{dialogs.push(d.message());return d.accept();});
   await page.locator('#preset').selectOption('base');assert.equal(await page.locator('#preset').inputValue(),'base');
   await page.waitForFunction(runId=>{const v=JSON.parse(document.querySelector('#stage').dataset.spineEvidence??'null');return v?.runId>runId&&v.rank===0&&v.spit===1&&v.receipts.count===0&&v.art?.mode==='disabled';},caught.runId);
   assert.ok(dialogs.some(s=>s.includes('Abandon this run')));rows.push({label:'reset',value:JSON.parse(await page.locator('#stage').getAttribute('data-spine-evidence'))});await save();
   assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:profile')),null);assert.equal(await page.evaluate(()=>localStorage.getItem('mutation-mayhem:run-archive')),null);
   pass('G14D21 actual Returning Spine starter outbound, accepted hit, return, catch and reset');
  }finally{await save();await c.close();}
 }
 // Capture this diagnostic first; retain the full inherited suite afterwards.
 if(['refs/heads/dev/g08-g14d15-clearance-evidence-review','refs/heads/dev/g08-g14d16-attachment-acceptance-review','refs/heads/dev/g08-g14d17-crowded-hero-review','refs/heads/dev/g08-g14d18-crowded-init-review','refs/heads/dev/g08-g14d19-piston-live-review','refs/heads/dev/g08-g14d20-duel-camera-review','refs/heads/dev/g08-g14d21-spine-live-review','refs/heads/dev/g08-g14d23-bridge-live-review','refs/heads/dev/g08-g14d24-spine-yaw-review','refs/heads/dev/g08-g14d25-grounded-bridge-review','refs/heads/dev/g08-g14d26-combat-consolidation-review','refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
  const rows=[],url=host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1&humanoidJointDeformation=1&humanoidPosedClearance=1';
  const save=()=>writeFile(output+'/g14-posed-clearance-evidence.json',JSON.stringify({commit:process.env.GITHUB_SHA,scope:'actual posed sample packets; conservative partial proxies; no mesh clearance or visual approval',rows,summary:summarizeClearance(rows.map(r=>r.score))},null,2));
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   const collect=async(label,predicate)=>{
    const handle=await page.waitForFunction(({predicate})=>{const q=JSON.parse(document.querySelector('#stage').dataset.humanoidJointDeformationEvidence??'null'),v=q?.posedClearance;
     if(!v)return false;
     if(predicate==='attachment')return v.status==='unavailable'&&v.reason==='attachment'?q:false;
     if(v.status!=='sampled'||!q.valid)return false;
     if(predicate==='horn')return v.accepted.some(a=>a.weapon==='bioelectricHorn')?q:false;
     if(predicate==='moving')return JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').movingFrames>5?q:false;
     return q;
    },{predicate},{timeout:30000});
    const frame=await handle.jsonValue();await handle.dispose();const score=scorePosedClearance(frame);
    rows.push({label,frame,score});await save();
    if(predicate==='attachment')assert.equal(score.reason,'attachment');else{assert.ok(['proxy-clear','proxy-blocked'].includes(score.status));assert.ok(Number.isFinite(score.minGap));assert.equal(score.coverage,'partial');}
   };
   await page.goto(url);await gameReady(page);await collect('base-idle','base');
   await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.down('d');try{await collect('base-moving','moving');}finally{await page.keyboard.up('d');}
   await page.goto(url+'&preset=melee');await gameReady(page);await collect('melee','base');
   await page.goto(url+'&bioelectricHorn=1&hornTest=1&preset=bioelectric-horn');await gameReady(page);await collect('horn-accepted','horn');
   await page.goto(url+'&fusion=1&preset=slobber');await gameReady(page);await collect('slobber-fallback','attachment');
   pass('G14D15 scored actual posed packets and explicit attachment fallback with native B13 evaluator');
  }finally{await save();await c.close();}
 }

 // Representative live combat, with no benchmark-only kinematic bypass.
 if(['refs/heads/dev/g08-g14d17-crowded-hero-review','refs/heads/dev/g08-g14d18-crowded-init-review','refs/heads/dev/g08-g14d19-piston-live-review','refs/heads/dev/g08-g14d20-duel-camera-review','refs/heads/dev/g08-g14d21-spine-live-review','refs/heads/dev/g08-g14d23-bridge-live-review','refs/heads/dev/g08-g14d24-spine-yaw-review','refs/heads/dev/g08-g14d25-grounded-bridge-review','refs/heads/dev/g08-g14d26-combat-consolidation-review','refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef)){
  const rows=[],gateResults=[],url=host+'/?practice=1&g08=1&profile=1&director=1&tactics=1&preset=g08-arsenal&heroCamera=1&heroFraming=1&heroDanger=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1&humanoidJointDeformation=1&humanoidPalette=infernal&visualLighting=1&visualContact=1&arenaContrast=1&combatContrast=1&enemyMinimal=1&crowdedHeroReview=1';
  const save=()=>writeFile(output+'/g14-crowded-hero-review.json',JSON.stringify({commit:process.env.GITHUB_SHA,scope:'actual live seeded practice combat; not matched performance or subjective visual approval',gateResults,rows},null,2));
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const c=await browser.newContext({viewport,reducedMotion:'no-preference',deviceScaleFactor:1}),page=await c.newPage();observe(page);
   try{
    await page.goto(url);await gameReady(page);
    const gate=JSON.parse(await page.locator('#stage').getAttribute('data-crowded-hero-gate'));
    gateResults.push({viewport,gate});await save();assert.deepEqual(gate,{requested:true,enabled:true,missing:[]});assert.equal(await page.locator('#stage').getAttribute('data-crowded-hero-review'),'true');
    const handle=await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.crowdedHeroEvidence??'null');return v&&v.elapsed>0&&v.nearby>=5&&v.danger?.active&&v.bounds?.vertices>0?v:false;},{},{timeout:45000});
    const active=await handle.jsonValue();await handle.dispose();
    const row={viewport,active,held:null,clip:null};rows.push(row);await save();
    await page.locator('#pause').click();await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.crowdedHeroEvidence??'null')?.paused===true);
    const held=JSON.parse(await page.locator('#stage').getAttribute('data-crowded-hero-evidence'));
    assert.equal(held.palette,'infernal');assert.equal(held.camera.mode,'hero');assert.ok(held.bounds?.vertices>0&&Number.isFinite(held.bounds.heightFraction));assert.ok(held.drawCalls>0&&held.triangles>0);
    const canvas=await page.locator('#stage canvas').boundingBox(),clip=heroScreenshotCrop(held.bounds,canvas,viewport);
    const prefix='g14-crowded-hero-'+viewport.width;
    await page.screenshot({path:output+'/'+prefix+'.png'});if(clip)await page.screenshot({path:output+'/'+prefix+'-player.png',clip});
    Object.assign(row,{held,clip});await save();
   }finally{await save();await c.close();}
  }
  pass('G14D17 full live humanoid palette and hero danger camera in crowded desktop and portrait combat');
 }
 const recoveryContext=await browser.newContext();const recovery=await recoveryContext.newPage();observe(recovery);
 await recovery.addInitScript(()=>{localStorage.setItem('mutation-mayhem:profile','{"version":1,"revision":7,"gold":99}');localStorage.setItem('mutation-mayhem:run-archive','not-json');});
 await recovery.goto(host+'/?archiveRecovery=1');await recovery.waitForFunction(()=>!!document.querySelector('#archive-recovery').dataset.exportStatus);
 const recoveryState=await recovery.locator('#archive-recovery').getAttribute('data-export-status');assert.ok(['unsupported-core','corrupt'].includes(recoveryState));
 assert.equal(await recovery.locator('canvas').count(),0);assert.equal(await recovery.locator('#archive-original').isVisible(),false);assert.equal(await recovery.locator('#archive-legacy').isVisible(),false);
 assert.deepEqual(await recovery.evaluate(()=>[localStorage.getItem('mutation-mayhem:profile'),localStorage.getItem('mutation-mayhem:run-archive')]),['{"version":1,"revision":7,"gold":99}','not-json']);await recoveryContext.close();pass('read-only recovery mode avoids renderer and preserves invalid archive and wallet');
 if(integrated){
  const exportContext=await browser.newContext(),page=await exportContext.newPage();observe(page);
  const archiveKey='mutation-mayhem:run-archive',wallet='{"version":1,"revision":7,"gold":99}';
  // Minimal valid v1 history with expanded discoveries; actual core projects it.
  const original=' '+JSON.stringify({version:1,revision:3,nextId:1,activeId:null,entries:[],discoveries:['acidTrail','serratedTissue','adaptiveMembrane'],achievements:[],totalRuns:0,victories:0,totalKills:0,bestVictorySeconds:null})+' ';
  await page.addInitScript(({archiveKey,original,key,wallet})=>{if(localStorage.getItem(archiveKey)===null)localStorage.setItem(archiveKey,original);if(localStorage.getItem(key)===null)localStorage.setItem(key,wallet);},{archiveKey,original,key,wallet});
  await page.goto(host+'/?archiveRecovery=1');await page.waitForFunction(()=>!!document.querySelector('#archive-recovery').dataset.exportStatus);
  assert.equal(await page.locator('#archive-recovery').getAttribute('data-export-status'),'ready');
  const exported=await page.evaluate(async()=>{const read=async id=>(await fetch(document.getElementById(id).href)).text();return [await read('archive-original'),await read('archive-legacy')];});
  assert.equal(exported[0],original);const projected=JSON.parse(exported[1]);assert.equal(projected.revision,3);assert.equal(projected.totalRuns,0);assert.deepEqual(projected.discoveries,[]);
  assert.deepEqual(await page.evaluate(({archiveKey,key})=>[localStorage.getItem(archiveKey),localStorage.getItem(key)],{archiveKey,key}),[original,wallet]);assert.equal(await page.locator('canvas').count(),0);
  await writeFile(output+'/g11-archive-projection.json',exported[1]);await exportContext.close();pass('integrated recovery exports original bytes and actual legacy projection without writes');
 }
 const archiveEnabled=['refs/heads/dev/g08-d24-archive-integration-review','refs/heads/dev/g08-g13d1-visual-review','refs/heads/dev/g08-g13d2-quality-review','refs/heads/dev/g08-g13d3-hero-camera-review','refs/heads/dev/g08-g13d4-receipt-host-review','refs/heads/dev/g08-g13d6-hero-face-review','refs/heads/dev/g08-g13d7-hero-torso-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef);
 const archiveKey='mutation-mayhem:run-archive';
 if(['refs/heads/dev/g08-g14d16-attachment-acceptance-review','refs/heads/dev/g08-g14d17-crowded-hero-review','refs/heads/dev/g08-g14d18-crowded-init-review','refs/heads/dev/g08-g14d19-piston-live-review','refs/heads/dev/g08-g14d20-duel-camera-review','refs/heads/dev/g08-g14d21-spine-live-review','refs/heads/dev/g08-g14d23-bridge-live-review','refs/heads/dev/g08-g14d24-spine-yaw-review','refs/heads/dev/g08-g14d25-grounded-bridge-review','refs/heads/dev/g08-g14d26-combat-consolidation-review','refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'].includes(actualRef))assert.equal(archiveEnabled,true,'D16 must exercise interrupted-save recovery');
 const context=await browser.newContext({viewport:{width:1280,height:800}});
 const owner=await context.newPage();observe(owner);await seed(owner);owner.on('dialog',d=>d.accept());
 await owner.goto(host+'/?profile=1&g08=1&creatureArt=1&roleArtTest=1&director=1&enemyDirector=1&advancedBoss=1&bossFixture=slam&interceptionTest=1&acidTrail=1&parasiteSeeds=1&chitinBlades=1&toxicGlands=1&bioelectricHorn=1&serratedTissue=1&adaptiveMembrane=1&expansionXpTest=acidTrail&mutationTrayTest=fusion&acidTrailXpTest=1&parasiteTest=1&chitinTest=1&toxicTest=1&hornTest=1&bleedTest=1&adaptiveTest=1&preset=g08-specialist&visualLighting=1&visualContact=1&heroCamera=1&freezeCapture=1&heroFace=1&heroTorso=1&localGrowth=1&heroOrgans=1&heroRank=5&heroWeightTransfer=1&heroLocomotion=1&anatomicalTransition=1&heroMaterials=1&enemyMinimal=1&heroFraming=1&arenaContrast=1&heroForm=armored&heroDanger=1&dangerFixture=incoming&combatContrast=1&heroRankReview=1&pilotImpactLinks=1&warningPerimeter=1&humanoidJointReview=1');await gameReady(owner);assert.equal(await owner.locator('#stage').getAttribute('data-humanoid-joint-review'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-warning-perimeter'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-pilot-impact-links'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-hero-rank-review'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-combat-contrast'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-hero-danger'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-hero-form'),'classic');assert.equal(JSON.parse(await owner.locator('#stage').getAttribute('data-arena-contrast')).enabled,false);assert.equal(await owner.locator('#stage').getAttribute('data-hero-framing'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-enemy-minimal'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-hero-materials'),'false');assert.deepEqual(JSON.parse(await owner.locator('#stage').getAttribute('data-hero-animation-config')),{heroWeightTransfer:false,heroLocomotion:false,anatomicalTransition:false});assert.equal(await owner.locator('#stage').getAttribute('data-hero-organs'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-local-growth-enabled'),'false');if(['refs/heads/dev/g08-g13d7-hero-torso-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef))assert.equal(JSON.parse(await owner.locator('#stage').getAttribute('data-hero-torso')).mode,'off');if(['refs/heads/dev/g08-g13d6-hero-face-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef))assert.deepEqual(JSON.parse(await owner.locator('#stage').getAttribute('data-hero-face')),{mode:'off',geometries:0,vertices:0,triangles:0});assert.equal(await owner.locator('#stage').getAttribute('data-g08'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-heavy-impact'),'false');assert.equal(await owner.locator('#stage').getAttribute('data-mutation-tray'),'true');const supportsLiveMutation=await owner.locator('#stage').getAttribute('data-live-mutation')==='true';pass('persistent boot with real WebGL canvas and default arena tray');
 assert.ok(await owner.locator('canvas').count()===1);
 if(['refs/heads/dev/g08-g13d1-visual-review','refs/heads/dev/g08-g13d2-quality-review','refs/heads/dev/g08-g13d3-hero-camera-review','refs/heads/dev/g08-g13d4-receipt-host-review','refs/heads/dev/g08-g13d6-hero-face-review','refs/heads/dev/g08-g13d7-hero-torso-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){const visual=JSON.parse(await owner.locator('#stage').getAttribute('data-visual-pilot'));assert.equal(visual.lighting,false);assert.equal(visual.contact,false);assert.equal(visual.sharedContactTexture,false);if(heroReviewGate){assert.deepEqual(JSON.parse(await owner.locator('#stage').getAttribute('data-hero-review')),{hero:false,freeze:false});assert.equal(await owner.locator('#camera-mode option[value="hero"]').count(),0);}}
 const initial=JSON.parse(await owner.locator('#stage').getAttribute('data-initial-run'));
 assert.deepEqual(initial,{practice:false,preset:'base',elapsed:0,level:1,spit:1,slots:1,enemies:0,pickups:0,hostileShots:0,xpCollected:0,goldCollected:0});
 assert.equal(await owner.locator('#preset').inputValue(),'base');assert.ok(await owner.locator('#auto').isChecked());
 await writeFile(output+'/ordinary-fixture-isolation.json',JSON.stringify(initial,null,2));pass('ordinary boot ignores adversarial practice fixture flags and starts from real baseline');
 await owner.locator('#advanced-settings > summary').click();
 const stationarySupported=await owner.locator('#stage').getAttribute('data-stationary-supported')==='true';
 if(integrated)assert.equal(stationarySupported,true,'Integrated stationary core contract missing');
 if(stationarySupported){
  const pref=owner.locator('#stationary-aware');assert.equal(await pref.isChecked(),false);assert.equal(await pref.isDisabled(),true);
  await owner.locator('#auto-xp').check();await pref.check();await owner.waitForFunction(()=>document.querySelector('#stage').dataset.stationaryActive==='true');
  assert.match(await owner.locator('#strategy-summary').innerText(),/Stationary preference/);
  await owner.locator('#strategy').selectOption('fusion-prep');await owner.waitForFunction(()=>document.querySelector('#stage').dataset.stationaryActive==='false');assert.equal(await pref.isDisabled(),true);
  await owner.locator('#strategy').selectOption('balanced');await pref.uncheck();await owner.locator('#auto-xp').uncheck();
  pass('explicit stationary XP preference, fusion strategy suppression and default off');
 }else{assert.equal(await owner.locator('#stationary-aware').isVisible(),false);assert.equal(await owner.locator('#stage').getAttribute('data-stationary-active'),'false');}
 await owner.locator('#advanced-settings > summary').click();
 assert.ok(await owner.locator('#hp-meter').isVisible());assert.ok(await owner.locator('#xp-meter').isVisible());
 assert.match(await owner.locator('#build').innerText(),/Weapons 1\/4.*Spit Gland 1/);
 assert.match(await owner.locator('#objective').innerText(),/Mutation machine in/);
 await owner.locator('#auto').check();await owner.evaluate(()=>document.activeElement?.blur());
 await owner.keyboard.press('w');assert.equal(await owner.locator('#auto').isChecked(),false);
 await owner.locator('#auto').check();pass('authoritative HUD and keyboard manual takeover');

 await owner.locator('#laboratory > summary').click();await owner.waitForFunction(()=>document.querySelector('#fusion-guide').textContent.includes('Shock Bubbles'));await owner.locator('#discovery-filter').selectOption('discovered');await owner.waitForFunction(()=>document.querySelector('#fusion-guide').textContent.includes('No recipes match'));await owner.locator('#discovery-filter').selectOption('all');await owner.locator('.recipe-card').first().waitFor();const recipeCount=await owner.locator('.recipe-card').count();assert.ok(recipeCount>=4);assert.equal(await owner.locator('#discovery-count').innerText(),'0 / '+recipeCount+' recipes discovered');await owner.locator('#mutation-atlas-panel > summary').click();await owner.waitForFunction(()=>document.querySelector('#mutation-atlas').textContent.includes('Acid Pop'));assert.match(await owner.locator('#mutation-atlas').innerText(),/Thick Skin/);await owner.locator('#mutation-atlas-panel > summary').click();await owner.locator('#plan-shock').click();assert.equal(await owner.locator('#strategy').inputValue(),'fusion-prep');await owner.locator('#laboratory > summary').click();pass('mutation laboratory opens and closes');pass('discovery filters use journal and core catalog');
 assert.equal(await owner.locator('#stage').getAttribute('data-cosmetic-only-gold'),'true');
 assert.equal(await owner.locator('#shop').isVisible(),false);assert.equal(await owner.locator('#shop').isDisabled(),true);
 assert.equal(await owner.locator('#auto-gold').isVisible(),false);assert.equal(await owner.locator('#auto-gold').isDisabled(),true);
 assert.equal(await owner.locator('#reserve').isDisabled(),true);assert.equal(await owner.locator('#budget').isDisabled(),true);
 const attempt=await owner.evaluate(k=>{const before=JSON.parse(localStorage.getItem(k));document.querySelector('#auto-gold').checked=true;document.querySelector('#shop').onclick();const after=JSON.parse(localStorage.getItem(k));return {before,after,overlay:document.querySelector('#upgrade').hidden};},key);
 assert.deepEqual(attempt.after,attempt.before);assert.equal(attempt.overlay,true);
 const after=await balance(owner);assert.ok(after.gold>=100);assert.match(await owner.locator('#build').innerText(),/Spit Gland 1/);
 assert.equal(await owner.locator('#shield-row').isVisible(),false);assert.equal(await owner.locator('#kinetic-charge-row').isVisible(),false);
 if(integrated){assert.equal(supportsLiveMutation,true,'Integrated live XP contract missing');assert.equal(await owner.locator('#stage').getAttribute('data-core-cosmetic-only-gold'),'true');}
 pass('ordinary run reserves Gold, blocks shop and auto-spend affordances, preserves wallet');
 await owner.locator('#pause').click();
 await owner.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true'&&document.querySelector('#pause').textContent==='Resume');
 const paused=await owner.locator('#stage').evaluate(e=>({elapsed:e.dataset.simElapsed,frame:Number(e.dataset.profileFrame)}));assert.ok(Number.isFinite(Number(paused.elapsed))&&Number.isFinite(paused.frame));
 await owner.waitForFunction(frame=>Number(document.querySelector('#stage').dataset.profileFrame)>=frame+3,paused.frame);
 assert.equal(await owner.locator('#stage').getAttribute('data-sim-elapsed'),paused.elapsed);assert.equal(await owner.locator('#stage').getAttribute('data-sim-paused'),'true');
 await owner.locator('#pause').click();await owner.waitForFunction(elapsed=>document.querySelector('#stage').dataset.simPaused==='false'&&Number(document.querySelector('#stage').dataset.simElapsed)>elapsed,Number(paused.elapsed));pass('pause freezes simulation clock');
 const second=await context.newPage();observe(second);await second.goto(host);await second.locator('#boot-error').waitFor();assert.match(await second.locator('#boot-error').innerText(),/lock-busy/);pass('second same-origin tab denied profile ownership');
 await second.goto(host+'/?practice=1&fusion=1&profile=1&spatial=1&adaptive=1&targetfps=30');await gameReady(second);assert.match(await second.locator('#notice').innerText(),/Practice mode/);pass('practice isolated from persistent wallet');
 await owner.bringToFront();await owner.locator('#restart').click();await gameReady(owner);await owner.locator('#history summary').click();await owner.waitForFunction(()=>document.querySelector('#run-history').textContent.includes('abandoned'));await owner.locator('#history summary').click();const journalBefore=await owner.evaluate(()=>localStorage.getItem('mutation-mayhem:run-journal:v1'));assert.ok(journalBefore);if(archiveEnabled){const archived=await owner.evaluate(k=>JSON.parse(localStorage.getItem(k)),archiveKey);assert.equal(archived.totalRuns,1);assert.equal(archived.entries[0].outcome,'abandoned');assert.equal(archived.activeId,2);assert.equal(archived.pending,null);assert.equal(archived.entries[0].build.spit,1);assert.equal(archived.entries[0].goldSpent,0);await writeFile(output+'/ordinary-archive.json',JSON.stringify(archived,null,2));pass('actual ordinary abandonment persists terminal archive before next run');}await owner.close();await second.bringToFront();
 second.on('dialog',d=>d.accept());
 for(const [preset,names] of [['acid',['Acid Pop 3']],['handshake',['Shocking Handshake 3']],['dual-fusion',['Acid Pop 3','Shocking Handshake 3']]]){
  await second.locator('#preset').selectOption(preset);await gameReady(second);
  await second.waitForFunction(expected=>expected.every(name=>document.querySelector('#build')?.textContent.includes(name)),names);
  const text=await second.locator('#build').innerText();for(const name of names)assert.ok(text.includes(name),'missing equipped '+name);
  assert.ok(!text.includes('Spit Gland 1'),'consumed source appears equipped');
 }
 pass('experimental fusion presets and authoritative dual-build HUD');
 await second.locator('#preset').selectOption('shock');await second.locator('#preset').selectOption('all');
 await second.locator('#restart').click();await gameReady(second);pass('practice preset and restart');
 await second.locator('#advanced-settings summary').click();await second.locator('#strategy').selectOption('survival');await second.waitForFunction(()=>document.querySelector('#strategy-summary').textContent.includes('Prioritizes health'));assert.match(await second.locator('#strategy-summary').innerText(),/Fusion always requires confirmation/);pass('strategy explanation follows actual settings');await second.locator('#combat-effects').selectOption('enhanced');await second.locator('#impact-camera').check();await second.waitForFunction(()=>Number(document.querySelector('#stage').dataset.effects)>0,{},{timeout:20000});assert.ok(Number(await second.locator('#stage').getAttribute('data-effects'))<=96);await second.locator('#combat-effects').selectOption('minimal');await second.waitForFunction(()=>document.querySelector('#stage').dataset.effects==='0'&&document.querySelector('#stage').dataset.impactParticles==='0');await second.locator('#combat-effects').selectOption('enhanced');await second.locator('#reduced').check();await second.waitForFunction(()=>document.querySelector('#stage').dataset.effects==='0'&&document.querySelector('#stage').dataset.impactParticles==='0');pass('combat effects controls, bounded live streaks and reduced motion');await second.locator('#quality').selectOption('low');await second.setViewportSize({width:390,height:844});await second.waitForTimeout(500);
 assert.ok(await second.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));pass('portrait viewport without horizontal overflow');
 const stageOpen=await second.locator('#stage').boundingBox();await second.locator('#advanced-settings summary').click();const stageClosed=await second.locator('#stage').boundingBox();assert.ok(Math.abs(stageOpen.height-stageClosed.height)<=1,'settings must not shrink arena');
 await second.locator('#advanced-settings summary').click();await second.locator('#camera-mode').selectOption('close');await second.waitForTimeout(200);await second.locator('#camera-mode').selectOption('tactical');await second.locator('#camera-mode').selectOption('adaptive');pass('portrait settings overlay and camera modes');
 await second.screenshot({path:output+'/mobile.png',fullPage:true});
 await second.setViewportSize({width:1280,height:800});await second.locator('#auto-xp').check();
 for(let i=0;i<5;i++){await second.waitForTimeout(1000);evidence.metrics.push(await second.locator('#status').innerText());}
 const gl=await second.evaluate(()=>{const ext=document.querySelector('canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context');if(!ext)return false;window.__smokeContext=ext;ext.loseContext();return true;});
 if(gl){await second.waitForFunction(()=>document.querySelector('#status').textContent.includes('WebGL context lost'));await second.waitForTimeout(500);await second.evaluate(()=>window.__smokeContext.restoreContext());await gameReady(second);pass('WebGL loss and recovery');}else evidence.contextLoss='extension unavailable';
 await second.screenshot({path:output+'/desktop.png',fullPage:true});await second.close();
 const reopened=await context.newPage();observe(reopened);await reopened.goto(host);if(archiveEnabled){reopened.on('dialog',d=>d.accept());await reopened.locator('#run-recovery-panel').waitFor();assert.match(await reopened.locator('#run-recovery-panel').innerText(),/interrupted/);assert.equal(await reopened.locator('#restart').isDisabled(),true);await reopened.locator('#run-recovery-panel button').click();}await gameReady(reopened);if(archiveEnabled){const archive=await reopened.evaluate(k=>JSON.parse(localStorage.getItem(k)),archiveKey);assert.equal(archive.totalRuns,1);assert.equal(archive.activeId,3);assert.equal(archive.entries.length,1);pass('interrupted-run recovery clears marker without fabricated history');}assert.ok((await balance(reopened)).revision>=after.revision);assert.equal(await reopened.evaluate(()=>localStorage.getItem('mutation-mayhem:run-journal:v1')),journalBefore);pass('ownership released and wallet survives page close');
 if(archiveEnabled){
  const isolated=await browser.newContext(),p=await isolated.newPage();observe(p);p.on('dialog',d=>d.accept());await seed(p);
  await p.addInitScript(k=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(name,value){if(name===k){const next=JSON.parse(value);if(next.activeId===2&&!next.pending)throw new DOMException('test allocation failure','QuotaExceededError');}return set.call(this,name,value);};},archiveKey);
  await p.goto(host);await gameReady(p);await p.locator('#restart').click();await p.waitForFunction(()=>document.querySelector('#result').textContent.includes('ABANDONED'));
  const archiveRaw=await p.evaluate(k=>localStorage.getItem(k),archiveKey),archive=JSON.parse(archiveRaw);assert.equal(archive.activeId,null);assert.equal(archive.totalRuns,1);assert.equal(archive.entries[0].outcome,'abandoned');
  const walletBefore=await balance(p);await p.goto(host+'/?archiveRecovery=1');await p.waitForFunction(()=>!!document.querySelector('#archive-recovery').dataset.exportStatus);assert.equal(await p.locator('#archive-recovery').getAttribute('data-export-status'),'ready');
  const original=await p.evaluate(async()=>(await fetch(document.getElementById('archive-original').href)).text());assert.equal(original,archiveRaw);assert.deepEqual(await balance(p),walletBefore);await p.goto(host+'/?practice=1');await gameReady(p);await p.locator('#restart').click();await gameReady(p);assert.equal(await p.evaluate(k=>localStorage.getItem(k),archiveKey),archiveRaw);assert.deepEqual(await balance(p),walletBefore);await isolated.close();pass('real terminal archive exports exact bytes after failed next allocation; practice preserves archive and wallet');
 }
 const lab=await context.newPage();observe(lab);await lab.goto(host+'/experiments/three-lab/creature/preview.html');await lab.locator('#fixture option').first().waitFor({state:'attached'});await lab.waitForFunction(()=>document.querySelector('#metrics')?.textContent.trim().length>0);assert.equal(await lab.locator('#error').innerText(),'');assert.equal(await lab.locator('canvas').count(),1);await lab.screenshot({path:output+'/creature-lab.png'});// C8+ review contract, optional on isolated D baseline. Test the actual built page.
 if(await lab.locator('#review-link').count()){
  const reviewPath=host+'/experiments/three-lab/creature/preview.html',reviewCases=[],hasQuality=!!await lab.locator('#biome-quality').count();
  for(const tier of [1,2,3])for(const angle of [0,90,180])reviewCases.push({fixture:'g08-professor-form-'+tier,angle,depth:'layered'});
  reviewCases.push({fixture:'g08-professor-form-3',angle:90,depth:'baseline'});
  const samples=[];
  for(const c of reviewCases){
   const expected={fixture:c.fixture,biome:'containment',depth:c.depth,time:'1',angle:String(c.angle),distance:'160',count:'1',reduced:'0',accents:'1',lod:'0'};
   if(hasQuality)expected.quality='high';
   const query=new URLSearchParams(expected).toString();
   await lab.goto(reviewPath+'?'+query);await lab.locator('#stage[data-review-ready="true"]').waitFor({timeout:30000});
   const rendered=await lab.locator('#stage').getAttribute('data-review'),actual=new URLSearchParams(rendered);
   for(const [k,v] of Object.entries(expected))assert.equal(actual.get(k),v,'rendered review '+k);
   assert.equal(await lab.locator('#play').innerText(),'Play');assert.equal(await lab.locator('#error').innerText(),'');
   const filename=c.fixture+'-a'+c.angle+'-'+c.depth;
   await lab.screenshot({path:output+'/g09-review-'+filename+'.png'});
   const state=await lab.locator('#stage').evaluate(el=>({review:el.dataset.review,width:el.clientWidth,height:el.clientHeight,dpr:devicePixelRatio,batches:el.dataset.environmentBatches??null,instances:el.dataset.environmentInstances??null}));
   assert.ok(state.width>0&&state.height>0);if(samples.length){assert.equal(state.width,samples[0].width);assert.equal(state.height,samples[0].height);assert.equal(state.dpr,samples[0].dpr);}
   if(hasQuality){assert.equal(state.batches,'4');assert.equal(state.instances,c.depth==='layered'?'160':'148');}
   samples.push({filename,...state});
  }
  // Reopen the actual canonical link, verify reconstructed paused state, then
  // request a real canvas PNG and inspect its signature and dimensions.
  const canonical=await lab.locator('#stage').getAttribute('data-review');
  const link=await lab.locator('#review-link').getAttribute('href');assert.equal(link,canonical);
  await lab.goto(reviewPath+link);await lab.locator('#stage[data-review-ready="true"]').waitFor();assert.equal(await lab.locator('#stage').getAttribute('data-review'),canonical);
  const pendingDownload=lab.waitForEvent('download');await lab.locator('#capture').click();const download=await pendingDownload;
  const name=download.suggestedFilename();assert.match(name,/^g08-professor-form-3-containment-baseline-/);assert.match(name,/-a90-d160-n1-r0-acc1-lod0\.png$/);if(hasQuality)assert.match(name,/-baseline-high-/);
  const {readFile}=await import('node:fs/promises');const png=await readFile(await download.path());
  assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);assert.ok(png.readUInt32BE(16)>0&&png.readUInt32BE(20)>0);
  await download.saveAs(output+'/g09-review-canvas.png');await writeFile(output+'/g09-review-state.json',JSON.stringify({samples,capture:{name,width:png.readUInt32BE(16),height:png.readUInt32BE(20),bytes:png.length}},null,2));
  pass('G09 reproducible paused review, ten matched camera captures and actual PNG export');
 }
 await lab.close();pass('built isolated creature inspection lab');
 await context.close();
 const trayContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),trayPage=await trayContext.newPage();observe(trayPage);
 await trayPage.goto(host+'/?practice=1&mutationTrayTest=1&profile=1');await gameReady(trayPage);
 await trayPage.locator('#stage #upgrade .mutation-choices button').first().waitFor();
 const beforeTray=await trayPage.locator('#stage').boundingBox();
 const openTime=Number(await trayPage.locator('#stage').getAttribute('data-sim-elapsed'));
 if(supportsLiveMutation)await trayPage.waitForFunction(t=>document.querySelector('#stage').dataset.simPaused==='false'&&Number(document.querySelector('#stage').dataset.simElapsed)>t+.2,openTime);
 else assert.equal(await trayPage.locator('#stage').getAttribute('data-sim-paused'),'true');
 assert.ok(await trayPage.locator('#stage #upgrade').isVisible(),'offer remains while simulation advances');
 assert.ok(await trayPage.locator('#auto').isChecked());
 await trayPage.locator('#mutation-tray-toggle').tap();assert.equal(await trayPage.locator('#upgrade').getAttribute('data-collapsed'),'true');assert.ok(await trayPage.locator('#auto').isChecked());
 await trayPage.locator('#mutation-tray-toggle').tap();assert.equal(await trayPage.locator('#upgrade').getAttribute('data-collapsed'),'false');
 const afterTray=await trayPage.locator('#stage').boundingBox();assert.deepEqual(afterTray,beforeTray);
 const panelBounds=await trayPage.locator('#upgrade').boundingBox();assert.ok(panelBounds.y>=beforeTray.y&&panelBounds.y+panelBounds.height<=beforeTray.y+beforeTray.height+1);
 await trayPage.screenshot({path:output+'/g09-mutation-tray-mobile.png'});
 await trayPage.locator('#upgrade .mutation-choices button').first().tap();await trayPage.locator('#upgrade').waitFor({state:'hidden'});assert.ok(await trayPage.locator('#auto').isChecked());
 pass('G09 default bottom XP tray portrait touch, '+(supportsLiveMutation?'live clock':'legacy core pause fallback')+', collapse/reopen, unchanged arena and real choice');
 const desktopTray=await trayContext.newPage();await desktopTray.setViewportSize({width:1280,height:800});observe(desktopTray);await desktopTray.goto(host+'/?practice=1&g08=1&mutationTrayTest=1&profile=1');await gameReady(desktopTray);await desktopTray.locator('#stage #upgrade .mutation-choices button').first().waitFor();
 assert.equal(await desktopTray.locator('#stage').getAttribute('data-mutation-tray'),'true');
 if(await desktopTray.locator('#stage').getAttribute('data-g08')==='true')assert.equal(supportsLiveMutation,true,'integrated core must retain published live-mutation contract');
 if(supportsLiveMutation){const desktopTime=Number(await desktopTray.locator('#stage').getAttribute('data-sim-elapsed'));await desktopTray.waitForFunction(t=>Number(document.querySelector('#stage').dataset.simElapsed)>t+.2,desktopTime);
 await desktopTray.locator('#advanced-settings > summary').click();await desktopTray.locator('#pause-on-level-up').check();await desktopTray.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');await desktopTray.locator('#pause').click();await desktopTray.locator('#pause-on-level-up').uncheck();await desktopTray.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');await desktopTray.locator('#pause').click();await desktopTray.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='false');await desktopTray.locator('#advanced-settings > summary').click();await desktopTray.screenshot({path:output+'/g09-live-mutation-desktop.png'});pass('G09 default desktop arena overlay, live selection and independent manual pause');}else{assert.equal(await desktopTray.locator('#pause-on-level-up').isDisabled(),true);assert.equal(await desktopTray.locator('#stage').getAttribute('data-sim-paused'),'true');pass('G09 isolated legacy core retains honest pause fallback');}await desktopTray.close();
 await trayPage.goto(host+'/?practice=1&mutationTray=1&mutationTrayTest=fusion&profile=1');await gameReady(trayPage);
 const fusionCard=trayPage.locator('#upgrade .mutation-choices button').filter({hasText:'Shock Bubbles'});
 await fusionCard.waitFor();let dialogCount=0;trayPage.on('dialog',async d=>{dialogCount++;await d.accept();});
 await fusionCard.tap();await trayPage.locator('#mutation-confirm-accept').waitFor();
 await trayPage.evaluate(()=>{window.__oldMutationConfirm=document.querySelector('#mutation-confirm-accept').onclick;});
 assert.match(await trayPage.locator('#build').innerText(),/Bubble Gut 3.*Bad Wiring 3/);
 await trayPage.locator('.mutation-confirm button').filter({hasText:'Back'}).tap();await fusionCard.tap();
 await trayPage.evaluate(()=>window.__oldMutationConfirm());
 assert.ok(await trayPage.locator('#mutation-confirm-accept').isVisible());assert.match(await trayPage.locator('#economy').innerText(),/Level 1/);
 assert.equal(dialogCount,0);
 await trayPage.locator('#mutation-confirm-accept').tap();
 await trayPage.waitForFunction(()=>document.querySelector('#build').textContent.includes('Shock Bubbles 1')&&document.querySelector('#economy').textContent.includes('Level 2')&&document.querySelector('#upgrade .upgrade-heading')?.textContent.includes('level 3'));
 assert.doesNotMatch(await trayPage.locator('#build').innerText(),/Bubble Gut|Bad Wiring/);
 await trayPage.evaluate(()=>window.__oldMutationConfirm());assert.match(await trayPage.locator('#economy').innerText(),/Level 2/);
 await trayPage.locator('#upgrade .mutation-choices button').first().tap();await trayPage.locator('#upgrade').waitFor({state:'hidden'});
 assert.match(await trayPage.locator('#economy').innerText(),/Gold 0.*Level 3/);assert.equal(dialogCount,0);
 await trayPage.locator('#restart').click();await fusionCard.waitFor();await fusionCard.tap();await trayPage.evaluate(()=>{window.__oldMutationConfirm=document.querySelector('#mutation-confirm-accept').onclick;});
 await trayPage.locator('#restart').click();await fusionCard.waitFor();await fusionCard.tap();await trayPage.evaluate(()=>window.__oldMutationConfirm());
 assert.ok(await trayPage.locator('#mutation-confirm-accept').isVisible());assert.match(await trayPage.locator('#economy').innerText(),/Level 1/);
 await trayContext.close();pass('G09 inline fusion confirmation, stale callbacks, surplus XP and restart isolation');
 const g08Context=await browser.newContext({viewport:{width:1280,height:800}}),g08Page=await g08Context.newPage();observe(g08Page);
 g08Page.on('dialog',d=>d.accept());
 await g08Page.goto(host+'/?practice=1&g08=1&legacyGold=1&biome=containment&preset=g08-specialist&profile=1');await gameReady(g08Page);
 const g08Active=await g08Page.locator('#stage').getAttribute('data-g08')==='true',textureAvailable=await g08Page.locator('#stage').getAttribute('data-skin-texture-supported')==='true',floorAvailable=await g08Page.locator('#stage').getAttribute('data-floor-surface-supported')==='true';
 if(integrated)assert.ok(g08Active,'integrated G08 must expose the real practice gate');
 if(g08Active){
  assert.equal(await g08Page.locator('#stage').getAttribute('data-biome'),'containment');
  assert.equal(await g08Page.locator('#preset').inputValue(),'g08-specialist');
  assert.match(await g08Page.locator('#build').innerText(),/Tendril Lash 2.*Bone Spikes 2/);
  assert.ok(await g08Page.locator('#membrane-row').isVisible());
  const gold=async()=>Number((await g08Page.locator('#economy').innerText()).match(/Gold (\d+)/)[1]);
  assert.equal(await gold(),300);await g08Page.locator('#shop').click();
  const long=g08Page.locator('#upgrade button').filter({hasText:'Long Tendril'}),fork=g08Page.locator('#upgrade button').filter({hasText:'Forked Tendril'});
  await long.waitFor();assert.ok(await fork.isVisible());assert.match(await long.innerText(),/Rank 2 → 3/);assert.match(await long.innerText(),/Radius 160/);
  const cost=Number((await long.locator('strong').innerText()).match(/(\d+) Gold/)[1]);await long.click();
  await g08Page.waitForFunction(()=>document.querySelector('#build').textContent.includes('Tendril Lash 3'));
  assert.equal(await gold(),300-cost);assert.equal(await fork.count(),0);
  assert.equal(await g08Page.evaluate(k=>localStorage.getItem(k),key),null);
  await g08Page.screenshot({path:output+'/g08-specialization.png'});
  pass('G08 real specialization purchase and isolated practice wallet');
  await g08Page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&profile=1&enemyDirector=1&creatureArt=1');await gameReady(g08Page);
  assert.match(await g08Page.locator('#build').innerText(),/Weapons 4\/4.*Neural Venom 2.*Kinetic Slam 2.*Tendril Lash 2.*Bone Spikes 2/);
  await g08Page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.evolutionReleases)>0,{},{timeout:30000});
  assert.ok(Number(await g08Page.locator('#stage').getAttribute('data-evolution-releases'))<=24);
  if(await g08Page.locator('#stage').getAttribute('data-enemy-director')==='true'){
   await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.enemyAttacks??'[]').some(a=>Number.isSafeInteger(a.id)&&Number.isSafeInteger(a.actorId)&&a.progress>=0&&a.progress<=1),{},{timeout:30000});
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await g08Page.locator('#stage').evaluate(e=>({time:e.dataset.simElapsed,attacks:e.dataset.enemyAttacks,frame:Number(e.dataset.profileFrame)}));
   await g08Page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>=f+3,held.frame);
   assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);assert.equal(await g08Page.locator('#stage').getAttribute('data-enemy-attacks'),held.attacks);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='false');pass('G08 authoritative enemy snapshots reach renderer and freeze on pause');
  }
  if(await g08Page.locator('#stage').getAttribute('data-face-art')==='true'){
   await g08Page.waitForFunction(()=>{const x=JSON.parse(document.querySelector('#stage').dataset.creatureArt??'{}');return x.faceGeometries>=4&&x.faceGeometries<=16;});
   assert.equal(await g08Page.locator('#stage').getAttribute('data-spine-art'),'true');
   await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.creatureArt??'{}').spineSamples>0,{},{timeout:30000});
   pass('G09 live shared facial geometry and accepted spine sampling');
  }
  await g08Page.screenshot({path:output+'/g08-arsenal.png'});
  await g08Page.locator('#advanced-settings summary').click();await g08Page.locator('#reduced').check();
  await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.evolutionReleases==='0');
  pass('G08 real mutation geometry and reduced-motion gate');
  await g08Page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-fortress&profile=1');await gameReady(g08Page);
  assert.match(await g08Page.locator('#build').innerText(),/Living Fortress 3/);assert.ok(await g08Page.locator('#shield-row').isVisible());
  await g08Page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.fortressPulses)>0,{},{timeout:30000});await g08Page.screenshot({path:output+'/g08-fortress.png'});pass('G08 autonomous Fortress pulse rendered from actual receipt');
  // New core gate: actual persistent pool snapshots, distinct from Acid Pop.
  await g08Page.goto(host+'/?practice=1&g08=1&acidTrail=1&preset=acid-trail&profile=1');await gameReady(g08Page);
  if(await requiredGate(g08Page,'acid-trail')){
   assert.match(await g08Page.locator('#build').innerText(),/Acid Trail 1/);
   await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.acidPools??'[]').length>0);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await g08Page.locator('#stage').evaluate(el=>({pools:el.dataset.acidPools,corePools:el.dataset.coreAcidPools,time:el.dataset.simElapsed,frame:Number(el.dataset.profileFrame)}));
   const pool=JSON.parse(held.pools)[0];assert.deepEqual(JSON.parse(held.pools),JSON.parse(held.corePools),'renderer must preserve actual core pool footprint after balance changes');assert.ok(pool.radius>0&&Number.isFinite(pool.radius));assert.ok(pool.damage>0&&Number.isFinite(pool.damage));assert.ok(Number.isFinite(pool.x)&&Number.isFinite(pool.y));
   await g08Page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>f+2,held.frame);assert.equal(await g08Page.locator('#stage').getAttribute('data-acid-pools'),held.pools);assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);
   await g08Page.screenshot({path:output+'/g10-acid-trail.png'});await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.acidPools==='[]');pass('G10 Acid Trail actual pool snapshot, pause and new run cleanup');
   if(await g08Page.locator('#stage').getAttribute('data-acid-pool-art-supported')==='true'){
    await g08Page.goto(host+'/?practice=1&g08=1&acidTrail=1&acidPoolArt=1&preset=acid-trail&profile=1');await gameReady(g08Page);
    await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.acidPools??'[]').length>0&&JSON.parse(document.querySelector('#stage').dataset.acidPoolArt??'{}').mapped===true);
    const evidence=await g08Page.locator('#stage').evaluate(el=>({pools:JSON.parse(el.dataset.acidPools),core:JSON.parse(el.dataset.coreAcidPools),art:JSON.parse(el.dataset.acidPoolArt)}));assert.deepEqual(evidence.pools,evidence.core);assert.deepEqual(evidence.art,{mapped:true,textureCount:1,baseLevelBytes:65536});await g08Page.screenshot({path:output+'/g10-acid-trail-textured.png'});pass('G10 shared Acid Trail surface map preserves real pool geometry');
   }
   // Exercise the real XP transaction and rotation, never assign the rank directly.
   await g08Page.goto(host+'/?practice=1&g08=1&acidTrail=1&acidTrailXpTest=1&profile=1');await gameReady(g08Page);
   assert.equal(await g08Page.locator('#stage').getAttribute('data-live-mutation'),'true','Acid Trail integration must preserve shipped live mutation');
   const xpChoices=g08Page.locator('#stage #upgrade .mutation-choices button');
   for(const name of ['Spit Gland','Thick Skin']){const button=xpChoices.filter({hasText:name});await button.waitFor();assert.equal(await g08Page.locator('#stage').getAttribute('data-acid-trail-rank'),'0');await button.click();}
   const trail=xpChoices.filter({hasText:'Acid Trail'});await trail.waitFor();assert.match(await trail.innerText(),/Weapon · XP only/);assert.match(await trail.innerText(),/Rank 0 → 1/);assert.equal(await g08Page.locator('#stage').getAttribute('data-acid-trail-rank'),'0');
   const t=Number(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'));await g08Page.waitForFunction(t=>{const d=document.querySelector('#stage').dataset;return d.simPaused==='false'&&Number(d.simElapsed)>t+.2;},t);
   await trail.click();await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return d.acidTrailRank==='1'&&JSON.parse(d.acidPools??'[]').length>0&&JSON.parse(d.acidTrailStats??'null')?.deposits>0;});
   const poolPair=await g08Page.locator('#stage').evaluate(el=>[JSON.parse(el.dataset.acidPools),JSON.parse(el.dataset.coreAcidPools)]);assert.deepEqual(...poolPair);assert.match(await g08Page.locator('#economy').innerText(),/Gold 0 · Level 4/);assert.match(await g08Page.locator('#build').innerText(),/Acid Trail 1/);assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-paused'),'false');await g08Page.screenshot({path:output+'/g10-acid-trail-xp.png'});pass('G10 real sequential XP offers acquire Acid Trail in live combat without Gold');
  }
  if(integrated){
   const expansions=[['parasiteSeeds','parasite-seeds','Parasite Seeds','Weapon',2],['chitinBlades','chitin-blades','Chitin Blades','Weapon',2],['toxicGlands','toxic-glands','Toxic Glands','Weapon',2],['bioelectricHorn','bioelectric-horn','Bioelectric Horn','Weapon',2],['serratedTissue','serrated-tissue','Serrated Tissue','Passive',2],['adaptiveMembrane','adaptive-membrane','Adaptive Membrane','Passive',1]];
   const xpEvidence=[];
   for(const [id,gate,name,kind,slots] of expansions){
    const growthCase=['refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)&&['chitinBlades','bioelectricHorn'].includes(id);
    await g08Page.goto(host+'/?practice=1&g08=1&profile=1&preset=base&'+id+'=1&expansionXpTest='+id+(growthCase?'&director=1&localGrowth=1&heroFace=1&heroTorso=1&heroCamera=1'+(['refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)?'&heroOrgans=1':'')+(['refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)?'&anatomicalTransition=1':'')+(['refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)?'&heroMaterials=1&skinTexture=256':''):''));await gameReady(g08Page);
    await requiredGate(g08Page,gate);await requiredGate(g08Page,'live-mutation');await requiredGate(g08Page,'core-cosmetic-only-gold');
    const rank=()=>g08Page.locator('#stage').evaluate((el,id)=>JSON.parse(el.dataset.expansionRanks??'{}')[id],id);
    const choices=g08Page.locator('#stage #upgrade .mutation-choices button');
    const names=id==='serratedTissue'?['Slappy Arm','Thick Skin']:['Spit Gland','Thick Skin'];
    for(const choice of names){
     const button=choices.filter({hasText:choice});await button.waitFor();assert.equal(await rank(),0);await button.click();
    }
    const target=choices.filter({hasText:name});await target.waitFor();
    const card=await target.innerText();assert.ok(card.includes(kind+' · XP only'));assert.match(card,/Rank 0 → 1/);assert.equal(await rank(),0);
    const before=await g08Page.locator('#stage').evaluate(el=>({time:Number(el.dataset.simElapsed),slots:document.querySelector('#build').textContent}));
    assert.match(before.slots,new RegExp('Weapons '+(id==='serratedTissue'?2:1)+'/4'));
    await g08Page.waitForFunction(t=>{const d=document.querySelector('#stage').dataset;return d.simPaused==='false'&&Number(d.simElapsed)>t+.2;},before.time);
    await target.click();
    await g08Page.waitForFunction(({id,name,kind,slots})=>{
     const d=document.querySelector('#stage').dataset,build=document.querySelector('#build').textContent,bonuses=document.querySelector('#bonuses').textContent,economy=document.querySelector('#economy').textContent;
     return JSON.parse(d.expansionRanks??'{}')[id]===1&&d.simPaused==='false'&&build.includes('Weapons '+slots+'/4')&&(kind==='Weapon'?build:bonuses).includes(name+' 1')&&economy==='Gold 0 · Level 4';
    },{id,name,kind,slots});
    await g08Page.locator('#upgrade').waitFor({state:'hidden'});
    const after=await g08Page.locator('#stage').evaluate(el=>({ranks:JSON.parse(el.dataset.expansionRanks),time:Number(el.dataset.simElapsed),build:document.querySelector('#build').textContent,bonuses:document.querySelector('#bonuses').textContent,economy:document.querySelector('#economy').textContent}));
    assert.equal(after.ranks[id],1);assert.ok(Object.entries(after.ranks).every(([other,n])=>other===id?n===1:n===0));assert.ok(after.time>before.time);
    if(growthCase){assert.equal(await g08Page.locator('#stage').getAttribute('data-local-growth-enabled'),'true');await g08Page.waitForFunction(id=>{const d=document.querySelector('#stage').dataset;return (JSON.parse(d.localGrowth??'{}').peak?.[id]??0)>0;},id);const growth=JSON.parse(await g08Page.locator('#stage').getAttribute('data-local-growth'));assert.ok(growth.cursor>=3);assert.ok(growth.peak[id]<=1);after.growth=growth;const face=JSON.parse(await g08Page.locator('#stage').getAttribute('data-hero-face')),torso=JSON.parse(await g08Page.locator('#stage').getAttribute('data-hero-torso'));assert.deepEqual(face,{mode:'premium',geometries:4,vertices:3300,triangles:5888});assert.deepEqual(torso,{mode:'premium',vertices:1617,triangles:2976});after.heroArt={face,torso};if(['refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){await g08Page.waitForFunction(id=>JSON.parse(document.querySelector('#stage').dataset.localGrowth??'{}').organs?.[id]?.reveal?.rank===1,id);const r=JSON.parse(await g08Page.locator('#stage').getAttribute('data-local-growth')).organs[id].reveal;assert.equal(r.weights.length,5);assert.ok(r.weights[0]>=0&&r.weights[0]<=1);assert.deepEqual(r.weights.slice(1),[0,0,0,0]);after.reveal=r;if(['refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)&&id==='bioelectricHorn'){await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.heroMaterialEvidence??'{}').minStep<4);after.heroMaterial=JSON.parse(await g08Page.locator('#stage').getAttribute('data-hero-material-evidence'));assert.equal(after.heroMaterial.roughness,.50);}}if(['refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){if(id==='chitinBlades'){await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.heroChitin??'{}').peak>0);const a=JSON.parse(await g08Page.locator('#stage').getAttribute('data-hero-chitin'));assert.equal(a.tier,1);assert.equal(a.triangles,1520);assert.ok(a.peak<=4);after.heroOrgan=a;}else{await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.heroHorn??'null')?.rank===1);const a=JSON.parse(await g08Page.locator('#stage').getAttribute('data-hero-horn'));assert.ok(a.coreScale.every(v=>Number.isFinite(v)&&v>0));after.heroOrgan=a;}}await g08Page.screenshot({path:output+'/g13-unified-growth-'+id+'.png'});pass('G13 actual XP receipt reaches local growth sampler: '+id);}
    xpEvidence.push({id,kind,card,before,after});
    pass('G11 actual sequential XP pickup transaction acquires '+name+' without Gold');
   }
   await writeFile(output+'/g11-expansion-xp-transactions.json',JSON.stringify(xpEvidence,null,2));
  }
  await g08Page.goto(host+'/?practice=1&g08=1&parasiteSeeds=1&parasiteTest=1&preset=parasite-seeds&profile=1');await gameReady(g08Page);
  if(await requiredGate(g08Page,'parasite-seeds')){
   assert.match(await g08Page.locator('#build').innerText(),/Parasite Seeds 1/);
   await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.parasitePresentation??'{}').infections?.length>0);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await g08Page.locator('#stage').evaluate(el=>({visual:JSON.parse(el.dataset.parasitePresentation),core:JSON.parse(el.dataset.coreParasiteSeeds),time:el.dataset.simElapsed,frame:Number(el.dataset.profileFrame)}));
   assert.deepEqual(held.visual.infections,held.core.map(({id,targetId,x,y,born,detonatesAt,damage,generation})=>({id,targetId,x,y,born,detonatesAt,damage,generation})));
   await g08Page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>f+2,held.frame);assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);assert.deepEqual(JSON.parse(await g08Page.locator('#stage').getAttribute('data-parasite-presentation')),held.visual);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return JSON.parse(d.parasiteStats??'null')?.detonations>0&&JSON.parse(d.parasitePresentation??'{}').releases?.length>0;});
   await g08Page.screenshot({path:output+'/g10-parasite-seeds.png'});await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);await g08Page.waitForFunction(()=>{const d=JSON.parse(document.querySelector('#stage').dataset.parasitePresentation??'{}');return d.infections?.length===0&&d.releases?.length===0;});pass('G10 Parasite Seeds actual host tracking, pause, detonation receipt and restart cleanup');
  }
  await g08Page.goto(host+'/?practice=1&g08=1&chitinBlades=1&preset=chitin-blades&profile=1');await gameReady(g08Page);
  if(await requiredGate(g08Page,'chitin-blades')){
   assert.match(await g08Page.locator('#build').innerText(),/Chitin Blades 1/);
   await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.chitinPresentation??'{}').blades?.length===2);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await g08Page.locator('#stage').evaluate(el=>({visual:JSON.parse(el.dataset.chitinPresentation),core:JSON.parse(el.dataset.coreChitinBlades),time:el.dataset.simElapsed,frame:Number(el.dataset.profileFrame)}));
   assert.deepEqual(held.visual.blades,held.core);
   const artAvailable=await g08Page.locator('#stage').getAttribute('data-chitin-art-supported')==='true';
   const art=JSON.parse(await g08Page.locator('#stage').getAttribute('data-chitin-art'));
   assert.deepEqual(art,{mode:artAvailable?'crescent':'fallback',mapped:false,sharedGeometry:true,sharedMaterial:true,visibleBlades:2});
   await g08Page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>f+2,held.frame);
   assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);
   assert.deepEqual(JSON.parse(await g08Page.locator('#stage').getAttribute('data-chitin-presentation')),held.visual);
   await g08Page.screenshot({path:output+'/g10-chitin-blades.png'});
   await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);
   await g08Page.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#stage').dataset.chitinPresentation??'{}');return s.blades?.length===0&&s.contacts?.length===0;});
   pass('G10 Chitin Blades authoritative orbit, pause and restart cleanup');
   if(integrated){
    // Observe actual profile output before boot: the response lasts only .18s.
    // A slow gameReady/browser poll must not miss the first accepted contact.
    await g08Page.addInitScript(()=>{
     if(new URLSearchParams(location.search).get('chitinTest')!=='1')return;
     const observer=new MutationObserver(()=>{
      const d=document.querySelector('#stage')?.dataset;if(!d)return;
      const response=JSON.parse(d.chitinBodyResponse??'null');
      if(!(response?.weight>0))return;
      window.__chitinFirstResponse={response,host:JSON.parse(d.chitinPresentation),stats:JSON.parse(d.chitinStats),elapsed:Number(d.simElapsed)};
      observer.disconnect();
     });
     observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-chitin-body-response']});
    });
    await g08Page.goto(host+'/?practice=1&g08=1&director=1&chitinBlades=1&chitinTest=1&preset=chitin-blades&profile=1');await gameReady(g08Page);
    assert.equal(await g08Page.locator('#auto').isChecked(),false);
    const active=await g08Page.waitForFunction(()=>window.__chitinFirstResponse??false);
    const {response,host:accepted,stats,elapsed}=await active.jsonValue();await active.dispose();
    assert.ok(stats.contacts>0&&response.weight<=1&&response.body.y<0&&response.body.pitch>0);
    assert.ok(response.contacts.length>0&&response.contacts.every(c=>accepted.contacts.some(r=>r.id===c.id&&r.bladeId===c.bladeId&&r.targetId===c.targetId&&r.born===c.born&&r.x===c.x&&r.y===c.y&&r.hpDamage===c.hpDamage)&&elapsed>=c.born&&elapsed-c.born<.18));
    await openSettings(g08Page);await g08Page.locator('#reduced').check();await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.chitinBodyResponse??'null')?.weight===0);
    await g08Page.locator('#reduced').uncheck();await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return JSON.parse(d.chitinBodyResponse??'null')?.weight===0&&JSON.parse(d.chitinPresentation??'{}').contacts?.length===0;});
    pass('G11 Chitin accepted contact body response, reduced motion and restart');
   }
   if(artAvailable&&textureAvailable){
    await g08Page.goto(host+'/?practice=1&g08=1&chitinBlades=1&preset=chitin-blades&profile=1&skinTexture=256');await gameReady(g08Page);
    await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,a=JSON.parse(d.chitinArt??'{}');return a.mode==='crescent'&&a.mapped&&a.visibleBlades===2;});
    const mapped=await g08Page.locator('#stage').evaluate(el=>({art:JSON.parse(el.dataset.chitinArt),skin:JSON.parse(el.dataset.skinTexture),core:JSON.parse(el.dataset.coreChitinBlades),visual:JSON.parse(el.dataset.chitinPresentation)}));
    assert.equal(mapped.skin.textureCount,3);assert.equal(mapped.art.sharedGeometry,true);assert.equal(mapped.art.sharedMaterial,true);assert.deepEqual(mapped.visual.blades,mapped.core);
    await g08Page.screenshot({path:output+'/g10-chitin-crescent-pbr.png'});
    await g08Page.goto(host+'/?practice=1&g08=1&chitinBlades=1&preset=chitin-blades&profile=1&skinTexture=256&chitinArt=0');await gameReady(g08Page);
    await g08Page.waitForFunction(()=>{const a=JSON.parse(document.querySelector('#stage').dataset.chitinArt??'{}');return a.mode==='fallback'&&!a.mapped&&a.visibleBlades===2;});
    pass('G10 original Chitin crescent with borrowed PBR maps and fallback comparison');
   }
  }
  await g08Page.goto(host+'/?practice=1&g08=1&toxicGlands=1&toxicCloud=1&toxicTest=1&preset=toxic-glands&profile=1');await gameReady(g08Page);
  if(await requiredGate(g08Page,'toxic-glands')){
   assert.match(await g08Page.locator('#build').innerText(),/Toxic Glands 1/);
   await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.toxicPresentation??'{}').exposures?.length>0);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await g08Page.locator('#stage').evaluate(el=>({visual:JSON.parse(el.dataset.toxicPresentation),core:JSON.parse(el.dataset.coreToxicExposures),time:el.dataset.simElapsed,frame:Number(el.dataset.profileFrame)}));
   assert.deepEqual(held.visual.exposures,held.core);
   await g08Page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>f+2,held.frame);assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);
   assert.deepEqual(JSON.parse(await g08Page.locator('#stage').getAttribute('data-toxic-presentation')),held.visual);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return JSON.parse(d.toxicStats??'null')?.ticks>0;});
   await g08Page.screenshot({path:output+'/g10-toxic-glands.png'});
   await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);
   await g08Page.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#stage').dataset.toxicPresentation??'{}');return s.exposures?.length===0&&s.pulses?.length===0;});
   pass('G10 Toxic Glands target exposure parity, pause, actual tick and restart cleanup');
   assert.equal(await g08Page.locator('#stage').getAttribute('data-toxic-cloud-enabled'),'true');
   await openSettings(g08Page);
   await g08Page.locator('#combat-effects').selectOption('enhanced');await g08Page.locator('#preset').selectOption('toxic-glands');await gameReady(g08Page);
   await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,c=JSON.parse(d.toxicCloud??'{}'),p=JSON.parse(d.toxicPresentation??'{}');return c.points>0&&c.points<=64&&c.points===16*p.pulses.length;});
   await g08Page.screenshot({path:output+'/g11-toxic-cloud.png'});
   await g08Page.locator('#reduced').check();await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.toxicCloud??'{}').points===0);
   await g08Page.locator('#reduced').uncheck();await g08Page.locator('#combat-effects').selectOption('minimal');await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.toxicCloud??'{}').points===0);
   await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);
   pass('G11 accepted Toxic Glands cloud budget, reduced motion and minimal quality');
  }
  await g08Page.goto(host+'/?practice=1&g08=1&director=1&bioelectricHorn=1&hornArcs=1&hornTest=1&preset=bioelectric-horn&profile=1');await gameReady(g08Page);
  if(await requiredGate(g08Page,'bioelectric-horn')){
   assert.match(await g08Page.locator('#build').innerText(),/Bioelectric Horn 1/);
   const castHandle=await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,casts=JSON.parse(d.hornPresentation??'[]'),stats=JSON.parse(d.hornStats??'null');return casts.length&&stats?.casts>0?{cast:casts.at(-1),stats}:false;});
   const {cast,stats}=await castHandle.jsonValue();await castHandle.dispose();
   assert.equal(cast.length,250);assert.equal(cast.halfWidth,22);assert.ok(cast.targets.length>0&&cast.targets.length<=3);assert.ok(stats.hits<=stats.casts*3);
   assert.equal(new Set(cast.targets.map(t=>t.id)).size,cast.targets.length);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await g08Page.locator('#stage').evaluate(el=>({visual:JSON.parse(el.dataset.hornPresentation),time:el.dataset.simElapsed,frame:Number(el.dataset.profileFrame)}));
   await g08Page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>f+2,held.frame);assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);
   assert.deepEqual(JSON.parse(await g08Page.locator('#stage').getAttribute('data-horn-presentation')),held.visual);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.hornPresentation??'[]').length>0);
   await g08Page.screenshot({path:output+'/g10-bioelectric-horn.png'});
   await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.hornPresentation??'[]').length===0);
   pass('G10 Bioelectric Horn actual cast receipt, straight footprint, pause and restart');
   assert.equal(await g08Page.locator('#stage').getAttribute('data-horn-arcs-enabled'),'true');
   await openSettings(g08Page);
   await g08Page.locator('#combat-effects').selectOption('enhanced');await g08Page.locator('#preset').selectOption('bioelectric-horn');await gameReady(g08Page);
   await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,a=JSON.parse(d.hornArcs??'{}'),p=JSON.parse(d.hornPresentation??'[]');return a.segments>0&&a.segments<=144&&a.segments===36*p.length;});
   await g08Page.screenshot({path:output+'/g11-horn-arcs.png'});
   await g08Page.locator('#reduced').check();await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.hornArcs??'{}').segments===0);
   await g08Page.locator('#reduced').uncheck();await g08Page.locator('#combat-effects').selectOption('minimal');await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.hornArcs??'{}').segments===0);
   await g08Page.locator('#combat-effects').selectOption('standard');await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);
   pass('G11 accepted straight electrical filaments, quality cap and reduced motion');
   // Optional B/C spring contract: never manufacture a nonzero spring in D.
   await g08Page.locator('#preset').selectOption('bioelectric-horn');await gameReady(g08Page);
   const initialOrgan=await g08Page.locator('#stage').evaluate(el=>JSON.parse(el.dataset.organMotion??'{"channels":{},"layouts":[]}'));
   if(integrated||Object.hasOwn(initialOrgan.channels,'bioelectricHorn')){
    const handle=await g08Page.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#stage').dataset.organMotion??'{}');return s.channels?.bioelectricHorn?.strain>0?s:false;});
    const motion=await handle.jsonValue();await handle.dispose();const channel=motion.channels.bioelectricHorn;
    assert.ok(channel.strain<=1);assert.ok(channel.scale.every(v=>v>=.9&&v<=1.12));assert.ok(Math.abs(channel.scale.reduce((a,b)=>a*b,1)-1)<1e-8);
    assert.deepEqual(Object.keys(motion.channels),['bioelectricHorn']);assert.ok(motion.layouts.every(r=>r.id==='bioelectricHorn'&&r.coreScale.every(Number.isFinite)));if(integrated)assert.equal(motion.layouts.length,1,'Integrated rig must return horn clearance layout');
    await g08Page.locator('#reduced').check();await g08Page.waitForFunction(()=>Object.keys(JSON.parse(document.querySelector('#stage').dataset.organMotion??'{}').channels??{}).length===0);
    await g08Page.locator('#reduced').uncheck();
    await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);await g08Page.waitForFunction(()=>Object.keys(JSON.parse(document.querySelector('#stage').dataset.organMotion??'{}').channels??{}).length===0);
    pass('G11 actual B organ spring input, bounded strain, reduced-motion and rank-removal suppression');
   }
  }
  await g08Page.goto(host+'/?practice=1&g08=1&serratedTissue=1&bleedTest=1&preset=serrated-tissue&profile=1');await gameReady(g08Page);
  if(await requiredGate(g08Page,'serrated-tissue')){
   assert.match(await g08Page.locator('#bonuses').innerText(),/Serrated Tissue 1/);assert.match(await g08Page.locator('#build').innerText(),/Weapons 1\/4.*Slappy Arm 3/);
   await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.bleedPresentation??'{}').exposures?.length>0);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await g08Page.locator('#stage').evaluate(el=>({visual:JSON.parse(el.dataset.bleedPresentation),core:JSON.parse(el.dataset.coreBleedExposures),time:el.dataset.simElapsed,frame:Number(el.dataset.profileFrame)}));assert.deepEqual(held.visual.exposures,held.core);
   await g08Page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>f+2,held.frame);assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);assert.deepEqual(JSON.parse(await g08Page.locator('#stage').getAttribute('data-bleed-presentation')),held.visual);
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>{const stats=JSON.parse(document.querySelector('#stage').dataset.bleedStats??'null');return stats?.ticks>0&&stats.hits>0;});
   await g08Page.screenshot({path:output+'/g10-serrated-tissue.png'});
   await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);await g08Page.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#stage').dataset.bleedPresentation??'{}');return s.exposures?.length===0&&s.ticks?.length===0;});
   pass('G10 Serrated Tissue passive slot, target status, actual HP tick, pause and restart');
  }
  await g08Page.goto(host+'/?practice=1&g08=1&adaptiveMembrane=1&adaptiveTest=1&preset=adaptive-membrane&profile=1');await gameReady(g08Page);
  if(await requiredGate(g08Page,'adaptive-membrane')){
   await g08Page.locator('#auto').uncheck();
   assert.match(await g08Page.locator('#bonuses').innerText(),/Adaptive Membrane 3/);assert.equal(await g08Page.locator('#membrane-row').isVisible(),false);
   await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,s=JSON.parse(d.adaptiveStats??'null');return s?.hits>0&&s.prevented>0;});
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await g08Page.locator('#stage').evaluate(el=>({visual:JSON.parse(el.dataset.adaptivePresentation),core:JSON.parse(el.dataset.coreAdaptation),time:el.dataset.simElapsed,frame:Number(el.dataset.profileFrame)}));assert.deepEqual(held.visual.learned,held.core);
   await g08Page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>f+2,held.frame);assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);assert.deepEqual(JSON.parse(await g08Page.locator('#stage').getAttribute('data-adaptive-presentation')),held.visual);
   if(integrated)await adaptiveSurface(g08Page,6,false);
   await g08Page.screenshot({path:output+'/g10-adaptive-membrane.png'});
   await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);await g08Page.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#stage').dataset.adaptivePresentation??'{}');return s.learned===null&&s.receipts?.length===0;});
   if(integrated)await adaptiveSurface(g08Page,0,false);
   pass('G10 Adaptive Membrane learned source, actual mitigation, pause and restart');
   if(integrated){
    // Geometry/material evidence is independent of mitigation receipts.
    await g08Page.goto(host+'/?practice=1&g08=1&director=1&adaptiveMembrane=1&preset=adaptive-membrane&profile=1&skinTexture=256');await gameReady(g08Page);
    await requiredGate(g08Page,'organ-surface-enabled');
    const full=await adaptiveSurface(g08Page,6,true);
    await g08Page.screenshot({path:output+'/g11-adaptive-regional-pbr.png'});
    await openSettings(g08Page);await g08Page.locator('#reduced').check();
    const reduced=await adaptiveSurface(g08Page,6,true);
    await g08Page.locator('#preset').selectOption('base');await gameReady(g08Page);
    const reset=await adaptiveSurface(g08Page,0,true);
    await writeFile(output+'/g11-adaptive-regional-pbr.json',JSON.stringify({full,reduced,reset},null,2));
    pass('G11 Adaptive Membrane six visible UV-mapped panels, shared maps, reduced motion and restart removal');
   }
  }
  // Runtime torso PBR maps, fixed quality per unsaved renderer lifetime.
  if(textureAvailable){
   const evidenceRows=[];
   for(const size of [0,256,512]){
    await g08Page.goto(host+'/?practice=1&g08=1&director=1&profile=1&skinTexture='+size);await gameReady(g08Page);
    await g08Page.waitForFunction(size=>{const a=JSON.parse(document.querySelector('#stage').dataset.skinTexture??'{}');return a.size===size&&a.mapped===(size>0)&&a.rendererTextures>=(size?3:0);},size);
    await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
    const art=JSON.parse(await g08Page.locator('#stage').getAttribute('data-skin-texture'));assert.equal(art.textureCount,size?3:0);assert.equal(art.baseLevelBytes,3*size*size*4);
    const viewport=await g08Page.locator('#stage').boundingBox();if(evidenceRows.length)assert.deepEqual(viewport,evidenceRows[0].viewport);
    await g08Page.screenshot({path:output+'/g10-torso-'+size+'.png'});evidenceRows.push({size,art,viewport});
    await g08Page.locator('#restart').click();await gameReady(g08Page);await g08Page.waitForFunction(size=>{const a=JSON.parse(document.querySelector('#stage').dataset.skinTexture??'{}');return a.size===size&&a.mapped===(size>0);},size);
    const after=JSON.parse(await g08Page.locator('#stage').getAttribute('data-skin-texture'));assert.equal(after.textureCount,art.textureCount);assert.equal(after.baseMaterials,art.baseMaterials);
   }
   await writeFile(output+'/g10-torso-textures.json',JSON.stringify(evidenceRows,null,2));
   // Actual installed multi-mutation morphology, not just the unmutated base torso.
   await g08Page.goto(host+'/?practice=1&g08=1&director=1&profile=1&skinTexture=256&preset=g08-arsenal');await gameReady(g08Page);
   await g08Page.waitForFunction(()=>{const a=JSON.parse(document.querySelector('#stage').dataset.skinTexture??'{}');return a.size===256&&a.mapped&&a.textureCount===3;});
   assert.match(await g08Page.locator('#build').innerText(),/Tendril.*2/);await g08Page.screenshot({path:output+'/g10-textured-arsenal.png'});
   pass('G10 real torso PBR maps at off/256/512, shared bank, restart and mixed mutation morphology');
   // Actual visible organ meshes and material identity, not just configured bank.
   await g08Page.goto(host+'/?practice=1&g08=1&director=1&profile=1&skinTexture=256&bioelectricHorn=1&preset=bioelectric-horn');await gameReady(g08Page);
   if(await requiredGate(g08Page,'organ-surface-enabled')){
    const visible=await g08Page.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#stage').dataset.organSurface??'{}');return s.regions?.some(r=>r.expectedMapped)?s:false;});
    const regional=await visible.jsonValue();await visible.dispose();assert.ok(regional.regions.filter(r=>r.expectedMapped).every(r=>r.uv&&r.mapped&&r.normal.every((v,i)=>v===r.expectedNormal[i])));
    assert.equal(JSON.parse(await g08Page.locator('#stage').getAttribute('data-skin-texture')).textureCount,3);
    await g08Page.screenshot({path:output+'/g11-regional-organ-pbr.png'});
    await openSettings(g08Page);await g08Page.locator('#reduced').check();
    await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.organSurface??'{}').regions?.some(r=>r.expectedMapped&&r.mapped));
    await g08Page.locator('#restart').click();await gameReady(g08Page);await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.organSurface??'{}').regions?.some(r=>r.expectedMapped&&r.mapped));
    await g08Page.goto(host+'/?practice=1&g08=1&director=1&profile=1&skinTexture=256&organSurface=0&bioelectricHorn=1&preset=bioelectric-horn');await gameReady(g08Page);
    assert.equal(await g08Page.locator('#stage').getAttribute('data-organ-surface-enabled'),'false');await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.organSurface??'{}').regions?.length>0);
    assert.ok(JSON.parse(await g08Page.locator('#stage').getAttribute('data-organ-surface')).regions.every(r=>!r.mapped));assert.equal(JSON.parse(await g08Page.locator('#stage').getAttribute('data-skin-texture')).textureCount,3);
    pass('G11 live regional organ UVs, shared map identity, U/V normals, reduced motion, restart and off comparison');
   }
  }
  await g08Page.goto(host+'/?practice=1&g08=1&biome=containment&preset=boss&profile=1');await gameReady(g08Page);
  await g08Page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.bossArtTier)>=1&&Number(document.querySelector('#stage').dataset.bossArtSlots)>=2,{},{timeout:30000});
  const slots=Number(await g08Page.locator('#stage').getAttribute('data-boss-art-slots'));assert.ok(slots>=2&&slots<=5);await g08Page.screenshot({path:output+'/g08-boss.png'});pass('G08 live boss metamorph rig uses accepted tier');
  await g08Page.goto(host+'/?practice=1&g08=1&ecosystem=1&creatureArt=1&roleArtTest=1&biome=containment&biomeDepth=layered&profile=1');await gameReady(g08Page);
  if(await g08Page.locator('#stage').getAttribute('data-ornament-art')==='true'){
   await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.artDetails??'{}').ornamentGeometries===4);
   const art=JSON.parse(await g08Page.locator('#stage').getAttribute('data-art-details'));assert.deepEqual(art.environment,{depth:'layered',batches:4,instances:160});
   await g08Page.screenshot({path:output+'/g09-role-art-layered.png'});await g08Page.locator('#restart').click();await gameReady(g08Page);await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.artDetails??'{}').ornamentGeometries===4);
   pass('G09 four shared live role geometries and layered environment batches');
  }
  // Same real boss warning geometry with and without the original panel floor.
  if(floorAvailable){
   const rows=[];
   for(const mode of ['grid','panels']){
    await g08Page.goto(host+'/?practice=1&g08=1&enemyDirector=1&advancedBoss=1&bossFixture=slam&preset=boss&biome=containment&profile=1&floorSurface='+mode);await gameReady(g08Page);
    await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.bossTelegraph??'null')?.kind==='slam',{},{timeout:20000});
    await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
    const state=await g08Page.locator('#stage').evaluate(el=>({floor:JSON.parse(el.dataset.floorSurface),warning:JSON.parse(el.dataset.bossTelegraph),core:JSON.parse(el.dataset.bossCoreWarning),hits:Number(el.dataset.bossHits)}));
    assert.equal(state.floor.mode,mode);assert.equal(state.floor.mapped,mode==='panels');assert.equal(state.floor.gridVisible,mode==='grid');assert.equal(state.floor.textureCount,mode==='panels'?3:0);assert.equal(state.floor.baseLevelBytes,mode==='panels'?786432:0);
    assert.equal(state.hits,0);assert.equal(state.warning.radius,84);for(const k of ['id','kind','x','y','radius','progress'])assert.equal(state.warning[k],state.core[k]);
    await g08Page.screenshot({path:output+'/g10-floor-'+mode+'-slam.png'});
    await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.bossHits)===1,{},{timeout:20000});assert.equal(Number(await g08Page.locator('#stage').getAttribute('data-sim-hp')),76);rows.push(state);
   }
   await writeFile(output+'/g10-floor-warning.json',JSON.stringify(rows,null,2));pass('G10 panel floor maps, grid suppression and real boss warning/damage parity');
  }
  for(const [kind,radius,damage] of [['slam',84,24],['reactor',62,20],['inspection',24,22]]){
   await g08Page.goto(host+'/?practice=1&g08=1&enemyDirector=1&advancedBoss=1&bossFixture='+kind+'&preset=boss&profile=1&creatureArt=1');await gameReady(g08Page);
   assert.equal(await g08Page.locator('#stage').getAttribute('data-advanced-boss'),'true');
   await g08Page.waitForFunction(kind=>{const d=document.querySelector('#stage').dataset,w=JSON.parse(d.bossTelegraph??'null');return w?.kind===kind&&JSON.parse(d.enemyAttacks??'[]').some(a=>a.actorId===w.id&&a.pattern===kind&&a.phase==='anticipation');},kind,{timeout:20000});
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await g08Page.locator('#stage').evaluate(e=>({time:e.dataset.simElapsed,telegraph:JSON.parse(e.dataset.bossTelegraph),core:JSON.parse(e.dataset.bossCoreWarning),hits:Number(e.dataset.bossHits)}));
   assert.equal(held.hits,0);assert.equal(held.telegraph.kind,kind);assert.equal(held.telegraph.radius,radius);
   for(const k of ['id','kind','x','y','radius','progress'])assert.equal(held.telegraph[k],held.core[k]);
   if(kind==='inspection'){assert.equal(held.telegraph.endX,held.core.endX);assert.equal(held.telegraph.endY,held.core.endY);assert.equal(held.telegraph.vertices,66);}else assert.equal(held.telegraph.vertices,64);
   await g08Page.locator('#advanced-settings summary').click();await g08Page.locator('#reduced').check();
   await g08Page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.bossTelegraph??'null')?.opacity===.32);
   assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);
   const still=JSON.parse(await g08Page.locator('#stage').getAttribute('data-boss-telegraph'));for(const k of ['x','y','radius','progress','endX','endY'])assert.equal(still[k],held.telegraph[k]);
   if(await g08Page.locator('#stage').getAttribute('data-boss-part-art')==='true'){
    const art=JSON.parse(await g08Page.locator('#stage').getAttribute('data-art-details'));assert.equal(art.bossGeometries,3);assert.equal(Number(await g08Page.locator('#stage').getAttribute('data-boss-art-tier')),kind==='slam'?1:kind==='reactor'?2:3);assert.equal(Number(await g08Page.locator('#stage').getAttribute('data-boss-art-slots')),kind==='slam'?2:5);
    pass('G09 shared sculpted boss geometry '+kind);
   }
   await g08Page.screenshot({path:output+'/g08-boss-'+kind+'.png'});
   await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return Number(d.bossHits)===1&&JSON.parse(d.bossTelegraph??'null')===null;},{},{timeout:20000});
   assert.equal(Number(await g08Page.locator('#stage').getAttribute('data-sim-hp')),100-damage);
   pass('G08 boss '+kind+' actual locked telegraph, reduced motion and single release');
  }
  await g08Page.goto(host+'/?practice=1&g08=1&director=1&interceptionTest=1&preset=g08-specialist&profile=1');await gameReady(g08Page);
  assert.equal(await g08Page.locator('#stage').getAttribute('data-director'),'true');
  await g08Page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return JSON.parse(d.interception??'{}').peak>0&&JSON.parse(d.directorAttacks??'[]').some(a=>['tendril','bone'].includes(a.weapon));},{},{timeout:20000});
  const receipt=JSON.parse(await g08Page.locator('#stage').getAttribute('data-interception'));assert.equal(receipt.total,1);assert.equal(receipt.last.projectileId,90001);assert.ok(Number.isFinite(receipt.last.x)&&Number.isFinite(receipt.last.y));assert.match(await g08Page.locator('#status').innerText(),/Kills 0/);
  await g08Page.locator('#pause').click();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');const held=await g08Page.locator('#stage').evaluate(e=>({time:e.dataset.simElapsed,attacks:e.dataset.directorAttacks,frame:Number(e.dataset.profileFrame)}));await g08Page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>=f+3,held.frame);assert.equal(await g08Page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);assert.equal(await g08Page.locator('#stage').getAttribute('data-director-attacks'),held.attacks);
  await g08Page.locator('#advanced-settings summary').click();await g08Page.locator('#reduced').check();await g08Page.waitForFunction(()=>document.querySelector('#stage').dataset.interceptionActive==='0');assert.equal(JSON.parse(await g08Page.locator('#stage').getAttribute('data-interception')).total,1);await g08Page.screenshot({path:output+'/g08-interception.png'});pass('G08 actual defensive interception and director pause/reduced motion');
 }else assert.match(await g08Page.locator('#notice').innerText(),/G08 modules unavailable/);
 await g08Context.close();
 // Same deterministic practice workload, fixed 1/60 simulation tick, sequential contexts.
 // SwiftShader/CI is a reproducible diagnostic, not real desktop/mobile hardware.
 const reports=[];
 for(const dpr of [1,.75]){
  const c=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  await page.goto(host+'/?practice=1&tactics=1&preset=tactical-test&benchmark=1&dpr='+dpr);
  await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:120000});
  const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));
  await writeFile(output+'/benchmark-dpr-'+dpr+'.json',JSON.stringify(report,null,2));
  assert.equal(report.status,'complete',JSON.stringify({reason:report.reason,changedKeys:report.changedKeys,config:report.config}));assert.equal(report.validFrames,90);assert.equal(report.warmupCompleted,30);assert.equal(report.invalidFrames,0);assert.equal(report.config.dpr,dpr);assert.ok(report.metrics.maxActors>0);assert.ok(report.metrics.maxDrawCalls>0);
  reports.push(report);await page.screenshot({path:output+'/benchmark-dpr-'+dpr+'.png'});await c.close();
 }
 assert.deepEqual(reports[0].final,reports[1].final,'render DPR must not change fixed-step gameplay');
 const benchmarkEvidence={browser:browser.version(),backend:'ANGLE SwiftShader (software)',platform:process.platform,arch:process.arch,commit:process.env.GITHUB_SHA??null,reports};
 await writeFile(output+'/g08-render-benchmark.json',JSON.stringify(benchmarkEvidence,null,2));
 for(const r of reports)console.log('G08_BENCHMARK',JSON.stringify({config:r.config,metrics:r.metrics,final:r.final}));
 pass('fixed-step practice render benchmark and DPR gameplay parity');
 if(g08Active){const crowdReports=[];
 for(const n of [12,24,36]){const pair=[];for(const optimized of [false,true]){
  const c=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=0.75&crowd='+n+(optimized?'&creatureLOD=1&spatial=1':''));
  await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
  const r=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));await writeFile(output+'/crowd-'+n+'-'+optimized+'.json',JSON.stringify(r,null,2));
  assert.equal(r.status,'complete',JSON.stringify({reason:r.reason,changedKeys:r.changedKeys}));assert.equal(r.config.crowd,n);assert.equal(r.validFrames,45);assert.equal(r.warmupCompleted,15);assert.equal(r.invalidFrames,0);assert.equal(r.config.lod,optimized);assert.equal(r.config.spatial,optimized);assert.ok(r.metrics.maxActors>=n,'crowd fixture did not reach requested actor count');
  pair.push(r);await page.screenshot({path:output+'/crowd-'+n+'-'+optimized+'.png'});await c.close();
 }assert.deepEqual(pair[0].final,pair[1].final,'crowd visual settings must preserve gameplay');crowdReports.push(...pair);}
 const c=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
 await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=0.75&crowd=36&rigidBatch=1');
 await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
 const r=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));await writeFile(output+'/crowd-36-rigid.json',JSON.stringify(r,null,2));
 const control=crowdReports.find(r=>r.config.crowd===36&&!r.config.lod&&!r.config.spatial);assert.equal(r.status,'complete',r.reason);assert.equal(r.validFrames,45);assert.equal(r.config.rigidBatch,true);assert.ok(r.metrics.maxRigidParts>r.metrics.maxRigidDraws);assert.ok(r.metrics.maxDrawCalls<control.metrics.maxDrawCalls);assert.deepEqual(r.final,control.final);crowdReports.push(r);await page.screenshot({path:output+'/crowd-36-rigid.png'});await c.close();pass('G08 rigid batching lowers draw calls with identical gameplay');
 await writeFile(output+'/g08-crowd-benchmark.json',JSON.stringify({...benchmarkEvidence,reports:crowdReports},null,2));for(const r of crowdReports)console.log('G08_CROWD',JSON.stringify({config:r.config,metrics:r.metrics}));pass('G08 12/24/36 actor crowd benchmark and gameplay parity');
 if(textureAvailable){
  const textureReports=[];
  for(const n of [12,24,36]){
   const control=crowdReports.find(r=>r.config.crowd===n&&!r.config.lod&&!r.config.spatial&&!r.config.rigidBatch);assert.ok(control);assert.equal(control.config.skinTexture,0);assert.equal(control.config.organSurface,false);textureReports.push(control);
   for(const size of [256,512]){
    const c=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=0.75&crowd='+n+'&organSurface=0&skinTexture='+size);await gameReady(page);
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const r=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));await writeFile(output+'/texture-crowd-'+n+'-'+size+'.json',JSON.stringify(r,null,2));
     assert.equal(r.status,'complete',JSON.stringify({reason:r.reason,changedKeys:r.changedKeys}));assert.equal(r.validFrames,45);assert.equal(r.warmupCompleted,15);assert.equal(r.invalidFrames,0);assert.equal(r.config.skinTexture,size);assert.equal(r.config.organSurface,false);
     assert.deepEqual({...r.config,skinTexture:0},control.config,'only texture quality may vary');assert.deepEqual(r.final,control.final,'texture quality must not affect gameplay');
     assert.equal(r.metrics.maxDrawCalls,control.metrics.maxDrawCalls);assert.equal(r.metrics.maxTriangles,control.metrics.maxTriangles);assert.equal(r.metrics.maxTextures,control.metrics.maxTextures+3);
     textureReports.push(r);await page.screenshot({path:output+'/texture-crowd-'+n+'-'+size+'.png'});
    }finally{await c.close();}
   }
  }
  await writeFile(output+'/g10-texture-benchmark.json',JSON.stringify({...benchmarkEvidence,reports:textureReports},null,2));
  for(const r of textureReports)console.log('G10_TEXTURE_CROWD',JSON.stringify({config:r.config,metrics:r.metrics,final:r.final}));pass('G10 matched 12/24/36 actor texture tiers, draw topology and fixed-step gameplay parity');
 }
}
 if(['refs/heads/dev/g08-g13d1-visual-review','refs/heads/dev/g08-g13d2-quality-review','refs/heads/dev/g08-g13d3-hero-camera-review','refs/heads/dev/g08-g13d4-receipt-host-review','refs/heads/dev/g08-g13d6-hero-face-review','refs/heads/dev/g08-g13d7-hero-torso-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const pairs=[];
  for(const [viewport,crowd] of [[{width:1280,height:800},12],[{width:390,height:844},24]]){
   const variants=[];
   for(const [label,lighting,contact] of [['baseline',false,false],['lighting',true,false],['contact',false,true]]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=0.75&crowd='+crowd+'&visualLighting='+Number(lighting)+'&visualContact='+Number(contact)+(heroReviewGate?'&freezeCapture=1':''));
     await gameReady(page);await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const r=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark')),actual=JSON.parse(await page.locator('#stage').getAttribute('data-visual-pilot'));
     assert.equal(r.status,'complete',r.reason);assert.equal(r.validFrames,45);assert.equal(r.invalidFrames,0);assert.equal(actual.lighting,lighting);assert.equal(actual.contact,contact);assert.equal(actual.sharedContactTexture,contact);assert.equal(r.config.visualLighting,lighting);assert.equal(r.config.visualContact,contact);
     if(variants.length){const control=variants[0].report;assert.deepEqual({...r.config,visualLighting:false,visualContact:false},control.config);assert.deepEqual(r.final,control.final);assert.equal(r.metrics.maxDrawCalls,control.metrics.maxDrawCalls);assert.equal(r.metrics.maxTriangles,control.metrics.maxTriangles);assert.equal(r.metrics.maxTextures,control.metrics.maxTextures+Number(contact));}
     const filename='g13-'+viewport.width+'-'+label;let frozen=null;if(heroReviewGate){await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture'));assert.deepEqual(frozen.state,r.final);if(variants.length)assert.deepEqual(frozen.camera,variants[0].frozen.camera);}await page.screenshot({path:output+'/'+filename+'.png'});if(frozen)assert.deepEqual(JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture')),frozen);variants.push({label,actual,report:r,frozen});
    }finally{await c.close();}
   }
   pairs.push({viewport,crowd,variants});
  }
  await writeFile(output+'/g13-visual-pilot.json',JSON.stringify({browser:browser.version(),backend:'ANGLE SwiftShader (software)',commit:process.env.GITHUB_SHA,pairs},null,2));
  pass('G13 separate lighting/contact pilots preserve gameplay, topology and bounded shared texture in desktop and portrait');
 }
 if(['refs/heads/dev/g08-g13d2-quality-review','refs/heads/dev/g08-g13d3-hero-camera-review','refs/heads/dev/g08-g13d4-receipt-host-review','refs/heads/dev/g08-g13d6-hero-face-review','refs/heads/dev/g08-g13d7-hero-torso-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:2}),page=await c.newPage();observe(page);
  try{
   await page.goto(host+'/?practice=1&profile=1');await gameReady(page);await page.locator('#pause').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');await openSettings(page);
   const before=await page.locator('#stage').evaluate(e=>({elapsed:e.dataset.simElapsed,hp:e.dataset.simHp,initial:e.dataset.initialRun}));
   for(const [preset,ratio] of [['low',.75],['medium',1],['high',1.5],['adaptive30',1.5],['default',1.5]]){
    await page.locator('#quality').selectOption(preset);await page.waitForFunction(({preset,ratio})=>{const q=JSON.parse(document.querySelector('#stage').dataset.renderQuality);return q.preset===preset&&q.ratio===ratio;},{preset,ratio});
    assert.deepEqual(await page.locator('#stage').evaluate(e=>({elapsed:e.dataset.simElapsed,hp:e.dataset.simHp,initial:e.dataset.initialRun})),before);
    assert.equal(await page.locator('canvas').count(),1);
   }
   await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.locator('#pause').click();await page.waitForFunction(elapsed=>Number(document.querySelector('#stage').dataset.simElapsed)>Number(elapsed),before.elapsed);
  }finally{await c.close();}
  pass('G13 quality presets change DPR without advancing paused gameplay or recreating canvas');
 }
 if(heroReviewGate){
  const captures=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const pair=[];
   for(const hero of [false,true]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera='+Number(hero));
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture'));
     assert.deepEqual(frozen.state,report.final);assert.equal(frozen.camera.mode,hero?'hero':'adaptive');assert.equal(report.config.camera,frozen.camera.mode);
     if(pair.length){assert.deepEqual(frozen.state,pair[0].frozen.state);assert.deepEqual({...report.config,camera:'adaptive'},pair[0].report.config);}
     const name='g13-hero-'+viewport.width+'-'+hero;await page.screenshot({path:output+'/'+name+'.png'});pair.push({hero,frozen,report});
    }finally{await c.close();}
   }captures.push({viewport,pair});
  }
  await writeFile(output+'/g13-hero-camera.json',JSON.stringify({commit:process.env.GITHUB_SHA,browser:browser.version(),backend:'ANGLE SwiftShader (software)',captures},null,2));
  pass('G13 hero framing paired at exact rendered simulation endpoint; desktop and portrait gameplay parity');
 }
 if(['refs/heads/dev/g08-g13d6-hero-face-review','refs/heads/dev/g08-g13d7-hero-torso-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const captures=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const pair=[];
   for(const premium of [false,true]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera=1&heroFace='+Number(premium));
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
     const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture'));
     const mode=premium?'premium':'baseline';
     assert.equal(report.config.heroFace,mode);assert.equal(frozen.camera.mode,'hero');
     assert.deepEqual(frozen.heroFace,{mode,geometries:4,vertices:4*(premium?825:221),triangles:4*(premium?1472:352)});
     assert.deepEqual(frozen.state,report.final);assert.equal(report.validFrames,45);assert.equal(report.invalidFrames,0);
     if(pair.length){const control=pair[0];assert.deepEqual(frozen.state,control.frozen.state);assert.deepEqual(frozen.camera,control.frozen.camera);assert.deepEqual({...report.config,heroFace:'baseline'},control.report.config);assert.equal(frozen.drawCalls,control.frozen.drawCalls);assert.equal(frozen.textures,control.frozen.textures);assert.ok(frozen.triangles>control.frozen.triangles);assert.ok(frozen.triangles-control.frozen.triangles<=7840);}
     await page.screenshot({path:output+'/g13-hero-face-'+viewport.width+'-'+mode+'.png'});
     assert.deepEqual(JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture')),frozen);pair.push({mode,report,frozen});
    }finally{await c.close();}
   }
   captures.push({viewport,pair});
  }
  await writeFile(output+'/g13-hero-face.json',JSON.stringify({commit:process.env.GITHUB_SHA,browser:browser.version(),backend:'ANGLE SwiftShader (software)',captures},null,2));
  pass('G13 premium player face: matched desktop/portrait gameplay, camera and draw calls, bounded extra triangles');
 }
 if(['refs/heads/dev/g08-g13d7-hero-torso-review','refs/heads/dev/g08-g13d8-unified-hero-review','refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const captures=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const pair=[];
   for(const premium of [false,true]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera=1&heroFace=1&heroTorso='+Number(premium));
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
     const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture')),mode=premium?'premium':'baseline';
     assert.equal(report.config.heroTorso,mode);assert.equal(frozen.camera.mode,'hero');
     assert.deepEqual(frozen.heroTorso,{mode,vertices:premium?1617:221,triangles:premium?2976:352});
     assert.deepEqual(frozen.state,report.final);assert.equal(report.validFrames,45);assert.equal(report.invalidFrames,0);
     if(pair.length){const control=pair[0];assert.deepEqual(frozen.state,control.frozen.state);assert.deepEqual(frozen.camera,control.frozen.camera);assert.deepEqual({...report.config,heroTorso:'baseline'},control.report.config);assert.equal(frozen.drawCalls,control.frozen.drawCalls);assert.equal(frozen.textures,control.frozen.textures);assert.equal(frozen.triangles-control.frozen.triangles,2624);}
     await page.screenshot({path:output+'/g13-hero-torso-'+viewport.width+'-'+mode+'.png'});assert.deepEqual(JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture')),frozen);
     pair.push({mode,report,frozen});
    }finally{await c.close();}
   }
   captures.push({viewport,pair});
  }
  await writeFile(output+'/g13-hero-torso.json',JSON.stringify({commit:process.env.GITHUB_SHA,browser:browser.version(),backend:'ANGLE SwiftShader (software)',captures},null,2));
  pass('G13 premium torso: matched gameplay, camera, draw calls, textures and exactly one dense core mesh');
 }
 if(['refs/heads/dev/g08-g13d9-organ-growth-review','refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const rows=[];
  for(const [id,preset] of [['chitinBlades','chitin-blades'],['bioelectricHorn','bioelectric-horn']])for(const rank of [1,3,5]){
   const c=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
   try{
    await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&heroCamera=1&heroFace=1&heroTorso=1&heroOrgans=1&localGrowth=1&'+id+'=1&preset='+preset+'&heroRank='+rank);await gameReady(page);
    await page.waitForFunction(({id,rank})=>{const d=document.querySelector('#stage').dataset;return JSON.parse(d.expansionRanks??'{}')[id]===rank&&(id==='chitinBlades'?JSON.parse(d.heroChitin??'{}').tier===rank:JSON.parse(d.heroHorn??'null')?.rank===rank);},{id,rank});
    await page.locator('#pause').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
    const a=await page.locator('#stage').evaluate((el,id)=>({organ:JSON.parse(id==='chitinBlades'?el.dataset.heroChitin:el.dataset.heroHorn),growth:JSON.parse(el.dataset.localGrowth),blades:JSON.parse(el.dataset.coreChitinBlades),presentation:JSON.parse(el.dataset.chitinPresentation)}),id);
    assert.equal(a.organ.rank,rank);assert.equal(a.growth.cursor,0);assert.equal(a.growth.peak[id]??0,0);
    if(id==='chitinBlades'){assert.equal(a.organ.triangles,1520);assert.equal(a.organ.step,0);assert.deepEqual(a.blades,a.presentation.blades);assert.equal(a.blades.length,2+Math.floor((rank-1)/2));}
    else assert.ok(a.organ.coreScale.every(v=>Number.isFinite(v)&&v>0));
    await page.screenshot({path:output+'/g13-organ-'+id+'-'+rank+'.png'});rows.push({id,rank,...a});
   }finally{await c.close();}
  }
  await writeFile(output+'/g13-organ-ranks.json',JSON.stringify(rows,null,2));pass('G13 rank 1/3/5 practice captures preserve actual Chitin orbit and Horn clearance');
 }
 if(['refs/heads/dev/g08-g13d10-hero-animation-review','refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&heroCamera=1&heroFace=1&heroTorso=1&heroOrgans=1&localGrowth=1&heroWeightTransfer=1&heroLocomotion=1&anatomicalTransition=1&chitinBlades=1&chitinTest=1&preset=chitin-blades');await gameReady(page);
   assert.deepEqual(JSON.parse(await page.locator('#stage').getAttribute('data-hero-animation-config')),{heroWeightTransfer:true,heroLocomotion:true,anatomicalTransition:true});
   await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.heroAnimation??'{}').peak>0);
   const first=JSON.parse(await page.locator('#stage').getAttribute('data-hero-animation'));assert.ok(first.peak<=1);assert.ok(first.latest.locomotion);
   await page.screenshot({path:output+'/g13-hero-grounded-combat.png'});
   await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.down('d');
   try{await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.heroAnimation??'{}').movePeak>.2);}finally{await page.keyboard.up('d');}
   const movement=JSON.parse(await page.locator('#stage').getAttribute('data-hero-animation'));assert.ok(movement.movePeak<=1);assert.ok(movement.latest.locomotion.y>=-4&&movement.latest.locomotion.y<=6);
   await page.screenshot({path:output+'/g13-hero-locomotion.png'});
   await page.locator('#pause').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   const held=await page.locator('#stage').evaluate(e=>({time:e.dataset.simElapsed,locomotion:JSON.parse(e.dataset.heroAnimation).latest.locomotion,frame:Number(e.dataset.profileFrame)}));
   await page.waitForFunction(f=>Number(document.querySelector('#stage').dataset.profileFrame)>f+2,held.frame);
   assert.equal(await page.locator('#stage').getAttribute('data-sim-elapsed'),held.time);
   assert.deepEqual(JSON.parse(await page.locator('#stage').getAttribute('data-hero-animation')).latest.locomotion,held.locomotion);
   await openSettings(page);await page.locator('#reduced').check();await page.waitForFunction(()=>{const p=JSON.parse(document.querySelector('#stage').dataset.heroAnimation??'{}').latest;return p?.weight?.load===0&&p?.locomotion?.y===0;});
   await writeFile(output+'/g13-hero-animation.json',JSON.stringify({first,movement,held,reduced:JSON.parse(await page.locator('#stage').getAttribute('data-hero-animation'))},null,2));
  }finally{await c.close();}
  pass('G13 accepted Chitin contact load, manual locomotion, pause and reduced motion');
 }
 if(['refs/heads/dev/g08-g13d11-hero-material-review','refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const captures=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const pair=[];
   for(const premium of [false,true]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera=1&heroFace=1&heroTorso=1&skinTexture=256&heroMaterials='+Number(premium));
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
     const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture'));
     assert.equal(report.config.heroMaterials,premium);assert.equal(frozen.heroMaterials.enabled,premium);assert.deepEqual(frozen.state,report.final);
     if(premium)assert.equal(frozen.heroMaterials.roughness,.50);
     if(pair.length){const a=pair[0];assert.deepEqual(frozen.state,a.frozen.state);assert.deepEqual(frozen.camera,a.frozen.camera);assert.deepEqual({...report.config,heroMaterials:false},a.report.config);for(const k of ['drawCalls','triangles','textures'])assert.equal(frozen[k],a.frozen[k]);}
     await page.screenshot({path:output+'/g13-hero-material-'+viewport.width+'-'+Number(premium)+'.png'});pair.push({premium,report,frozen});
    }finally{await c.close();}
   }
   captures.push({viewport,pair});
  }
  await writeFile(output+'/g13-hero-material.json',JSON.stringify({commit:process.env.GITHUB_SHA,backend:'ANGLE SwiftShader (software)',captures},null,2));pass('G13 premium PBR player materials preserve matched geometry, texture count and gameplay');
 }
 if(['refs/heads/dev/g08-g13d12-minimal-enemy-review','refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const captures=[];
  for(const [viewport,crowd] of [[{width:1280,height:800},24],[{width:390,height:844},12]]){
   const pair=[];
   for(const minimal of [false,true]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd='+crowd+'&freezeCapture=1&heroCamera=1&heroFace=1&heroTorso=1&skinTexture=256&heroMaterials=1&enemyMinimal='+Number(minimal));
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
     const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture'));assert.equal(report.config.enemyMinimal,minimal);assert.equal(frozen.enemyMinimal,minimal);assert.deepEqual(frozen.state,report.final);
     if(pair.length){const a=pair[0];assert.deepEqual(frozen.state,a.frozen.state);assert.deepEqual(frozen.camera,a.frozen.camera);assert.deepEqual({...report.config,enemyMinimal:false},a.report.config);assert.deepEqual(frozen.heroFace,a.frozen.heroFace);assert.deepEqual(frozen.heroTorso,a.frozen.heroTorso);for(const k of ['drawCalls','triangles','textures'])assert.equal(frozen[k],a.frozen[k]);}
     await page.screenshot({path:output+'/g13-enemy-minimal-'+viewport.width+'-'+Number(minimal)+'.png'});pair.push({minimal,report,frozen});
    }finally{await c.close();}
   }
   captures.push({viewport,crowd,pair});
  }
  await writeFile(output+'/g13-enemy-minimal.json',JSON.stringify({commit:process.env.GITHUB_SHA,backend:'ANGLE SwiftShader (software)',captures},null,2));pass('G13 minimalist enemy surface preserves hero geometry, gameplay and render topology');
 }
 if(['refs/heads/dev/g08-g13d13-hero-framing-review','refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const captures=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const pair=[];
   for(const framing of [false,true]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera=1&heroFace=1&heroTorso=1&skinTexture=256&heroMaterials=1&enemyMinimal=1&heroFraming='+Number(framing));
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
     const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture'));assert.equal(report.config.heroFraming,framing);assert.deepEqual(frozen.state,report.final);
     assert.ok(frozen.heroFootprint.vertices>0&&frozen.heroFootprint.heightFraction>0);assert.equal(frozen.heroFootprint.clipped,false);
     if(pair.length){const a=pair[0];assert.deepEqual(frozen.state,a.frozen.state);assert.deepEqual({...report.config,heroFraming:false},a.report.config);assert.deepEqual(frozen.heroFace,a.frozen.heroFace);assert.deepEqual(frozen.heroTorso,a.frozen.heroTorso);assert.ok(frozen.camera.distance<a.frozen.camera.distance);assert.ok(frozen.heroFootprint.heightFraction>a.frozen.heroFootprint.heightFraction);assert.equal(frozen.textures,a.frozen.textures);}
     await page.screenshot({path:output+'/g13-hero-framing-'+viewport.width+'-'+Number(framing)+'.png'});pair.push({framing,report,frozen});
    }finally{await c.close();}
   }
   captures.push({viewport,pair});
  }
  await writeFile(output+'/g13-hero-framing.json',JSON.stringify({commit:process.env.GITHUB_SHA,backend:'ANGLE SwiftShader (software)',captures},null,2));pass('G13 larger projected hero bounds on matched desktop and portrait state');
 }

 if(['refs/heads/dev/g08-g13d14-arena-contrast-review','refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const captures=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const pair=[];
   for(const contrast of [false,true]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera=1&heroFace=1&heroTorso=1&skinTexture=256&heroMaterials=1&enemyMinimal=1&heroFraming=1&arenaContrast='+Number(contrast));
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
     const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture')),palette=frozen.arenaContrast;
     assert.equal(report.config.arenaContrast,contrast);assert.equal(palette.enabled,contrast);assert.deepEqual(frozen.state,report.final);
     if(pair.length){const a=pair[0];assert.deepEqual(frozen.state,a.frozen.state);assert.deepEqual(frozen.camera,a.frozen.camera);assert.deepEqual({...report.config,arenaContrast:false},a.report.config);assert.deepEqual(frozen.heroFootprint,a.frozen.heroFootprint);assert.deepEqual(frozen.heroMaterials,a.frozen.heroMaterials);assert.deepEqual(palette.before,a.frozen.arenaContrast.before);assert.notDeepEqual(palette.after,palette.before);assert.equal(palette.after[2],palette.after[3]);assert.equal(palette.fogDensity,a.frozen.arenaContrast.fogDensity);for(const k of ['drawCalls','triangles','textures'])assert.equal(frozen[k],a.frozen[k]);}
     else assert.deepEqual(palette.after,palette.before);
     await page.screenshot({path:output+'/g13-arena-contrast-'+viewport.width+'-'+Number(contrast)+'.png'});pair.push({contrast,report,frozen});
    }finally{await c.close();}
   }
   captures.push({viewport,pair});
  }
  await writeFile(output+'/g13-arena-contrast.json',JSON.stringify({commit:process.env.GITHUB_SHA,backend:'ANGLE SwiftShader (software)',captures},null,2));pass('G13 arena contrast changes environment colors only on matched desktop and portrait state');
 }

 if(['refs/heads/dev/g08-g13d15-hero-form-review','refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const captures=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const variants=[];
   for(const form of ['classic','athletic','armored','asymmetric']){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera=1&heroFace=1&heroTorso=1&skinTexture=256&heroMaterials=1&enemyMinimal=1&heroFraming=1&arenaContrast=1&heroForm='+form);
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
     const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture'));assert.equal(report.config.heroForm,form);assert.equal(frozen.heroForm.form,form);assert.equal(frozen.heroForm.vertices,1617);assert.ok(frozen.heroForm.signature.every(Number.isFinite));assert.deepEqual(frozen.state,report.final);
     assert.equal(frozen.heroFootprint.clipped,false);
     if(variants.length){const a=variants[0];assert.deepEqual(frozen.state,a.frozen.state);assert.deepEqual(frozen.camera,a.frozen.camera);assert.deepEqual({...report.config,heroForm:'classic'},a.report.config);assert.deepEqual(frozen.heroTorso,a.frozen.heroTorso);assert.deepEqual(frozen.heroFace,a.frozen.heroFace);assert.deepEqual(frozen.arenaContrast,a.frozen.arenaContrast);assert.equal(frozen.textures,a.frozen.textures);for(const previous of variants)assert.notDeepEqual(frozen.heroForm.signature,previous.frozen.heroForm.signature);}
     await page.screenshot({path:output+'/g13-hero-form-'+viewport.width+'-'+form+'.png'});variants.push({form,report,frozen});
    }finally{await c.close();}
   }
   captures.push({viewport,variants});
  }
  await writeFile(output+'/g13-hero-forms.json',JSON.stringify({commit:process.env.GITHUB_SHA,artSource:'91b678139a2045098c45a3733d05ee5b4ee81f9744a2812b338094bcbd1423bf',backend:'ANGLE SwiftShader (software)',captures},null,2));pass('G13 four actual hero forms share gameplay and camera with distinct torso geometry');
 }

 if(['refs/heads/dev/g08-g13d16-threat-framing-review','refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const rows=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   for(const fixture of ['shooter','incoming','outgoing']){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&profile=1&preset=base&heroCamera=1&heroFraming=1&heroDanger=1&heroFace=1&heroTorso=1&skinTexture=256&heroMaterials=1&enemyMinimal=1&arenaContrast=1&dangerFixture='+fixture);await gameReady(page);
     assert.equal(await page.locator('#stage').getAttribute('data-hero-danger'),'true');
     const initial=JSON.parse(await page.locator('#stage').getAttribute('data-initial-run'));assert.equal(initial.enemies,fixture==='shooter'?1:0);assert.equal(initial.hostileShots,fixture==='shooter'?0:1);
     const handle=await page.waitForFunction(f=>{const e=JSON.parse(document.querySelector('#stage').dataset.heroDangerEvidence??'null');return e&&e.elapsed>0&&(f==='outgoing'?e.shots===1&&!e.danger.active:e.danger.kinds.includes(f==='shooter'?'shooter':'projectile'))?e:false;},fixture,{timeout:30000});
     const active=await handle.jsonValue();await handle.dispose();
     if(fixture==='outgoing')assert.ok(active.camera.distance<.8);
     else {assert.equal(active.danger.active,true);assert.ok(active.camera.distance>=1&&active.camera.distance<=1.12);assert.ok(active.nearby<=1);}
     await page.screenshot({path:output+'/g13-danger-'+viewport.width+'-'+fixture+'.png'});
     if(fixture==='incoming'){const safe=await page.waitForFunction(()=>{const e=JSON.parse(document.querySelector('#stage').dataset.heroDangerEvidence??'null');return e&&e.elapsed>0&&e.shots===0&&!e.danger.active&&e.camera.distance<.8?e:false;},{},{timeout:30000});rows.push({viewport,fixture,active,safe:await safe.jsonValue()});await safe.dispose();}
     else rows.push({viewport,fixture,active});
    }finally{await c.close();}
   }
  }
  await writeFile(output+'/g13-danger-framing.json',JSON.stringify({commit:process.env.GITHUB_SHA,backend:'ANGLE SwiftShader (software)',rows},null,2));pass('G13 isolated actual shooter and incoming projectile widen hero framing; outgoing shot does not');
 }

 if(['refs/heads/dev/g08-g13d17-combat-contrast-review','refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const captures=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const pair=[];
   for(const contrast of [false,true]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera=1&heroFace=1&heroTorso=1&skinTexture=256&heroMaterials=1&enemyMinimal=1&heroFraming=1&arenaContrast=1&combatContrast='+Number(contrast));
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
     const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture')),v=frozen.combatContrast;
     assert.equal(report.config.combatContrast,contrast);assert.equal(v.enabled,contrast);assert.deepEqual(frozen.state,report.final);
     assert.equal(v.warning.color,contrast?0xff764d:0xf2aa77);assert.equal(v.sweep.color,contrast?0x81edda:0xeeb47b);
     if(pair.length){const a=pair[0],b=a.frozen.combatContrast;assert.deepEqual(frozen.state,a.frozen.state);assert.deepEqual(frozen.camera,a.frozen.camera);assert.deepEqual({...report.config,combatContrast:false},a.report.config);assert.deepEqual(frozen.heroFootprint,a.frozen.heroFootprint);assert.deepEqual(frozen.heroMaterials,a.frozen.heroMaterials);assert.ok(v.warning.opacity>b.warning.opacity&&v.spawn.opacity<b.spawn.opacity&&v.control.opacity>b.control.opacity&&v.sweep.opacity<b.sweep.opacity);for(const k of ['warning','spawn','control','sweep','hostile'])for(const prop of ['transparent','depthWrite'])assert.equal(v[k][prop],b[k][prop]);for(const k of ['drawCalls','triangles','textures'])assert.equal(frozen[k],a.frozen[k]);}
     await page.screenshot({path:output+'/g13-combat-contrast-'+viewport.width+'-'+Number(contrast)+'.png'});pair.push({contrast,report,frozen});
    }finally{await c.close();}
   }
   captures.push({viewport,pair});
  }
  await writeFile(output+'/g13-combat-contrast.json',JSON.stringify({commit:process.env.GITHUB_SHA,backend:'ANGLE SwiftShader (software)',captures},null,2));pass('G13 combat palette separates friendly sweep and enemy warnings with matched simulation and resource counts');
 }

 if(['refs/heads/dev/g08-g13d18-premium-ranks-review','refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const rows=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   for(const [id,preset] of [['chitinBlades','chitin-blades'],['bioelectricHorn','bioelectric-horn']])for(const rank of [1,3,5]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&heroCamera=1&heroFraming=1&heroFace=1&heroTorso=1&heroForm=athletic&heroOrgans=1&localGrowth=1&heroMaterials=1&skinTexture=256&visualLighting=1&visualContact=1&arenaContrast=1&combatContrast=1&enemyMinimal=1&heroRankReview=1&'+id+'=1&preset='+preset+'&heroRank='+rank);await gameReady(page);
     await page.waitForFunction(({id,rank})=>{const d=document.querySelector('#stage').dataset;return JSON.parse(d.expansionRanks??'{}')[id]===rank&&(id==='chitinBlades'?JSON.parse(d.heroChitin??'{}').tier===rank:JSON.parse(d.heroHorn??'null')?.rank===rank);},{id,rank});
     await page.locator('#pause').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
     const read=async mode=>{const handle=await page.waitForFunction(mode=>{const d=document.querySelector('#stage').dataset,e=JSON.parse(d.heroRankReviewEvidence??'null');return e?.camera?.mode===mode&&d.simPaused==='true'?{...e,organ:JSON.parse(d.heroChitin),horn:JSON.parse(d.heroHorn??'null'),growth:JSON.parse(d.localGrowth),core:JSON.parse(d.coreChitinBlades),presentation:JSON.parse(d.chitinPresentation),lighting:JSON.parse(d.visualPilot)}:false;},mode,{timeout:30000});try{return await handle.jsonValue();}finally{await handle.dispose();}};
     const hero=await read('hero');assert.equal(hero.form,'athletic');assert.equal(hero.skin.size,256);assert.equal(hero.skin.textureCount,3);assert.equal(hero.skin.mapped,true);assert.equal(hero.lighting.lighting,true);assert.equal(hero.lighting.contact,true);assert.equal(hero.growth.cursor,0);assert.equal(hero.hero.clipped,false);
     if(id==='chitinBlades'){assert.equal(hero.organ.rank,rank);assert.equal(hero.organ.tier,rank);assert.equal(hero.blades.length,2+Math.floor((rank-1)/2));assert.deepEqual(hero.core,hero.presentation.blades);assert.deepEqual(hero.blades.map(b=>b.id),hero.core.map(b=>b.id));assert.ok(hero.blades.every(b=>b.mapped&&b.triangles===1520));}
     else {assert.equal(hero.horn.rank,rank);assert.ok(hero.horn.factor>0&&hero.horn.factor<=1);assert.ok(hero.horn.coreScale.every(v=>Number.isFinite(v)&&v>0));assert.equal(hero.blades.length,0);assert.ok(hero.regions.enabled&&hero.regions.regions.some(r=>r.mapped&&r.uv));}
     await page.screenshot({path:output+'/g13-premium-rank-'+viewport.width+'-'+id+'-'+rank+'-hero.png'});
     await openSettings(page);await page.locator('#camera-mode').selectOption('tactical');const tactical=await read('tactical');
     assert.equal(tactical.elapsed,hero.elapsed);assert.deepEqual(tactical.core,hero.core);assert.deepEqual(tactical.horn,hero.horn);assert.equal(tactical.skin.textureCount,hero.skin.textureCount);assert.ok(tactical.camera.distance>hero.camera.distance);assert.equal(tactical.hero.clipped,false);
     // Report actual blade mesh bounds including clipping; never pretend a mesh-center
     // test proves complete orbit visibility or screen-space occlusion.
     await page.screenshot({path:output+'/g13-premium-rank-'+viewport.width+'-'+id+'-'+rank+'-tactical.png'});rows.push({viewport,id,rank,hero,tactical});
    }finally{await c.close();}
   }
  }
  await writeFile(output+'/g13-premium-ranks.json',JSON.stringify({commit:process.env.GITHUB_SHA,backend:'ANGLE SwiftShader (software)',rows},null,2));pass('G13 athletic premium rank 1/3/5 actual organ materials and same-paused-state camera captures');
 }

 if(['refs/heads/dev/g08-g13d19-pilot-links-review','refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const rows=[];
  for(const [id,preset,fixture] of [['chitinBlades','chitin-blades','chitinTest'],['bioelectricHorn','bioelectric-horn','hornTest']]){
   const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
   try{
    await page.addInitScript(()=>{const o=new MutationObserver(()=>{const d=document.querySelector('#stage')?.dataset,e=JSON.parse(d?.pilotLinkEvidence??'null');if(e&&(e.links?.contacts.some(c=>c.target.status==='matched')||e.links?.casts.some(c=>c.attackStatus==='matched'&&c.targets.some(t=>t.status==='matched'))))window.__pilotEvidence??=e;});o.observe(document,{attributes:true,subtree:true,attributeFilter:['data-pilot-link-evidence']});});
    await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&pilotImpactLinks=1&heroCamera=1&heroTorso=1&heroForm=athletic&'+id+'=1&'+fixture+'=1&preset='+preset);await gameReady(page);
    assert.equal(await page.locator('#stage').getAttribute('data-pilot-impact-links'),'true');
    const handle=await page.waitForFunction(()=>window.__pilotEvidence??false,{},{timeout:30000}),e=await handle.jsonValue();await handle.dispose();
    if(id==='chitinBlades'){const linked=e.links.contacts.find(c=>c.target.status==='matched');assert.ok(linked.target.hpDamage>0);assert.ok(e.chitin.contacts.some(c=>c.id===linked.id&&c.targetId===linked.target.targetId&&c.hpDamage===linked.target.hpDamage&&c.born===linked.born));}
    else {const linked=e.links.casts.find(c=>c.attackStatus==='matched'&&c.targets.some(t=>t.status==='matched'));assert.ok(e.horn.some(c=>c.id===linked.id&&c.length===linked.length&&c.halfWidth===linked.halfWidth&&c.angle===linked.angle&&linked.targets.every(t=>c.targets.some(r=>r.id===t.targetId&&r.hpDamage===t.hpDamage))));}
    await page.locator('#pause').click();await page.waitForFunction(()=>{const e=JSON.parse(document.querySelector('#stage').dataset.pilotLinkEvidence??'null');return e?.paused&&e.links?.contacts.length===0&&e.links?.casts.length===0;});
    const before=JSON.parse(await page.locator('#stage').getAttribute('data-initial-run'));assert.equal(before.preset,preset);
    const abandonDialogs=[];
    // An unhandled Playwright confirm is dismissed, retaining the old paused run.
    const acceptAbandon=async d=>{abandonDialogs.push({type:d.type(),message:d.message()});if(d.type()==='confirm'&&d.message().startsWith('Abandon this run and forfeit '))await d.accept();else await d.dismiss();};
    page.on('dialog',acceptAbandon);
    try{await page.locator('#preset').selectOption('base');}finally{page.off('dialog',acceptAbandon);}
    assert.equal(abandonDialogs.length,1);assert.equal(abandonDialogs[0].type,'confirm');assert.match(abandonDialogs[0].message,/^Abandon this run and forfeit /);
    await gameReady(page);
    const restarted=await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,i=JSON.parse(d.initialRun??'null'),e=JSON.parse(d.pilotLinkEvidence??'null'),r=JSON.parse(d.expansionRanks??'{}');return i?.preset==='base'&&i.elapsed===0&&i.level===1&&r.chitinBlades===0&&r.bioelectricHorn===0&&e?.paused===false&&e.links?.contacts.length===0&&e.links?.casts.length===0&&e.chitin.contacts.length===0&&e.chitin.blades.length===0&&e.horn.length===0?{initial:i,ranks:r,evidence:e}:false;},{},{timeout:30000});
    const restartEvidence=await restarted.jsonValue();await restarted.dispose();assert.equal(await page.locator('#preset').inputValue(),'base');
    rows.push({id,evidence:e,restart:restartEvidence,abandonDialogs});
   }finally{await c.close();}
  }
  await writeFile(output+'/g13-pilot-links.json',JSON.stringify({commit:process.env.GITHUB_SHA,rows},null,2));pass('G13 actual once-drained Chitin/Horn impact links agree with existing hosts, pause and restart');
 }

 if(['refs/heads/dev/g08-g13d20-warning-perimeter-review','refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const captures=[];
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const pair=[];
   for(const perimeter of [false,true]){
    const c=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
    try{
     await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera=1&heroFace=1&heroTorso=1&skinTexture=256&heroMaterials=1&enemyMinimal=1&heroFraming=1&arenaContrast=1&combatContrast=1&warningPerimeter='+Number(perimeter));
     await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
     const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
     await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
     const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture'));
     assert.equal(report.config.warningPerimeter,perimeter);assert.equal(frozen.warningPerimeter.enabled,perimeter);assert.equal(frozen.warningPerimeter.textureCount,Number(perimeter));assert.deepEqual(frozen.state,report.final);
     const masks=frozen.warningReview.flatMap(w=>w.parts).filter(p=>p.masked).length;assert.equal(masks>0,perimeter,'review must contain an actual attack circle');
     if(pair.length){const a=pair[0];assert.deepEqual(frozen.state,a.frozen.state);assert.deepEqual(frozen.camera,a.frozen.camera);assert.deepEqual({...report.config,warningPerimeter:false},a.report.config);assert.deepEqual(frozen.heroFootprint,a.frozen.heroFootprint);assert.deepEqual(frozen.warningReview.map(w=>({...w,parts:w.parts.map(p=>({...p,masked:false}))})),a.frozen.warningReview);assert.equal(frozen.drawCalls,a.frozen.drawCalls);assert.equal(frozen.triangles,a.frozen.triangles);assert.equal(frozen.textures,a.frozen.textures+1);}
     await page.screenshot({path:output+'/g13-warning-perimeter-'+viewport.width+'-'+Number(perimeter)+'.png'});pair.push({perimeter,report,frozen});
    }finally{await c.close();}
   }
   captures.push({viewport,pair});
  }
  await writeFile(output+'/g13-warning-perimeter.json',JSON.stringify({commit:process.env.GITHUB_SHA,backend:'ANGLE SwiftShader (software)',captures},null,2));pass('G13 warning perimeter preserves actual attack footprint and resource budget');
 }

 if(['refs/heads/dev/g08-g13d21-art-gallery-review','refs/heads/dev/g08-g13d22-core-compat-review','refs/heads/dev/g08-g13d23-restart-acceptance-review','refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:900},deviceScaleFactor:1,acceptDownloads:true,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
  try{
   await page.goto(host+'/experiments/three-lab/creature/preview.html');
   await page.locator('#fixture option').first().waitFor({state:'attached'});
   const ids=await page.locator('#fixture option').evaluateAll(opts=>opts.map(o=>o.value));
   const expected=['classic','athletic','armored','asymmetric'].flatMap(form=>['base',1,3,5].map(rank=>'g13-hero-'+form+'-'+rank)).concat(['base',1,3,5].map(rank=>'g13-hero-athletic-face-'+rank));
   assert.equal(new Set(ids).size,ids.length);for(const id of expected)assert.ok(ids.includes(id),id);
   const rows=[];
   for(const id of ['g13-hero-athletic-base','g13-hero-athletic-face-base','g13-hero-athletic-5','g13-hero-athletic-face-5']){
    await page.locator('#fixture').selectOption(id);await page.waitForFunction(()=>document.querySelector('#metrics')?.textContent.trim().length>0&&document.querySelector('#fixture-mode')?.textContent.includes('G13 hero shape study'));
    assert.equal(await page.locator('#error').innerText(),'');assert.equal(await page.locator('canvas').count(),1);
    const dl=page.waitForEvent('download');await page.locator('#capture').click();const file=await dl;await file.saveAs(output+'/'+id+'.png');assert.equal(await file.failure(),null);
    rows.push({id,filename:id+'.png'});
   }
   await writeFile(output+'/g13-integrated-art-gallery.json',JSON.stringify({commit:process.env.GITHUB_SHA,artSource:'e69c63267977a4265a9a4026ebb9c23dba753b16c0d4e4ccfbf79adec24b3350',kinematicsSource:'c0e400291e09c6b5386a0d5a47c2489935b9abe787e8eb9cae896f51d6b04c54',fixtures:expected,captures:rows,scope:'art-only preview; no live face activation'},null,2));pass('G13 approved hero form and face study fixtures available in integrated build');
  }finally{await c.close();}
 }
 if(['refs/heads/dev/g08-g14d1-humanoid-camera-review','refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:900},deviceScaleFactor:1,acceptDownloads:true,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
  try{
   await page.goto(host+'/experiments/three-lab/creature/preview.html');await page.locator('#fixture option').first().waitFor({state:'attached'});
   const rows=[];
   for(const rank of ['base',1,3,5]){const id='g14-hero-humanoid-'+rank;await page.locator('#fixture').selectOption(id);await page.waitForFunction(()=>document.querySelector('#metrics')?.textContent.trim().length>0);
    assert.equal(await page.locator('#error').innerText(),'');assert.equal(await page.locator('canvas').count(),1);const pending=page.waitForEvent('download');await page.locator('#capture').click();const dl=await pending;await dl.saveAs(output+'/'+id+'.png');assert.equal(await dl.failure(),null);rows.push({id,filename:id+'.png'});}
   await writeFile(output+'/g14-integrated-humanoid.json',JSON.stringify({commit:process.env.GITHUB_SHA,artSource:'d3175a9d788003d5a43c4364118dc37043a67ebe159a60bd0901946340eb9a29',animationSource:'f61e7a563daffe8ac6a6e54828bb0ffda4b86a3bcb7b2c13eba75191ac1d7b72',rows,scope:'art preview only; no live activation'},null,2));pass('G14 approved upright art fixtures load and capture in integrated build');
  }finally{await c.close();}
 }
 if(['refs/heads/dev/g08-g14d2-live-joint-review','refs/heads/dev/g08-g14d3-joint-contract-review','refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidJointReview=1&chitinBlades=1&chitinTest=1&preset=chitin-blades');await gameReady(page);
   assert.equal(await page.locator('#stage').getAttribute('data-humanoid-joint-review'),'true');
   const read=async()=>JSON.parse(await page.locator('#stage').getAttribute('data-humanoid-joint-evidence'));
   await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').frames>3);const idle=await read();assert.equal(idle.latest.legs.length,2);assert.equal(idle.latest.arms.length,2);assert.equal(idle.latest.profile.footHeight,2.4);
   await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.down('d');try{await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').movingFrames>5);}finally{await page.keyboard.up('d');}
   await page.locator('#pause').click();await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').latest?.paused===true);const held=await read();await page.waitForFunction(n=>JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').frames>n+2,held.frames);const after=await read();assert.equal(after.latest.time,held.latest.time);assert.deepEqual(after.latest.feet,held.latest.feet);
   if(['refs/heads/dev/g08-g14d4-joint-compat-review','refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
    for(const sample of [idle,held,after]){
     const contract=sample.latest.contract;assert.ok(contract,'Live coordinate contract missing');assert.equal(contract.coordinatesAgree,true);
     assert.equal(contract.armLengthsAgree,false);assert.equal(contract.neutralArmGeometryAgrees,true);
     assert.ok(contract.neutralArmError<1e-8);assert.deepEqual(contract.ankleTargets,[[8,2.4,2.5],[-8,2.4,2.5]]);
    }
    pass('G14 live upright coordinate and exact neutral arm geometry agreement');
   }
   await writeFile(output+'/g14-live-joint-review.json',JSON.stringify({commit:process.env.GITHUB_SHA,idle,held,after,scope:'shadow kinematics only; legacy visible rig unchanged'},null,2));pass('G14 upright joint review observes real idle/movement and paused planted contacts');
  }finally{await c.close();}
 }
 if(['refs/heads/dev/g08-g14d5-combat-wrist-review','refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidJointReview=1&humanoidCombatReview=1&bioelectricHorn=1&hornTest=1&preset=bioelectric-horn');await gameReady(page);
   await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').combat?.acceptedMappedFrames>0,{},{timeout:20000});
   const active=await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').latest?.combat;return v?.requested&&v.accepted.some(a=>a.weapon==='bioelectricHorn')?v:false;},{},{timeout:20000});
   const value=await active.jsonValue();assert.equal(value.attachmentBlocked,false);assert.equal(value.targetMiss,false);assert.ok(value.targets.some(Boolean));assert.ok(value.endpointErrors.every(x=>x===null||x<1e-7));
   await openSettings(page);await page.locator('#reduced').check();await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').latest;return v?.reduced&&v.combat?.targets.every(x=>x===null);});
   const reduced=JSON.parse(await page.locator('#stage').getAttribute('data-humanoid-joint-evidence'));await writeFile(output+'/g14-combat-wrist-review.json',JSON.stringify({commit:process.env.GITHUB_SHA,active:value,reduced,scope:'accepted core snapshots, diagnostic only'},null,2));
   pass('G14 actual Horn attack snapshots drive bounded upright wrist review; reduced motion clears targets');
  }finally{await c.close();}
 }
 if(['refs/heads/dev/g08-g14d6-attachment-review','refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidJointReview=1&humanoidCombatReview=1&humanoidAttachmentReview=1&fusion=1&preset=slobber');await gameReady(page);
   const sample=await page.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}');return s.latest?.attachmentReview?.status==='clear'?s:false;},{},{timeout:20000});
   const active=await sample.jsonValue(),v=active.latest.attachmentReview;assert.equal(v.source,'settled-zero-weight');assert.equal(v.progress,1);const attachmentCheck=attachmentAcceptance(v);assert.equal(attachmentCheck.valid,true,JSON.stringify(attachmentCheck));assert.deepEqual(v.attachment.tethers.gland.points[2],v.attachment.glandPosition);assert.equal(active.latest.combat.attachmentBlocked,true);
   await openSettings(page);await page.locator('#reduced').check();await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').latest;return v?.reduced&&v.attachmentReview?.reasons?.includes('muted');});
   const muted=JSON.parse(await page.locator('#stage').getAttribute('data-humanoid-joint-evidence'));await writeFile(output+'/g14-attachment-review.json',JSON.stringify({commit:process.env.GITHUB_SHA,active,muted,attachmentCheck,scope:'candidate only; original visible rig unchanged'},null,2));pass('G14 actual Slobber preset produces a clear candidate attachment and respects reduced motion');
  }finally{await c.close();}
 }
 if(['refs/heads/dev/g08-g14d7-live-torso-review','refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const rows=[];
  for(const integrated of [false,true]){
   const c=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'reduce'}),page=await c.newPage();observe(page);
   try{
    await page.goto(host+'/?practice=1&g08=1&tactics=1&preset=g08-arsenal&benchmark=1&dpr=.75&crowd=12&freezeCapture=1&heroCamera=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso='+Number(integrated));
    await page.waitForFunction(()=>['complete','cancelled'].includes(document.querySelector('#stage').dataset.benchmarkStatus),{},{timeout:180000});
    const report=JSON.parse(await page.locator('#stage').getAttribute('data-benchmark'));assert.equal(report.status,'complete',report.reason);
    await page.waitForFunction(()=>!!document.querySelector('#stage').dataset.frozenCapture);
    const frozen=JSON.parse(await page.locator('#stage').getAttribute('data-frozen-capture'));
    assert.equal(await page.locator('#stage').getAttribute('data-humanoid-live-torso'),String(integrated));
    assert.deepEqual(frozen.state,report.final);assert.equal(report.validFrames,45);assert.equal(report.invalidFrames,0);
    if(integrated){
     const baseline=rows[0];assert.deepEqual(frozen.state,baseline.frozen.state);assert.deepEqual(frozen.heroTorso,baseline.frozen.heroTorso);assert.notDeepEqual(frozen.heroForm.signature,baseline.frozen.heroForm.signature);assert.equal(frozen.drawCalls,baseline.frozen.drawCalls);assert.equal(frozen.textures,baseline.frozen.textures);assert.equal(frozen.triangles,baseline.frozen.triangles);
     assert.equal(frozen.humanoidLiveTorso.vertexColors,true);assert.equal(frozen.humanoidLiveTorso.colorCount,frozen.heroTorso.vertices);
    }
    await page.screenshot({path:output+'/g14-live-torso-'+(integrated?'integrated':'baseline')+'.png'});rows.push({integrated,report,frozen});
   }finally{await c.close();}
  }
  await writeFile(output+'/g14-live-torso.json',JSON.stringify({commit:process.env.GITHUB_SHA,rows,scope:'live torso only; legacy limbs and face unchanged'},null,2));pass('G14 integrated torso renders in matched actual gameplay with unchanged topology and simulation');
 }
 if(['refs/heads/dev/g08-g14d8-biped-review','refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1');await gameReady(page);
   assert.equal(await page.locator('#stage').getAttribute('data-humanoid-biped'),'true');
   await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidBipedEvidence??'null')?.visibleBoots===2);
   const read=async()=>JSON.parse(await page.locator('#stage').getAttribute('data-humanoid-biped-evidence'));
   const idle=await read();assert.equal(idle.visibleLegs,2);assert.equal(idle.visibleBoots,2);assert.ok(Math.abs(idle.bodyLift-16)<1e-8);
   for(let i=0;i<2;i++){assert.equal(idle.bootCenters[i][1],idle.ankles[i][1]);assert.equal(idle.bootCenters[i][0],idle.ankles[i][0]);}
   await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.down('d');try{await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').movingFrames>5);}finally{await page.keyboard.up('d');}
   await page.locator('#pause').click();await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidBipedEvidence??'null')?.paused===true);
   const held=await read();await page.waitForTimeout(250);const after=await read();assert.deepEqual(after,held);assert.equal(held.visibleLegs,2);
   await page.screenshot({path:output+'/g14-live-biped.png'});await writeFile(output+'/g14-live-biped.json',JSON.stringify({commit:process.env.GITHUB_SHA,idle,held,after,scope:'visible biped legs and body lift; legacy arms/face'},null,2));
   pass('G14 visible biped uses solved two-leg contacts and holds paused pose');
  }finally{await c.close();}
 }
 if(['refs/heads/dev/g08-g14d9-live-arms-review','refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   const url=host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1';
   await page.goto(url+'&bioelectricHorn=1&hornTest=1&preset=bioelectric-horn');await gameReady(page);
   assert.equal(await page.locator('#stage').getAttribute('data-humanoid-live-arms'),'true');
   const handle=await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.humanoidLiveArmEvidence??'null');return v?.mode==='articulated'&&v.requested&&v.accepted.some(a=>a.weapon==='bioelectricHorn')?v:false;},{},{timeout:20000});
   const active=await handle.jsonValue();assert.deepEqual(active.hands,active.expected);assert.ok(active.handBottoms.every(v=>v>=-1e-7));
   await openSettings(page);await page.locator('#reduced').check();await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.humanoidLiveArmEvidence??'null');return v?.reduced&&!v.requested;});
   const reduced=JSON.parse(await page.locator('#stage').getAttribute('data-humanoid-live-arm-evidence'));
   await page.screenshot({path:output+'/g14-live-arms.png'});
   await page.goto(url+'&fusion=1&preset=slobber');await gameReady(page);
   await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidLiveArmEvidence??'null')?.reason==='attachment');
   const fallback=JSON.parse(await page.locator('#stage').getAttribute('data-humanoid-live-arm-evidence'));assert.equal(fallback.mode,'legacy');assert.equal(fallback.expected,null);
   await writeFile(output+'/g14-live-arms.json',JSON.stringify({commit:process.env.GITHUB_SHA,active,reduced,fallback,scope:'actual visible arm meshes, conservative hand floor proxy only'},null,2));
   pass('G14 visible articulated wrists follow actual Horn cues with legacy Slobber fallback');
  }finally{await c.close();}
 }
 if(['refs/heads/dev/g08-g14d10-live-head-review','refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   const url=host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1';
   await page.goto(url+'&humanoidLiveHead=1&bioelectricHorn=1&hornTest=1&preset=bioelectric-horn');await gameReady(page);
   const result=await page.waitForFunction(()=>{const x=JSON.parse(document.querySelector('#stage').dataset.humanoidLiveHeadEvidence??'null');return x?.visibleParts===5?x:false;});
   const head=await result.jsonValue();assert.deepEqual(head.head,[0,46,0]);assert.deepEqual(head.neck,[0,37,0]);assert.deepEqual(head.pelvis,[0,9,0]);assert.equal(head.maskVertices,head.maskColorCount);assert.ok(head.maskVertices>0);assert.ok(head.eyeCenters.every(e=>e[1]>46));assert.ok(head.shoulders.every(e=>e.every(Number.isFinite)));
   await page.locator('#pause').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');
   await page.screenshot({path:output+'/g14-live-head.png'});
   await page.goto(url);await gameReady(page);assert.equal(await page.locator('#stage').getAttribute('data-humanoid-live-head'),'false');
   await writeFile(output+'/g14-live-head.json',JSON.stringify({commit:process.env.GITHUB_SHA,head,scope:'actual live head and armor; organ proxy counts are not mesh clearance'},null,2));
   pass('G14 actual live predatory head and armor with explicit default-off gate');
  }finally{await c.close();}
 }
 if(['refs/heads/dev/g08-g14d11-talons-review','refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   const url=host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1';
   await page.goto(url);await gameReady(page);
   const q=await page.waitForFunction(()=>{const s=document.querySelector('#stage').dataset,a=JSON.parse(s.humanoidTalonsEvidence??'null'),b=JSON.parse(s.humanoidBipedEvidence??'null');return a?.hands.every(x=>x.mode==='talon')&&b?.footModes?.every(x=>x==='talon')?{hands:a,feet:b}:false;},{},{timeout:20000});
   const base=await q.jsonValue();assert.ok(base.hands.hands.every(x=>x.bottom>=-1e-6));assert.ok(base.feet.floorBottoms.every(x=>x>=-1e-6));
   await page.locator('#pause').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');await page.screenshot({path:output+'/g14-live-talons.png'});
   await page.goto(url+'&preset=melee');await gameReady(page);
   const s=await page.waitForFunction(()=>{const a=JSON.parse(document.querySelector('#stage').dataset.humanoidTalonsEvidence??'null');return a?.hands[1]?.mode==='mutation'?a:false;},{},{timeout:20000});
   const melee=await s.jsonValue();assert.equal(melee.hands[1].mode,'mutation');
   await writeFile(output+'/g14-live-talons.json',JSON.stringify({commit:process.env.GITHUB_SHA,base,melee,scope:'actual extremity mesh replacement; conservative floor bounds'},null,2));pass('G14 actual talon hands and feet preserve mutation fist precedence and floor envelope');
  }finally{await c.close();}
 }
 if(['refs/heads/dev/g08-g14d12-palette-review','refs/heads/dev/g08-g14d13-joint-deformation-review'].includes(reviewRef)){
  const rows=[],expected={bioelectric:[0x24485a,0x76e8d0,0x17212f],infernal:[0x492b37,0xf77a38,0x25212c],venom:[0x25382f,0xbae65b,0x18262b],chitin:[0x30384c,0xb4cad8,0x222332]};
  for(const id of Object.keys(expected)){
   const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'reduce'}),page=await c.newPage();observe(page);
   try{
    await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1&humanoidPalette='+id);await gameReady(page);
    const q=await page.waitForFunction(()=>{const x=JSON.parse(document.querySelector('#stage').dataset.humanoidPaletteEvidence??'null');return x?.torso&&x.head&&x.extremities?x:false;});
    const row=await q.jsonValue();assert.equal(row.id,id);assert.equal(row.skin,expected[id][0]);assert.equal(row.head.neck,expected[id][0]);assert.deepEqual(row.head.shoulders,[expected[id][1],expected[id][1]]);assert.equal(row.head.pelvis,expected[id][2]);
    if(rows.length){assert.deepEqual(row.skinOptions,rows[0].skinOptions);assert.notDeepEqual(row.torso,rows[0].torso);assert.notDeepEqual(row.extremities,rows[0].extremities);}
    assert.ok(!row.skinOptions.includes(id));await page.locator('#pause').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.simPaused==='true');await page.screenshot({path:output+'/g14-live-palette-'+id+'.png'});rows.push(row);
   }finally{await c.close();}
  }
  await writeFile(output+'/g14-live-palette.json',JSON.stringify({commit:process.env.GITHUB_SHA,rows,scope:'actual live color variants, not purchased skins or matched geometry captures'},null,2));pass('G14 four actual live humanoid palettes preserve the existing skin catalog');
 }
 if(['refs/heads/dev/g08-g14d13-joint-deformation-review','refs/heads/dev/g08-g14d14-posed-clearance-review'].includes(reviewRef)){
  const c=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'}),page=await c.newPage();observe(page);
  try{
   await page.goto(host+'/?practice=1&g08=1&profile=1&director=1&heroTorso=1&heroForm=athletic&humanoidLiveTorso=1&humanoidJointReview=1&humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1&humanoidJointDeformation=1&humanoidPosedClearance=1');await gameReady(page);
   const read=async()=>JSON.parse(await page.locator('#stage').getAttribute('data-humanoid-joint-deformation-evidence'));
   await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#stage').dataset.humanoidJointDeformationEvidence??'null');return v?.valid&&v.mode==='articulated';});
   const idle=await read();assert.equal(idle.posedClearance.status,'sampled');const packet=idle.posedClearance.packet;assert.equal(packet.arms.length,2);assert.equal(packet.radii.length,2);assert.ok(packet.radii.every(r=>Object.values(r).every(v=>Number.isFinite(v)&&v>0)));assert.ok(packet.organs.some(o=>o.id==='torso'));assert.equal(idle.posedClearance.mutationCoverage,'partial');assert.ok(idle.arms.every(x=>Number.isFinite(x.jointError)&&x.jointError<1e-4));assert.ok(idle.legs.every(x=>Number.isFinite(x.jointError)&&x.jointError<1e-4));assert.ok(idle.feet.every(x=>x.vertices>0));assert.ok(idle.hands.every(x=>x.vertices>0));
   await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.down('d');try{await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidJointEvidence??'{}').movingFrames>5);}finally{await page.keyboard.up('d');}
   await page.locator('#pause').click();await page.waitForFunction(()=>JSON.parse(document.querySelector('#stage').dataset.humanoidJointDeformationEvidence??'null')?.paused===true);
   const moving=await read();assert.equal(moving.valid,true);assert.ok(Number.isFinite(moving.minimumY));
   await page.screenshot({path:output+'/g14-live-joint-deformation.png'});await writeFile(output+'/g14-live-joint-deformation.json',JSON.stringify({commit:process.env.GITHUB_SHA,idle,moving,scope:'actual vertex floor and ring center observations; no full mesh collision claim'},null,2));
   pass('G14 live joint-center deformation and finite actual mesh vertex floor evidence');
  }finally{await c.close();}
 }
 assert.deepEqual(evidence.errors,[]);
}finally{
 if(browser)await browser.close();
 server.kill();await writeFile(output+'/evidence.json',JSON.stringify(evidence,null,2));
}
