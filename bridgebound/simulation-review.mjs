import {createPlaytestReport} from './playtest-report.mjs';
import {setText,setProperty,setAttributeValue} from './render-quality.mjs';
import {progressionGuidance} from './progression-guidance.mjs';
import {createCombatAudio} from './combat-audio.mjs';
import {createRunHost} from './run-host.mjs';
import {createRunHud} from './run-hud.mjs';
import {createRunResult} from './run-result.mjs';
import {createArenaReview} from './arena-review.mjs';
import {BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS,BRIDGEBOUND_SKILLS,BRIDGEBOUND_ELEMENTS,BRIDGEBOUND_ATTUNEMENT_LEVEL} from '../src/core/bridgebound.ts';
const $=id=>document.getElementById(id);
const artProfile=new URLSearchParams(location.search).get('art')==='abyssForged'?'abyssForged':'classic';
$('art-current').textContent=artProfile==='abyssForged'?'Abyss Forged (review)':'Classic';
$('art-classic').setAttribute('aria-current',artProfile==='classic'?'true':'false');
$('art-forged').setAttribute('aria-current',artProfile==='abyssForged'?'true':'false');
const motionProfile=new URLSearchParams(location.search).get('motion')==='weighted'?'weighted':'classic';
$('motion-current').textContent=motionProfile==='weighted'?'Weighted (review)':'Classic';
for(const [id,art,motion] of [['art-classic','classic',motionProfile],['art-forged','abyssForged',motionProfile],['motion-classic',artProfile,'classic'],['motion-weighted',artProfile,'weighted']]){
 const node=$(id);node.href='?'+new URLSearchParams({art,motion});node.setAttribute('aria-current',String(art===artProfile&&motion===motionProfile));
}
const packaged=import.meta.env.MODE==='p2-playtest';
if(packaged){
  $('armory-return').hidden=true;
  $('review-edition').textContent='P2 playtest';
  document.title='BRIDGEBOUND — P2 Gauntlets playtest';
}
const sound=createCombatAudio();
function renderSound(){
  const d=sound.diagnostics(),button=$('sound-toggle');
  setAttributeValue(button,'aria-pressed',String(d.enabled));
  setText(button,d.enabled?'Mute combat sound':'Enable combat sound');
  setText($('sound-level'),Math.round(d.volume*100)+'%');
  setText($('sound-status'),d.unavailable?'Sound unavailable':d.enabled?(d.contextState==='running'?'Sound on':'Sound suspended'):'Sound off');
}
$('sound-toggle').addEventListener('click',async()=>{
  const pending=sound.setEnabled(!sound.diagnostics().enabled);renderSound();await pending;renderSound();
});
$('sound-volume').addEventListener('input',()=>{sound.setVolume(Number($('sound-volume').value)/100);renderSound();});
renderSound();
const hud=createRunHud(document,BRIDGEBOUND_V1);
const result=createRunResult(document,BRIDGEBOUND_V1,BRIDGEBOUND_SKILLS);
const report=createPlaytestReport(BRIDGEBOUND_V1.tickSeconds);
let reportRun=null,initialInvestment=null;
$('report-export').addEventListener('click',()=>{
 const data=report.read();if(!data)return;
 const payload={...data,balanceProfile:host.snapshot()?.balanceProfile??'baseline',investment:{initial:initialInvestment,active:host.diagnostics().investment},notes:$('report-notes').value.slice(0,1000),environment:{
  viewport:{width:window.innerWidth,height:window.innerHeight},devicePixelRatio:window.devicePixelRatio,
  reducedMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  artProfile,motionProfile,quality:$('render-quality').value,renderBuffer:arena?.qualityInfo()??null,
  droppedHostSeconds:host.diagnostics().droppedSeconds}};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='bridgebound-playtest-'+data.tick+'.json';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
let outgoing=0,incoming=0,admitted=0,manualPaused=false,purchases=0;
let guideVisible=true,guide=null,guideKey='';
const skillCards=new Map();
for(const skill of Object.values(BRIDGEBOUND_SKILLS)){
  const card=document.createElement('article');card.className='skill-card';
  const title=document.createElement('h3');title.textContent=skill.name;
  const desc=document.createElement('p');desc.textContent=skill.description;
  const button=document.createElement('button');button.type='button';button.disabled=true;button.textContent='Learn '+skill.name;button.setAttribute('aria-label','Learn '+skill.name);
  button.addEventListener('click',()=>{const s=host.snapshot();if(s&&host.requestPurchase(s.runId,skill.id))$('skill-feedback').textContent='Request queued for next simulation tick.';});
  const condition=document.createElement('p');condition.className='skill-condition';
  card.append(title,desc,condition,button);$('skill-options').append(card);skillCards.set(skill.id,{card,button,condition,desc});
}
function updateSkills(s){
  setText($('skill-points'),(s?.availableSkillPoints??0)+' points');
  const pending=host.diagnostics().pendingSkill;
  for(const skill of Object.values(BRIDGEBOUND_SKILLS)){
    const node=s?.skills.find(n=>n.id===skill.id),{card,button,condition,desc}=skillCards.get(skill.id);
    setText(desc,node?.description??skill.description);
    setProperty(button,'disabled',s?.status!=='running'||s.paused||!node?.available||!!pending);
    const label=node?.owned?'Learned':pending===skill.id?'Pending':'Learn · '+skill.cost+(skill.cost===1?' point':' points');
    if(button.textContent!==label)button.textContent=label;
    const reason=node?.owned?'Active this run':s?.status==='defeat'?'Run ended':s?.paused?'Resume to learn':pending===skill.id?'Queued':skill.requiredLevel&&(!s?.element||s.level<skill.requiredLevel)?'Requires an element and level '+skill.requiredLevel:(s?.availableSkillPoints??0)<skill.cost?'Need '+skill.cost+' skill '+(skill.cost===1?'point':'points'):node?.available?'Available now':'Not available';
    if(condition.textContent!==reason)condition.textContent=reason;
    setProperty(card.dataset,'suggested',String(guideVisible&&guide?.skillId===skill.id));
  }
}
function renderGuide(s){
  const pending=host.diagnostics();
  guide=progressionGuidance(s,{pendingSkill:pending.pendingSkill,pendingElement:pending.pendingElement,investment:pending.investment});
  const key=JSON.stringify(guide);
  if(key!==guideKey){
    guideKey=key;
    $('guide-title').textContent=guide.title;$('guide-detail').textContent=guide.detail;
    $('guide-action').hidden=!guide.action;
    $('guide-action').textContent=guide.action==='element-options'?'View elements':'View skills';
  }
  setProperty($('guide-content'),'hidden',!guideVisible);
  setAttributeValue($('guide-toggle'),'aria-expanded',String(guideVisible));
  setText($('guide-toggle'),guideVisible?'Hide tips':'Show tips');
}
$('guide-toggle').addEventListener('click',()=>{guideVisible=!guideVisible;const s=host.snapshot();renderGuide(s);updateSkills(s);});
$('guide-action').addEventListener('click',()=>{
  if(!guideVisible||!guide?.action)return;
  const target=guide.skillId?skillCards.get(guide.skillId)?.button:$(guide.action);
  target?.scrollIntoView({block:'center',behavior:'instant'});
  if(guide.skillId&&!target?.disabled)target?.focus({preventScroll:true});
});
const elementCards=new Map();
for(const element of Object.values(BRIDGEBOUND_ELEMENTS)){
  const card=document.createElement('article');card.className='skill-card element-card';card.dataset.element=element.id;
  const title=document.createElement('h3');title.textContent=element.name;
  const desc=document.createElement('p');desc.textContent=element.description;
  const button=document.createElement('button');button.type='button';button.disabled=true;button.setAttribute('aria-label','Attune '+element.name);
  button.addEventListener('click',()=>{const s=host.snapshot();if(s)host.requestAttunement(s.runId,element.id);});
  card.append(title,desc,button);$('element-options').append(card);elementCards.set(element.id,{button,desc});
}
function updateElements(s){
  const pending=host.diagnostics().pendingElement,selected=s?.element??null;
  setText($('element-status'),selected?BRIDGEBOUND_ELEMENTS[selected].name+' attuned for this run.':pending?'Attunement queued.':s?.attunementAvailable?'Choose one element for this run.':'Unlocks at level '+BRIDGEBOUND_ATTUNEMENT_LEVEL+'.');
  for(const e of Object.values(BRIDGEBOUND_ELEMENTS)){
    const {button,desc}=elementCards.get(e.id);
    setText(desc,s?.elements.find(n=>n.id===e.id)?.description??e.description);
    setProperty(button,'disabled',!s?.attunementAvailable||!!pending);
    setText(button,selected===e.id?'Attuned':pending===e.id?'Pending':selected?'Unavailable':'Attune '+e.name);
  }
}
let secondary=0,guardHits=0,wardHits=0,signatureDamage=0,signatureReleases=0;
function updateSignature(s){
  const v=s?.signature;const panel=$('signature-hud');setProperty(panel,'hidden',!v);
  if(!v)return;
  setProperty(panel.dataset,'element',s.element);
  setText($('signature-name'),v.name);
  setText($('signature-description'),v.description);
  setProperty($('signature-charge'),'max',v.chargeRequired);setProperty($('signature-charge'),'value',v.charge);
  setText($('signature-state'),s.status!=='running'?'Run ended':!v.unlocked?'Learn Resonant Impact · level 5 · 2 points':v.charge===v.chargeRequired?'Ready · next eligible strike':v.charge+' / '+v.chargeRequired);
}
let arena=null;
try{arena=createArenaReview($('arena-review'),BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS,{artProfile,motionProfile,onResize:q=>setText($('render-buffer'),q.width+' × '+q.height+' · '+q.pixelRatio+'×')});$('arena-status').textContent='Live warrior and crawler combat · actual physical ingress';}
catch(error){$('arena-status').textContent='WebGL unavailable; authoritative telemetry remains available.';console.warn(error);}
const qualitySelect=$('render-quality');
qualitySelect.disabled=!arena;
qualitySelect.addEventListener('change',()=>{
  if(!arena)return;
  arena.setQuality(qualitySelect.value);
  renderQualityStatus();
});
function renderQualityStatus(){
  const q=arena?.qualityInfo();
  setText($('render-buffer'),q?q.width+' × '+q.height+' · '+q.pixelRatio+'×':'Unavailable');
}
renderQualityStatus();
const keys=new Set(),held=new Map();
const vectors={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
function movement(){
  let x=0,y=0;
  for(const k of keys){x+=vectors[k][0];y+=vectors[k][1];}
  for(const v of held.values()){x+=v[0];y+=v[1];}
  host.setMovement(x,y);
}
function clearMovement(){keys.clear();held.clear();movement();}
// Terminal visuals own a bounded presentation-only RAF. No call to host.advance.
let terminalFrame=null,terminalTime=null;
function stopTerminal(){
  if(terminalFrame!==null)cancelAnimationFrame(terminalFrame);
  terminalFrame=null;terminalTime=null;
}
function terminalAllowed(s){
  return s?.status==='defeat'&&!s.paused&&!document.hidden&&host.diagnostics().pausedReasons.length===0&&arena?.needsTerminalFrame();
}
function scheduleTerminal(s){
  if(!terminalAllowed(s)){stopTerminal();return;}
  if(terminalFrame===null)terminalFrame=requestAnimationFrame(terminalLoop);
}
function terminalLoop(now){
  terminalFrame=null;
  const s=host.snapshot();
  if(!terminalAllowed(s)){stopTerminal();return;}
  try{
    if(terminalTime!==null&&arena.advanceTerminal((now-terminalTime)/1000)){
      const t=JSON.parse($('telemetry').textContent);
      if(t.runId===s.runId&&t.tick===s.tick){t.visual=arena.diagnostics();$('telemetry').textContent=JSON.stringify(t,null,2);}
    }
    terminalTime=now;scheduleTerminal(s);
  }catch(error){stopTerminal();$('arena-status').textContent='Terminal presentation stopped: '+error.message;console.error(error);}
}
const planSelect=$('investment-plan'),elementSelect=$('investment-element');
function renderInvestment(s){
  const p=host.diagnostics().investment;
  if(s){setProperty(planSelect,'value',p?'technique':'off');setProperty(elementSelect,'value',p?.element??'');}
  setProperty(planSelect,'disabled',!!s);
  setProperty(elementSelect,'disabled',!!s||planSelect.value==='off');
  setProperty($('investment-stop'),'hidden',!p||s?.status!=='running');
  setText($('investment-status'),s?.status==='defeat'?'Run ended. Retry defaults to manual.':p?'Technique active · '+(p.element??'manual element'):s?'Manual spending for this run.':'Manual spending unless you select a plan before starting.');
}
planSelect.onchange=()=>{if(planSelect.value==='off')elementSelect.value='';renderInvestment(host.snapshot());};
$('investment-stop').onclick=()=>{const s=host.snapshot();if(s)host.stopInvestment(s.runId);};
const host=createRunHost({
  onStep(s,events){
    report.consume(s,events);
    sound.consume(s,events);arena?.step(s,events);hud.consume(s,events);result.consume(s,events);
    for(const e of events){
      if(e.kind==='contact'&&e.hpDamage>0){if(e.sourceId===0)outgoing++;if(e.targetId===0)incoming++;}
      if(e.kind==='ingress'&&e.state==='active')admitted++;
      if(e.kind==='elementDamage')secondary+=e.hpDamage;
      if(e.kind==='signatureDamage')signatureDamage+=e.hpDamage;
      if(e.kind==='signatureReleased')signatureReleases++;
      if(e.kind==='contact'&&e.guardMitigation>0)guardHits++;
      if(e.kind==='contact'&&e.earthMitigation>0)wardHits++;
      if(e.kind==='skillPurchased'){purchases++;$('skill-feedback').textContent=BRIDGEBOUND_SKILLS[e.skillId].name+' learned.';}
    }
  },
  onState(s){
    if((s?.runId??null)!==reportRun){
      reportRun=s?.runId??null;report.reset(s);$('report-notes').value='';
      initialInvestment=host.diagnostics().investment;
    }
    setProperty($('report-export'),'disabled',!s||host.diagnostics().faulted);
    setProperty($('art-choices'),'hidden',!!s);setProperty($('motion-choices'),'hidden',!!s);
    sound.setRun(s);renderSound();arena?.render(s);hud.render(s);result.render(s);renderGuide(s);updateSkills(s);updateElements(s);updateSignature(s);renderInvestment(s);
    setProperty($('start'),'disabled',!!s);setProperty($('pause'),'disabled',!s||s.status!=='running');setProperty($('restart'),'disabled',!s);
    setText($('state'),s?s.status+(s.paused?' / paused':''):'Not started');
    renderQualityStatus();
    setText($('dropped-time'),host.diagnostics().droppedSeconds.toFixed(2)+' s');
    $('telemetry').textContent=s?JSON.stringify({runId:s.runId,tick:s.tick,hp:s.player.hp,xp:s.xp,kills:s.kills,position:s.player.position,creatures:s.creatures.map(c=>({id:c.id,state:c.state})),outgoing,incoming,admitted,purchases,element:s.element,attunementAvailable:s.attunementAvailable,secondary,guardHits,wardHits,signature:s.signature,signatureDamage,signatureReleases,availableSkillPoints:s.availableSkillPoints,skills:s.skills.map(n=>({id:n.id,owned:n.owned})),cursor:host.diagnostics().cursor,investment:host.diagnostics().investment,balanceProfile:s.balanceProfile??'baseline',guidance:guide,audio:sound.diagnostics(),visual:arena?.diagnostics()??null,hud:hud.diagnostics(),result:result.diagnostics()},null,2):'';
    scheduleTerminal(s);
  },
  onError(error){$('report-export').disabled=true;stopTerminal();sound.setRun(null);renderSound();$('state').textContent='Simulation stopped: '+error.message;hud.render(host.snapshot());$('pause').disabled=true;}
});
function fresh(){
  clearMovement();outgoing=incoming=admitted=purchases=secondary=guardHits=wardHits=signatureDamage=signatureReleases=0;manualPaused=false;$('skill-feedback').textContent='Earn XP through combat to unlock skills.';
  $('pause').textContent='Pause';$('auto').checked=true;
  const investment=planSelect.value==='technique'?{plan:'technique',element:elementSelect.value||null}:null;
  // Every new run requires fresh opt-in; subsequent retry/restart is manual.
  planSelect.value='off';elementSelect.value='';host.start(0,{investment});
}
renderGuide(null);updateSkills(null);updateElements(null);renderInvestment(null);
$('start').onclick=fresh;
$('restart').onclick=()=>{if(confirm('Discard this diagnostic run and restart?')){host.end();planSelect.value='off';elementSelect.value='';fresh();}};
$('result-retry').onclick=()=>{if(result.diagnostics()?.runId===host.snapshot()?.runId&&host.snapshot()?.status==='defeat'){host.end();planSelect.value='off';elementSelect.value='';fresh();}};
$('pause').onclick=()=>{
  manualPaused=!manualPaused;clearMovement();host.setPause('manual',manualPaused);
  $('pause').textContent=manualPaused?'Resume':'Pause';
};
$('auto').onchange=()=>host.setAutoEngage($('auto').checked);
for(const button of document.querySelectorAll('[data-move]')){
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);held.set(e.pointerId,button.dataset.move.split(',').map(Number));movement();});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,e=>{held.delete(e.pointerId);movement();});
}
window.addEventListener('keydown',e=>{if(Object.hasOwn(vectors,e.key)&&!e.target?.isContentEditable&&!/^(INPUT|BUTTON|TEXTAREA|SELECT)$/.test(e.target?.tagName??'')){e.preventDefault();keys.add(e.key);movement();}});
window.addEventListener('keyup',e=>{if(keys.delete(e.key))movement();});
window.addEventListener('blur',()=>{clearMovement();host.setPause('blur',true);});
window.addEventListener('focus',()=>host.setPause('blur',false));
document.addEventListener('visibilitychange',()=>{clearMovement();host.setPause('hidden',document.hidden);});
window.addEventListener('pagehide',event=>{clearMovement();host.setPause('hidden',true);if(!event.persisted){stopTerminal();sound.dispose();arena?.dispose();arena=null;host.dispose();}});
window.addEventListener('pageshow',()=>host.setPause('hidden',document.hidden));
