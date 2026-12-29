import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createCheckpointStore} from './g30-checkpoint-store.mjs';
import {createCampView} from './g26-camp-view.mjs';
import {createLootView} from './g26-loot-view.mjs';
import {createIdleView} from './g23-idle-view.mjs';
import {createG21ProfileView} from './g21-profile-view.mjs';
import {createCombatIdentityHud} from './g37-combat-identity-view.mjs';
import {createG21ContentView,createG21Markers} from './g21-content-view.mjs';
import {createPinnedKnightCache} from './g18-knight-cache.mjs';
import {reforgedHostOptions} from './g18-reforged-host.mjs';
import {createReforgedImpacts} from './g18-impact-vfx.mjs';
import {R,createG16Run} from './g16-diagnostic.mjs';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';
import {createAdaptiveRenderScale} from './g18-render-scale.mjs';
import {renderPixelRatio,setText} from './render-quality.mjs';
import {createBlessingQueue} from './renaissance-intents.mjs';
import {createFrameSamples,movementVector} from './renaissance-performance.mjs';
import {tacticalMarkers} from './renaissance-camera.mjs';
import {feelFirstCamera,visibleDeckArea} from './g17-feel-camera.mjs';
import {createFeelImpactAccents} from './g17-feel-impacts.mjs';
import {blessingView,createRenaissanceReport} from './renaissance-model.mjs';
import {createCombatAudio} from './combat-audio.mjs';
import {progressionGuidance} from './progression-guidance.mjs';
import {createDamageReadout,createDamageOverlay} from './g19-damage-readout.mjs';
import {mountBridgeboundGameWire} from './g238-game-wire.mjs';
import {mountSideMenuHud} from './g241-side-menu-hud.mjs';
const $=id=>document.getElementById(id),scene=new THREE.Scene();scene.background=new THREE.Color(0x12151b);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(renderPixelRatio('standard',devicePixelRatio));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;$('arena').append(renderer.domElement);
const pmrem=new THREE.PMREMGenerator(renderer),studioEnvironment=new RoomEnvironment(),environmentTarget=pmrem.fromScene(studioEnvironment,.04);scene.environment=environmentTarget.texture;scene.environmentIntensity=.82;studioEnvironment.dispose();pmrem.dispose();
const camera=new THREE.PerspectiveCamera(40,1,1,3000),key=new THREE.DirectionalLight(0xffdfbd,2.15),fill=new THREE.DirectionalLight(0x9bb9df,.72),rim=new THREE.DirectionalLight(0xb5d9ff,1.35);key.position.set(500,420,700);fill.position.set(-480,180,260);rim.position.set(-360,360,-520);scene.add(key,fill,rim,new THREE.HemisphereLight(0xdce5ff,0x514236,1.25));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let arena=null,reducedOverride=null;
const damageReadout=createDamageReadout(),damageOverlay=createDamageOverlay(THREE,$('damage-layer'),$('damage-vignette'),{reduced});
const shell=document.querySelector('main');let menuOwnsPause=false;
const existingWire=typeof window!=='undefined'?window.__BRIDGEBOUND_WIRE__:null;
if(existingWire&&!existingWire.disposed&&existingWire.owner==='g18-wire-host'){existingWire.dispose();}
const reuseWire=existingWire&&!existingWire.disposed&&existingWire.owner!=='g18-wire-host'&&existingWire.wire;
const gameWire=reuseWire?existingWire.wire:mountBridgeboundGameWire({THREE,scene,canvas:renderer.domElement,mountEl:shell,initialRealm:'citadel',paletteMode:'standard',locale:'en'});
const sideMenu=reuseWire&&existingWire.sideMenu?existingWire.sideMenu:mountSideMenuHud({
 mountEl:shell,
 initialRealm:'citadel',
 initialPaletteMode:'standard',
 initialPaused:false,
 initialReducedMotion:reduced,
 onPauseToggle(next){setManualPause(next);},
 onPaletteChange(nextMode){gameWire.setPaletteMode?.(nextMode);},
 onReducedMotionChange(nextReduced){reducedOverride=Boolean(nextReduced);},
 onAudioToggle(){$('sound')?.click?.();},
 onClampDt(){last=null;remainder=0;},
 onGetDiagnostics(){return gameWire.getRedactedDiagnostics?.()||null;},
});
let wireDisposed=false;
function disposeHostWire(){
 if(wireDisposed)return;
 wireDisposed=true;
 sideMenu.dispose();
 gameWire.dispose();
 if(typeof window!=='undefined'&&window.__BRIDGEBOUND_WIRE__?.owner==='g18-reforged-review'){delete window.__BRIDGEBOUND_WIRE__;}
}
if(typeof window!=='undefined'){window.__BRIDGEBOUND_WIRE__=Object.freeze({owner:'g18-reforged-review',get disposed(){return wireDisposed||disposed;},wire:gameWire,sideMenu,setRealm(realm){gameWire.setRealm(realm);},setPaletteMode(mode){gameWire.setPaletteMode?.(mode);},getOverlayCoverageMetrics(){return sideMenu.getOverlayCoverageMetrics?.()||null;},dispose(){disposeHostWire();}});}
function stepGameWire(dtMs,paused,snap=null){
 if(!gameWire||disposed||faulted||wireDisposed)return;
 const safeDtMs=paused?0:(Number.isFinite(dtMs)?Math.min(100,Math.max(0,dtMs)):0);
 const isReduced=reducedOverride===null?(reduced||matchMedia('(prefers-reduced-motion: reduce)').matches):Boolean(reducedOverride);
 const wireCtx={
  paused,
  reducedMotion:isReduced,
  lowHpActive:Boolean(snap?.player?.maxHp>0&&snap.player.hp/snap.player.maxHp<=0.3),
  bossEnraged:Boolean(snap?.bossMechanics?.enraged),
  bossPoiseRatio:snap?.bossMechanics?.poiseMax?snap.bossMechanics.poise/snap.bossMechanics.poiseMax:0,
  heroPos:snap?.player?.position?{x:snap.player.position.x,y:0,z:snap.player.position.z}:null,
  stage:Number(snap?.expedition?.stage??snap?.idle?.stage??1),
  comicLine:$('damage-feedback')?.textContent?.trim()||'',
 };
 const wireOut=gameWire.stepFrame(safeDtMs,wireCtx);
 sideMenu.update(wireOut,wireCtx);
}
setText($('deck-profile'),'Next run: G17 Open Crossing · 540 × 280');
$('arena-profile').onchange=()=>{if(!run)setText($('deck-profile'),$('arena-profile').value==='g17OpenCrossing'?'Next run: G17 Open Crossing · 540 × 280':'Next run: G16 Grand Crossing · 480 × 200');};
const samples=createFrameSamples(),adaptive=createAdaptiveRenderScale();
let run=null,sequence=0,selected='fire',last=null,remainder=0,raf=null,manual=false,focused=document.hasFocus(),disposed=false,faulted=false,quality='standard',dropped=0,renders=0,lastReport=null,bufferW=0,bufferH=0,bufferDpr=0,pageSuspended=false,lastHud=-Infinity;
const query=new URLSearchParams(location.search),polish=query.get('presentation')!=='classic';
$('playtest-feel').checked=query.get('feel')==='1';
$('endless-progression').checked=query.get('endless')==='1';
$('loot-progression').checked=query.get('loot')==='1'||$('endless-progression').checked;
$('idle-progression').checked=query.get('idle')==='1'||$('loot-progression').checked;
$('expedition-content').checked=query.get('g22')==='1'||$('idle-progression').checked;
if($('idle-progression').checked)$('auto-skills').checked=false;
$('content-progression').checked=query.get('g21')==='1'||$('expedition-content').checked;
$('combat-evolution').checked=query.get('g20')==='1'||$('content-progression').checked;
let localProfileStorage=null;try{localProfileStorage=window.localStorage;}catch{}
const checkpoints=createCheckpointStore(localProfileStorage);
let lastSavedTick=-Infinity,saveNotice='',pendingUltimate=null,pendingLegend=null;
const profileView=createG21ProfileView(document,localProfileStorage);
const syncProfileVisibility=()=>{$('g21-profile-panel').hidden=!$('content-progression').checked&&!$('expedition-content').checked;};
$('expedition-content').addEventListener('change',()=>{if($('expedition-content').checked)$('content-progression').checked=true;syncProfileVisibility();});
$('content-progression').addEventListener('change',syncProfileVisibility);syncProfileVisibility();
$('g21-new-seed').onclick=()=>{$('g21-seed').value=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000);};
let feedback=createFeelImpactAccents(THREE,scene,{reduced});
const cache=createPinnedKnightCache({url:new URL('./g18-local-assets/Knight.glb',import.meta.url)});
let assetReady=false;cache.load().then(()=>{assetReady=true;setText($('asset-state'),'Pinned Knight ready');},()=>{setText($('asset-state'),'Knight unavailable — G17 fallback');}).finally(()=>{if(!disposed&&!faulted){$('start').disabled=false;updateCheckpoint();}});
let pendingIdle=null;
const sendIdle=command=>{const s=run?.snapshot();if(canMove(s)&&s?.idle){pendingIdle={...(pendingIdle??{}),...command,runId:s.runId};$('arena').focus({preventScroll:true});}};
const idleView=createIdleView(document,sendIdle),lootView=createLootView(document,sendIdle),identityHud=createCombatIdentityHud(document,()=>{const s=run?.snapshot();if(s?.idle)sendIdle({autoCast:!s.idle.autoCast});});
const campView=createCampView(document,localProfileStorage,()=>{
 const s=run?.snapshot();if(!s?.idle?.loot||s.idle.cleared<10||disposed||faulted)return;
 if(!window.confirm('Ascend now? Current expedition XP, gold and gear reset. Permanent Embers and camp perks remain.'))return;
 if(campView.claim(s).accepted){if(s.idle.endless)checkpoints.discard();$('loot-progression').checked=true;start(null,true);}
});
$('loot-progression').addEventListener('change',()=>{if($('loot-progression').checked){$('idle-progression').checked=true;$('expedition-content').checked=true;$('content-progression').checked=true;$('auto-skills').checked=false;}syncProfileVisibility();campView.update(run?.snapshot(),$('loot-progression').checked);});
campView.update(null,$('loot-progression').checked);
function enableEndless(){if($('endless-progression').checked){$('arena-profile').value='g17OpenCrossing';$('loot-progression').checked=$('idle-progression').checked=$('expedition-content').checked=$('content-progression').checked=$('combat-evolution').checked=true;$('auto-skills').checked=false;}syncProfileVisibility();campView.update(run?.snapshot(),$('loot-progression').checked);updateCheckpoint();}
function updateCheckpoint(){
 const p=checkpoints.read(),s=run?.snapshot(),saved=p.checkpoint,enabled=$('endless-progression').checked||!!s?.idle?.endless;
 $('checkpoint-panel').hidden=!enabled&&!p.hasRaw;
 setText($('checkpoint-status'),p.error||saveNotice||(saved?'Saved: Stage '+saved.idle.stage+' · '+saved.weaponId+' · '+saved.xp+' XP':'No saved expedition.'));
 $('checkpoint-resume').disabled=!saved||p.blocked||(!run&&$('start').disabled)||!!s?.idle?.endless&&s.status==='running';
 $('checkpoint-discard').disabled=!p.hasRaw||!!s?.idle?.endless&&s.status==='running';
}
function saveProgress(force=false,observed=null){
 if(!run||faulted)return false;
 const s=observed??run.snapshot();if(!s.idle?.endless)return false;if(s.status!=='running'){if(checkpoints.read().checkpoint?.runId===s.runId)checkpoints.discard();updateCheckpoint();return false;}
 if(!force&&s.tick-lastSavedTick<600)return false;
 lastSavedTick=s.tick;const ok=checkpoints.save(run.checkpoint());
 saveNotice=ok?'Saved at Stage '+s.idle.stage+' · '+Math.floor(s.tick/60)+'s':'Checkpoint not saved';updateCheckpoint();return ok;
}
$('endless-progression').addEventListener('change',enableEndless);
$('checkpoint-discard').onclick=()=>{if(window.confirm('Discard saved expedition?')){checkpoints.discard();saveNotice='';updateCheckpoint();}};
$('checkpoint-resume').onclick=()=>{const cp=checkpoints.read().checkpoint;if(!cp)return;if(campView.hasAscended(cp.runId)){saveNotice='This expedition has already ascended. Discard its checkpoint.';updateCheckpoint();return;}
 try{createG16Run({runId:cp.runId,seed:cp.seed,weaponId:cp.weaponId,policy:cp.policy,profile:'g17OpenCrossing',playtestFeel:true,combatEvolution:true,contentProgression:true,expeditionContent:true,idleProgression:true,camp:cp.camp,loadout:cp.loadout,endless:true,checkpoint:cp});}
 catch(e){saveNotice='Cannot restore: '+e.message;updateCheckpoint();return;}
 $('endless-progression').checked=true;enableEndless();$('starter').value=cp.weaponId;$('initial-policy').value=cp.policy;$('g21-seed').value=String(cp.seed);start(cp,true);
};
$('checkpoint-save').onclick=()=>saveProgress(true);
const legendButtons=Array.from({length:3},()=>{const b=document.createElement('button');b.type='button';b.hidden=true;$('ultimate-draft').append(b);b.onclick=()=>{const s=run?.snapshot();if(canMove(s)&&s?.legendOffer?.some(x=>x.id===b.dataset.legend)){pendingLegend={runId:s.runId,id:b.dataset.legend};$('arena').focus({preventScroll:true});}};return b;});
function primeUltimate(){const s=run?.snapshot();if(canMove(s)&&s?.ultimate?.ready){pendingUltimate={runId:s.runId};$('arena').focus({preventScroll:true});}}
$('ultimate-use').onclick=primeUltimate;
function updateUltimate(s){
 $('ultimate-panel').hidden=!s?.ultimate;if(!s?.ultimate)return;
 const u=s.ultimate;setText($('ultimate-use'),u.name+' (F) · '+(u.primedUntil>s.tick?'Primed':u.charge+'/'+u.cost));$('ultimate-use').disabled=!canMove(s)||!u.ready||!!pendingUltimate;$('ultimate-charge').value=u.charge;
 setText($('ultimate-legend'),s.legend?s.legend.name+' — '+s.legend.description:s.legendOffer?'Choose a legendary upgrade':'Legendary draft at 360 XP');
 legendButtons.forEach((b,i)=>{const o=s.legendOffer?.[i];b.hidden=!o;b.disabled=!canMove(s)||!!pendingLegend;if(o){b.dataset.legend=o.id;setText(b,o.name+' — '+o.description);}});
}
enableEndless();
$('idle-progression').addEventListener('change',()=>{if($('idle-progression').checked){$('expedition-content').checked=true;$('content-progression').checked=true;$('auto-skills').checked=false;}syncProfileVisibility();});
let earnedNotice=null,pendingCurse=null,pendingTalent=null,pendingAbility=null,pendingEvolution=null,pendingMerchant=null,contentMarkers=null;
const contentView=createG21ContentView({document,merchant:(sequence,id)=>{const s=run?.snapshot(),m=s?.expedition?.merchant;if(canMove(s)&&m?.sequence===sequence&&m.inRange&&m.options.some(o=>o.id===id&&o.affordable)&&!pendingMerchant){pendingMerchant={runId:s.runId,sequence,id};$('arena').focus({preventScroll:true});draw();}},evolve:id=>{const s=run?.snapshot();if(canMove(s)&&s?.contentProgression?.evolutionOffer?.options.some(e=>e.id===id)&&!pendingEvolution){pendingEvolution={runId:s.runId,id};$('arena').focus({preventScroll:true});draw();}},choose:(sequence,id)=>{const s=run?.snapshot();if(canMove(s)&&s?.contentProgression?.offer?.sequence===sequence&&!pendingTalent){pendingTalent={runId:s.runId,sequence,id};$('arena').focus({preventScroll:true});draw();}},
 ability:id=>{const s=run?.snapshot();if(canMove(s)&&s?.contentProgression?.abilities.some(a=>a.id===id&&a.ready)&&!pendingAbility){pendingAbility={runId:s.runId,id};$('arena').focus({preventScroll:true});}}});
const curseButtons=new Map();
const reportModel=createRenaissanceReport(),sound=createCombatAudio({feelFirst:()=>$('feel-feedback').checked});let cameraState=null,pendingSkill=null,recentReceipts=[];const blessingQueue=createBlessingQueue();const skillButtons=new Map(),mapNodes=new Map(),blessingButtons=new Map();
const keys=new Set(),pointers=new Map(),vectors={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
function clearInput(){
 pendingIdle=null;pendingUltimate=pendingLegend=null;pendingTalent=pendingAbility=pendingEvolution=pendingMerchant=null;keys.clear();for(const [id,button] of pointers){if(button.hasPointerCapture(id))button.releasePointerCapture(id);}pointers.clear();
 for(const button of document.querySelectorAll('[data-move]'))button.setAttribute('aria-pressed','false');
}
function endPointer(id){const button=pointers.get(id);if(!button)return;pointers.delete(id);
 button.setAttribute('aria-pressed',String([...pointers.values()].includes(button)));
}
function canMove(s){return !!run&&!manual&&!$('setup').open&&focused&&!document.hidden&&!pageSuspended&&!disposed&&!faulted&&(s??run.snapshot()).status==='running';}
for(const button of document.querySelectorAll('[data-move]')){
 button.addEventListener('pointerdown',e=>{if(e.button!==0||!canMove())return;e.preventDefault();
  try{button.setPointerCapture(e.pointerId);}catch{return;}pointers.set(e.pointerId,button);button.setAttribute('aria-pressed','true');});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>endPointer(e.pointerId));
}
function draw(forceHud=true,s=run?.snapshot()??null){const f=feelFirstCamera(cameraState,s,camera.aspect,R.bounds,$('camera-mode').value);cameraState=f;camera.position.set(...f.position);camera.lookAt(...f.target);feedback.flush?.();contentMarkers?.update(s);const submitStart=performance.now();renderer.render(scene,camera);damageOverlay.draw(damageReadout,camera,!!s&&polish&&$('feel-feedback').checked);if(s?.status==='running'&&!manual&&focused&&!document.hidden)samples.submit(performance.now()-submitStart);renders++;
 // Render at the normal cadence, but cap expensive DOM/telemetry serialization at 10 Hz.
 const hudNow=performance.now();if(!forceHud&&s?.status==='running'&&hudNow-lastHud<100)return;lastHud=hudNow;
 setText($('buffer'),renderer.domElement.width+' × '+renderer.domElement.height+' · '+renderer.getPixelRatio()+'×');
 setText($('render-count'),renders);setText($('dropped'),dropped.toFixed(3)+' s');
 if(!s)return;
 if(s.status!=='running'){clearInput();pendingSkill=null;pendingCurse=null;blessingQueue.clear();}
 const terminal=s.status!=='running';const reward=terminal?profileView.finish(s):null;$('g21-end-reward').hidden=!reward;if(reward)setText($('g21-end-reward'),'+'+reward.reward+' Soul Shards · Balance '+reward.shards+(reward.persistent?' · Saved locally':' · Session only'));shell.dataset.terminal=String(terminal);$('pause').disabled=terminal||faulted;$('end-card').hidden=!terminal;setText($('end-title'),s.status==='defeat'?'Run ended — defeat':s.status==='victory'?'Bridge defended':'Run ended');setText($('end-summary'),s.weaponId+' · '+Math.floor(s.tick*R.tickSeconds)+' active seconds · '+s.kills+' defeated · '+s.xp+' XP');$('end-retry').disabled=!terminal||faulted;
 $('hp-meter').max=s.player.maxHp;$('hp-meter').value=Math.max(0,s.player.hp);
 setText($('hp-label'),s.player.hp+' / '+s.player.maxHp);setText($('xp-label'),s.xp);setText($('kills-label'),s.kills);
 setText($('run-state'),s.status==='running'?(manual?'Paused':focused&&!document.hidden&&!pageSuspended?'Defending':'Focus paused'):s.status);
 const movable=canMove(s),reportData=reportModel.read(),view=blessingView(s.g16?.blessings,s.tick,movable);
 const seconds=t=>Math.ceil(t*R.tickSeconds);
 setText($('blessing-status'),terminal?'Combat ended — no pending blessings':view.available?'Next blessing in '+seconds(view.nextTicks)+' s'+(view.active?' · '+view.active.id+' '+seconds(view.active.remainingTicks)+' s':''):view.label);
 $('blessing-policy').disabled=!view.available||!movable||!!blessingQueue.read().policy;
 if(view.available&&$('blessing-policy').value!==view.policy)$('blessing-policy').value=view.policy;
 setText($('blessing-offer'),view.canChoose?'Choose within '+seconds(view.offerTicks)+' s':'');
 const lastBlessing=reportData.blessings.last;setText($('blessing-receipt'),lastBlessing?(lastBlessing.choice==='vitality'?'Vitality: +'+lastBlessing.actualHeal+' HP':lastBlessing.choice+' activated'):'');
 for(const [id,button] of blessingButtons){const choice=view.choices.find(c=>c.id===id);button.hidden=!choice;button.disabled=!choice||!!blessingQueue.read().choice; if(choice)setText(button,choice.label);}
setText($('level'),s.level);setText($('points'),s.availableSkillPoints);setText($('elapsed'),Math.floor(s.tick*R.tickSeconds)+' s');setText($('element-current'),s.weaponId==='warGauntlets'?(s.element??'Unattuned'):[s.weaponSpecialization?.selected??'Weapon skill build',s.element].filter(Boolean).join(' · '));
 setText($('hint'),s.weaponId==='warGauntlets'?progressionGuidance({...s,paused:manual||!focused||document.hidden||pageSuspended},{pendingSkill}).title:(s.weaponSpecialization?.available?'Resolve specialization available (auto-learn chooses Resolve)':'Earn and learn weapon skills'));
 const hit=reportData.lastHit;setText($('damage-feedback'),hit&&s.tick-hit.tick<=45?'Incoming −'+hit.amount+' HP'+(hit.defense?.fortitude?' · Fortitude prevented '+hit.defense.fortitude:'')+(hit.defense?.grace?' · Grace prevented '+hit.defense.grace:''):'');
 const m=tacticalMarkers(s),map=$('tactical'),ns='http://www.w3.org/2000/svg';
 const visible=new Set();
 for(const a of [{...m.hero,hero:true},...m.actors]){
  const key=a.hero?'hero':String(a.id);
  visible.add(key);
  let entry=mapNodes.get(key);
  if(!entry){
   const node=document.createElementNS(ns,'circle');
   node.setAttribute('r',a.hero?'3.5':'2.5');
   map.append(node);
   entry={node,x:null,y:null,fill:null};
   mapNodes.set(key,entry);
  }
  const x=4+a.x*152,y=4+a.y*52,fill=a.hero?'#cfe9ff':a.active?'#f19a82':'#e4c37c';
  if(entry.x!==x){entry.x=x;entry.node.setAttribute('cx',String(x));}
  if(entry.y!==y){entry.y=y;entry.node.setAttribute('cy',String(y));}
  if(entry.fill!==fill){entry.fill=fill;entry.node.setAttribute('fill',fill);}
 }
 for(const [id,{node}] of mapNodes)if(!visible.has(id)){node.remove();mapNodes.delete(id);}
 for(const skill of (s.weaponId==='warGauntlets'?s.skills:[...(s.weaponSkills??[]),...(s.weaponSpecialization?.options??[])])){let button=skillButtons.get(skill.id);if(!button){button=document.createElement('button');button.type='button';button.onclick=()=>{const q=run?.snapshot();if(canMove()&&!$('auto-skills').checked&&!pendingSkill&&(q.weaponId==='warGauntlets'?q.skills:[...(q.weaponSkills??[]),...(q.weaponSpecialization?.options??[])]).some(n=>n.id===skill.id&&n.available)){pendingSkill=skill.id;draw();}};$('skills').append(button);skillButtons.set(skill.id,button);}
 const chosen=s.weaponSpecialization?.selected===skill.id;setText(button,skill.name+' · '+(chosen?'Selected':skill.owned?'Learned':skill.cost+' pts'));button.title=skill.description??'';button.disabled=!movable||$('auto-skills').checked||!!pendingSkill||!skill.available;}
 const d=arena.diagnostics().visual;if(d.warrior.skinned?.failed)setText($('asset-state'),'Skeletal fallback active');else if(d.warrior.skinned?.active)setText($('asset-state'),'Knight active');else setText($('asset-state'),assetReady?'G17 visual control':'Knight unavailable — G17 fallback');setText($('crawler-motion'),(d.crawlerGait.continuous?'Continuous candidate':d.crawlerGait.compact?'Compact':'Classic')+' · '+d.crawlerGait.frames+' sampled active poses · '+(d.crawlerGait.legClamps+d.crawlerGait.armClamps)+' IK clamps');const perf=samples.read();setText($('frame-timing'),perf.rafMs?'RAF p50/p95 '+perf.rafMs.p50.toFixed(1)+' / '+perf.rafMs.p95.toFixed(1)+' ms · '+perf.rafMs.samples+' samples':'No active frame samples');setText($('stats'),'Tick '+s.tick+' · HP '+s.player.hp+' · XP '+s.xp+' · '+s.status+' · Crawlers '+d.crawlers.visible+' · Stoneback '+d.elite.live);
 const framing=manual?{hero:arena.measureHero(camera,$('arena').clientWidth,$('arena').clientHeight),deckArea:visibleDeckArea(THREE,camera,s.bounds)}:null;
 const pressure=s.combatEvolution?.pressure,pressureLabel=$('combat-pressure');
 pressureLabel.hidden=!pressure;
 if(pressure){
  const defence=s.counter?.ready?'Counter ready':s.player.guarding?'Guard active':s.player.warding?'Ward active':null;
  const learned=earnedNotice&&s.tick-earnedNotice.tick<120?earnedNotice.text:null;
  const stage=({opening:'Opening',ramp:'Building pressure',assault:'Assault',respite:'Respite'})[pressure.stage];
  setText(pressureLabel,[stage,defence,learned].filter(Boolean).join(' · '));
 }
 const mastery=s.combatEvolution?.mastery,rating=s.combatEvolution?.rating,curse=s.combatEvolution?.curse;
 $('g20-mastery').hidden=!mastery;$('g20-rating').hidden=!rating;
 if(mastery)setText($('g20-mastery'),({momentum:'Momentum',bladeDance:'Blade Dance',predatorFrenzy:'Frenzy'})[mastery.id]+' '+mastery.charge+'/'+mastery.threshold+(mastery.ready?' · READY':''));
 if(rating)setText($('g20-rating'),'Rank '+rating.rank+' · Chain '+rating.chain+(terminal?' · Best '+rating.bestRank:''));
 $('g20-curse').hidden=!curse||!['offered','chosen'].includes(curse.status)||terminal;
 if(curse?.status==='offered'&&!terminal){
  setText($('g20-curse-status'),'Optional pact · '+seconds(curse.expiresTick-s.tick)+' s');
  for(const option of [...curse.options,{id:'decline',name:'Decline',description:'Keep your current build'}]){
   let button=curseButtons.get(option.id);
   if(!button){button=document.createElement('button');button.type='button';button.onclick=()=>{const q=run?.snapshot();if(canMove(q)&&q.combatEvolution?.curse?.available&&!pendingCurse){pendingCurse={runId:q.runId,choice:option.id};draw();}};$('g20-curse-choices').append(button);curseButtons.set(option.id,button);}
   button.hidden=false;button.disabled=!movable||!curse.available||!!pendingCurse;setText(button,option.name+' — '+option.description);
  }
 }else{for(const button of curseButtons.values())button.hidden=true;if(curse?.status==='chosen')setText($('g20-curse-status'),'Pact: '+curse.options.find(o=>o.id===curse.selected)?.name);}
 contentView.update(s,canMove(s)&&!pendingTalent&&!pendingEvolution&&!pendingMerchant);identityHud.update(s);idleView.update(s,canMove(s)&&!pendingIdle);lootView.update(s,canMove(s)&&!pendingIdle);updateUltimate(s);campView.update(s,$('loot-progression').checked||!!s.idle?.loot);
 const report=JSON.stringify({bossMechanics:s.bossMechanics,checkpointRestored:s.checkpointRestored,ultimate:s.ultimate,legend:s.legend,legendOffer:s.legendOffer,idle:s.idle,level:s.level,maxHp:s.player.maxHp,availableSkillPoints:s.availableSkillPoints,expedition:s.expedition,contentProgression:s.contentProgression,combatEvolution:s.combatEvolution,kills:s.kills,runId:s.runId,tick:s.tick,hp:s.player.hp,position:s.player.position,xp:s.xp,status:s.status,bounds:s.bounds,camera:f,framing,recentReceipts,feedback:feedback.diagnostics(),sound:sound.diagnostics(),metrics:reportData,visual:d,profile:s.g16.profile,weaponId:s.weaponId,weaponSkills:s.weaponSkills??[],weaponSpecialization:s.weaponSpecialization??null,selectedElement:selected,performance:perf,graphics:{preset:quality,adaptive:adaptive.diagnostics(),pixelRatio:renderer.getPixelRatio(),width:renderer.domElement.width,height:renderer.domElement.height},drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles},null,2);
 if(report!==lastReport){lastReport=report;setText($('telemetry'),report);}
}
function resize(redraw=true){
 if(disposed||faulted)return;
 const w=$('arena').clientWidth,h=$('arena').clientHeight,dpr=renderPixelRatio(quality==='light'?'light':'standard',devicePixelRatio)*(quality==='adaptive'?adaptive.value():1);
 if(!w||!h||(w===bufferW&&h===bufferH&&dpr===bufferDpr))return false;
 bufferW=w;bufferH=h;bufferDpr=dpr;renderer.setDrawingBufferSize(w,h,dpr);
 camera.aspect=w/h;camera.updateProjectionMatrix();if(redraw!==false)draw();return true;
}
$('camera-mode').onchange=()=>{if(!disposed&&!faulted)draw();};$('feel-feedback').onchange=()=>{feedback.setEnabled($('feel-feedback').checked);if(!disposed&&!faulted)draw();};
$('quality').onchange=()=>{if(disposed||faulted)return;quality=$('quality').value;adaptive.reset();feedback.setQuality?.(quality==='light'?'light':'standard');resize(false);draw();};
const observer=new ResizeObserver(resize);observer.observe($('arena'));
function advance(b){const g=b.weaponId==='warGauntlets',skill=$('auto-skills').checked?null:(g?b.skills:b.weaponSkills??[]).find(x=>x.id===pendingSkill&&x.available),spec=!g&&!$('auto-skills').checked?b.weaponSpecialization?.options?.find(x=>x.id===pendingSkill&&x.available):null;const commands=$('auto-skills').checked?earnedStarterIntent(b):{...(skill?(g?{purchase:{runId:b.runId,skillId:skill.id}}:{weaponPurchase:{runId:b.runId,skillId:skill.id}}):{}),...(spec?{specialize:{runId:b.runId,specialization:spec.id}}:{})};if(g||b.combatEvolution){delete commands.attune;if(b.attunementAvailable)commands.attune={runId:b.runId,element:selected};}if(pendingCurse&&b.combatEvolution?.curse?.available&&pendingCurse.runId===b.runId&&canMove(b))commands.curse=pendingCurse;pendingCurse=null;pendingSkill=null;const {x,y}=movementVector(keys,[...pointers.values()].map(b=>b.dataset.move),vectors);
 if(pendingTalent&&pendingTalent.runId===b.runId&&canMove(b))commands.talent=pendingTalent;if(pendingAbility&&pendingAbility.runId===b.runId&&canMove(b))commands.ability=pendingAbility;if(pendingEvolution&&pendingEvolution.runId===b.runId&&canMove(b))commands.evolve=pendingEvolution;if(pendingMerchant&&pendingMerchant.runId===b.runId&&canMove(b))commands.merchant=pendingMerchant;if(pendingUltimate?.runId===b.runId&&canMove(b))commands.ultimate=pendingUltimate;if(pendingLegend?.runId===b.runId&&canMove(b))commands.legend=pendingLegend;pendingUltimate=pendingLegend=null;if(pendingIdle?.runId===b.runId&&canMove(b))commands.idle=pendingIdle;pendingIdle=null;pendingTalent=pendingAbility=pendingEvolution=pendingMerchant=null;
 const blessingCommands=blessingQueue.take(b,canMove(b));
 if(blessingCommands.blessing)arena.requestBlessing(blessingCommands.blessing.choice);if(blessingCommands.blessingPolicy)arena.requestPolicy(blessingCommands.blessingPolicy.policy);
 const events=arena.step({movement:{x,y},autoEngage:$('auto').checked,...commands});const s=run.snapshot();idleView.consume(s,events);lootView.consume(s,events);campView.observe(s,events.some(e=>e.kind==='idleStage'||e.kind==='victory'));profileView.observe(s);if(s.idle?.endless)saveProgress(events.some(e=>['idleStage','idleSkill','idlePolicy','idleAdaptive','bountySelected','bountyCompleted','lootLocked','lootReforged','lootPolicy','idleWorkshop','lootCrafted','lootUpgraded','lootEquipped','lootSalvaged','g21EvolutionChosen','g21TalentChosen','g23LegendChosen','victory'].includes(e.kind)),s);reportModel.consume(s,events);damageReadout.consume(s,events);if(s.combatEvolution){const purchase=events.find(e=>e.kind==='skillPurchased'||e.kind==='weaponSkillPurchased'),skill=purchase&&(g?s.skills:s.weaponSkills).find(k=>k.id===purchase.skillId);if(skill)earnedNotice={tick:purchase.tick,text:skill.name+' learned'};}for(const e of events)if(['attackStarted','contact','attackInterrupted','ingress','weaponSkillPurchased','skillPurchased'].includes(e.kind)){recentReceipts.push({eventId:e.eventId,tick:e.tick,kind:e.kind,attackId:e.attackId??e.attack?.id??null,windowId:e.windowId??null,sourceId:e.sourceId??null,targetId:e.targetId??e.actorId??null,result:e.result??null,hpDamage:e.hpDamage??null,mitigatedDamage:e.mitigatedDamage??null,fortitude:e.g16?.blessingMitigation??null,grace:e.g16?.graceMitigation??null,definitionId:e.definitionId??e.attack?.definitionId??null});if(recentReceipts.length>64)recentReceipts.shift();}feedback.update(s,events);sound.consume(s,events);return s;}
function loop(now){raf=null;if(disposed||faulted)return;try{
 let dirty=false,s;
 if(run&&!manual&&!$('setup').open&&focused&&!document.hidden&&!pageSuspended){
  s=run.snapshot();
  const raw=last===null?0:Math.max(0,(now-last)/1000),dt=Math.min(.1,raw);if(last!==null&&s.status==='running'){samples.frame(raw*1000);if(quality==='adaptive'&&adaptive.sample(raw*1000)){resize(false);dirty=true;}}last=now;
  if(s.status==='running'){
   dropped+=raw-dt;remainder+=dt;let n=0;
   while(remainder+1e-9>=R.tickSeconds&&n++<6&&s.status==='running'){remainder=Math.max(0,remainder-R.tickSeconds);s=advance(s);dirty=true;}
   stepGameWire(raw*1000,false,s);
  }else{dirty=arena.advanceTerminal(dt);stepGameWire(0,true,s);}
 }else{last=null;remainder=0;stepGameWire(0,true,run?.snapshot?.()??null);}
 if(dirty)draw(false,s);
 raf=requestAnimationFrame(loop);
 }catch(e){faulted=true;pendingSkill=null;blessingQueue.clear();sound.setRun(null);clearInput();$('start').disabled=$('pause').disabled=$('retry').disabled=true;$('stats').textContent='Review stopped: '+e.message;console.error(e);}
}
function start(resumeData=null,confirmed=false){if(disposed||faulted)return;if(!resumeData&&!confirmed&&$('endless-progression').checked&&checkpoints.read().hasRaw&&!window.confirm('Start new expedition and replace previous checkpoint?'))return;try{if(run)campView.observe(run.snapshot(),true);arena?.dispose();feedback.dispose();contentMarkers?.dispose();contentMarkers=null;contentView.reset();identityHud.reset();idleView.reset();lootView.reset();pendingIdle=null;pendingTalent=pendingAbility=pendingEvolution=pendingMerchant=null;const openCrossing=$('arena-profile').value==='g17OpenCrossing',endless=openCrossing&&$('endless-progression').checked,lootProgression=openCrossing&&(endless||$('loot-progression').checked),idleProgression=openCrossing&&(lootProgression||$('idle-progression').checked),expeditionContent=openCrossing&&(idleProgression||$('expedition-content').checked),contentProgression=openCrossing&&(expeditionContent||$('content-progression').checked),combatEvolution=openCrossing&&(contentProgression||$('combat-evolution').checked),playtestFeel=openCrossing&&(combatEvolution||$('playtest-feel').checked);const useReforged=assetReady&&$('reforged').checked&&$('arena-profile').value==='g17OpenCrossing';feedback=useReforged||combatEvolution?createReforgedImpacts(THREE,scene,{reduced,deferDraw:true}):createFeelImpactAccents(THREE,scene,{reduced});feedback.setQuality?.(quality==='light'?'light':'standard');adaptive.reset();recentReceipts=[];earnedNotice=null;pendingCurse=null;feedback.setEnabled($('feel-feedback').checked);samples.reset();lastHud=-Infinity;cameraState=null;pendingSkill=null;blessingQueue.clear();for(const button of skillButtons.values())button.remove();skillButtons.clear();dropped=0;const camp=resumeData?resumeData.camp:lootProgression?campView.begin():undefined,loadout=resumeData?resumeData.loadout:contentProgression?profileView.begin():undefined,seed=resumeData?resumeData.seed:contentProgression?Math.max(0,Math.min(999999,Math.floor(Number($('g21-seed').value)||0))):0;arena=createThreeStarterReview(THREE,scene,{weaponId:$('starter').value,profile:$('arena-profile').value,continuousCrawler:$('continuous-gait').checked,runId:resumeData?resumeData.runId:contentProgression?'g21-'+crypto.randomUUID():'g16-diagnostic-'+(++sequence),seed,loadout,policy:$('initial-policy').value,reduced,playtestFeel,combatEvolution,contentProgression,expeditionContent,idleProgression,camp,endless,checkpoint:resumeData??undefined,...(useReforged?reforgedHostOptions(cache,{quality,reduced,heroScale:(polish||playtestFeel) ? .60 : 1,polish}):{})});run=arena;shell.dataset.content=String(contentProgression);if(contentProgression)contentMarkers=createG21Markers(THREE,scene);menuOwnsPause=false;shell.dataset.running='true';shell.dataset.menu='false';$('resume-menu').hidden=false;$('setup').open=false;$('arena').focus({preventScroll:true});resize(false);const b=run.snapshot().bounds;setText($('deck-profile'),(endless?'Idle RPG: Extended Expedition · ':lootProgression?'Idle RPG: Loot & Camp · ':idleProgression?'Idle RPG · ':expeditionContent?'G22 Expedition · ':contentProgression?'G21 Content & Progression · ':combatEvolution?'G20 Combat Evolution · ':playtestFeel?'Tuned playtest · ':'')+(useReforged?'Reforged · ': 'Control · ')+(run.snapshot().g16.profile==='g17OpenCrossing'?'Open Crossing':'Grand Crossing')+' · '+(b.maxX-b.minX)+' × '+(b.maxZ-b.minZ));feedback.update(run.snapshot(),[]);selected=run.snapshot().element??$('element').value;reportModel.reset(run.snapshot());damageReadout.reset(run.snapshot());damageOverlay.clear();sound.setRun(run.snapshot());manual=false;arena.pause('blur',!focused);arena.pause('hidden',document.hidden||pageSuspended);last=null;remainder=0;clearInput();$('start').disabled=true;$('pause').disabled=false;$('pause').textContent='Pause';$('retry').disabled=false;$('export').disabled=false;lastSavedTick=-Infinity;if(endless)saveProgress(true);updateCheckpoint();draw();}catch(e){faulted=true;clearInput();sound.setRun(null);arena?.dispose();$('start').disabled=$('pause').disabled=$('retry').disabled=true;setText($('stats'),'Diagnostic stopped: '+e.message);console.error(e);}}
function setManualPause(next){
 if(!run||disposed||faulted||run.snapshot().status!=='running')return;
 manual=!!next;arena.pause('manual',manual);pendingSkill=null;pendingCurse=null;blessingQueue.clear();
 sound.setRun({...run.snapshot(),paused:manual||!focused||document.hidden||pageSuspended});
 clearInput();last=null;remainder=0;setText($('pause'),manual?'Resume':'Pause');
 if(!manual)$('arena').focus({preventScroll:true});draw();
}
$('start').onclick=()=>start();$('retry').onclick=()=>start();$('end-retry').onclick=()=>start();
$('pause').onclick=()=>{
 if($('setup').open){menuOwnsPause=false;$('setup').open=false;setManualPause(false);return;}
 setManualPause(!manual);
};
$('resume-menu').onclick=()=>{$('setup').open=false;};
window.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.repeat||disposed||faulted)return;
 if(sideMenu.isOpen()||shell?.dataset?.bbLegacyDrawerOpen==='true')return;
 e.preventDefault();
 if(!run){$('setup').open=true;return;}
 $('setup').open=!$('setup').open;
});
window.addEventListener('keydown',e=>{if(canMove()&&Object.hasOwn(vectors,e.key)&&!['INPUT','SELECT','BUTTON'].includes(e.target?.tagName)){e.preventDefault();keys.add(e.key);}});
window.addEventListener('keydown',e=>{if(e.repeat||!canMove()||['INPUT','SELECT','BUTTON'].includes(e.target?.tagName))return;if(e.key.toLowerCase()==='f'&&run?.snapshot().ultimate){e.preventDefault();primeUltimate();return;}const id=({q:'dash',e:'brace',r:'weaponArt'})[e.key.toLowerCase()];const s=run?.snapshot();if(id&&s?.contentProgression?.abilities.some(a=>a.id===id&&a.ready)&&!pendingAbility){e.preventDefault();pendingAbility={runId:s.runId,id};}});
window.addEventListener('keyup',e=>keys.delete(e.key));window.addEventListener('resize',resize);window.addEventListener('blur',()=>{focused=false;arena?.pause('blur',true);pendingSkill=null;pendingCurse=null;blessingQueue.clear();if(run)sound.setRun({...run.snapshot(),paused:true});clearInput();last=null;remainder=0;if(run&&!disposed&&!faulted)draw();});window.addEventListener('focus',()=>{focused=true;arena?.pause('blur',false);if(run)sound.setRun({...run.snapshot(),paused:manual||document.hidden||pageSuspended});last=null;if(run&&!disposed&&!faulted)draw();});document.addEventListener('visibilitychange',()=>{if(run?.snapshot().idle?.loot){if(document.hidden){campView.observe(run.snapshot(),true);saveProgress(true);}else campView.arrive();}arena?.pause('hidden',document.hidden||pageSuspended);pendingSkill=null;pendingCurse=null;blessingQueue.clear();if(run)sound.setRun({...run.snapshot(),paused:manual||!focused||document.hidden});clearInput();last=null;remainder=0;if(run&&!disposed&&!faulted&&!document.hidden)draw();});
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();faulted=true;arena?.pause('context',true);clearInput();pendingSkill=blessingQueue.clear();cancelAnimationFrame(raf);sound.setRun(null);disposeHostWire();$('start').disabled=$('pause').disabled=$('retry').disabled=true;setText($('stats'),'WebGL context lost — reload the review.');});
window.addEventListener('pagehide',e=>{if(run){campView.observe(run.snapshot(),true);saveProgress(true);}pageSuspended=true;clearInput();pendingSkill=null;pendingCurse=null;blessingQueue.clear();last=null;remainder=0;arena?.pause('hidden',true);if(run)sound.setRun({...run.snapshot(),paused:true});if(!e.persisted){disposed=true;cancelAnimationFrame(raf);observer.disconnect();window.removeEventListener('resize',resize);disposeHostWire();sound.dispose();feedback.dispose();contentMarkers?.dispose();contentMarkers=null;damageOverlay.dispose();arena?.dispose();cache.dispose();environmentTarget.dispose();renderer.dispose();}});
window.addEventListener('pageshow',e=>{if(!e.persisted||disposed||faulted)return;pageSuspended=false;if(run?.snapshot().idle?.loot)campView.arrive();focused=document.hasFocus();arena?.pause('blur',!focused);arena?.pause('hidden',document.hidden);last=null;remainder=0;if(run){sound.setRun({...run.snapshot(),paused:manual||!focused||document.hidden});draw();}});$('auto-skills').onchange=()=>{pendingSkill=null;blessingQueue.clear();draw();};
for(const id of ['vitality','fury','fortitude']){const button=document.createElement('button');button.type='button';button.hidden=true;button.onclick=()=>{if(!run)return;if(blessingQueue.choose(run.snapshot(),id,canMove()))draw();};$('blessing-choices').append(button);blessingButtons.set(id,button);}
$('blessing-policy').onchange=()=>{if(!run)return;if(blessingQueue.change(run.snapshot(),$('blessing-policy').value,canMove()))draw();};
$('sound').onclick=async()=>{await sound.setEnabled(!sound.diagnostics().enabled);setText($('sound'),sound.diagnostics().enabled?'Mute sound':'Enable sound');};
$('export').onclick=()=>{const data=reportModel.read();if(!data)return;const url=URL.createObjectURL(new Blob([JSON.stringify({...data,bounds:run.snapshot().bounds,quality,worldProfile:run.snapshot().g16.profile,cameraMode:$('camera-mode').value,feedback:feedback.diagnostics(),profile:run.snapshot().g16.profile,weaponId:run.snapshot().weaponId,weaponSkills:run.snapshot().weaponSkills??[],weaponSpecialization:run.snapshot().weaponSpecialization??null,combatEvolution:run.snapshot().combatEvolution,selectedElement:run.snapshot().element??null,terminal:arena.diagnostics().visual.fatal,crawlerGait:arena.diagnostics().visual.crawlerGait,performance:samples.read(),graphics:{preset:quality,adaptive:adaptive.diagnostics(),pixelRatio:renderer.getPixelRatio(),width:renderer.domElement.width,height:renderer.domElement.height},renderedFrames:renders,droppedSeconds:dropped,visual:arena.diagnostics().visual},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=(run.snapshot().g16.profile==='g17OpenCrossing'?'g17':'g16')+'-'+run.snapshot().weaponId+'-'+data.tick+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('setup').addEventListener('toggle',()=>{
 const open=$('setup').open;shell.dataset.menu=String(!!run&&open);
 if(!run||disposed||faulted)return;
 if(open){
  if(run.snapshot().status==='running'&&!manual){menuOwnsPause=true;setManualPause(true);}
  else menuOwnsPause=false;
  setText($('resume-menu'),menuOwnsPause?'Return to battle':'Close menu');
 }else{
  const resume=menuOwnsPause;menuOwnsPause=false;
  if(resume)setManualPause(false);
  else if(!manual)$('arena').focus({preventScroll:true});
 }
});
resize();raf=requestAnimationFrame(loop);
