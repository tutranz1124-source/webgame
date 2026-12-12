import {createRunHost} from './run-host.mjs';
import {createArenaReview} from './arena-review.mjs';
import {BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
const $=id=>document.getElementById(id);
let outgoing=0,incoming=0,admitted=0,manualPaused=false;
let arena=null;
try{arena=createArenaReview($('arena-review'),BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS);$('arena-status').textContent='Live warrior and stone bridge · enemy markers only';}
catch(error){$('arena-status').textContent='WebGL unavailable; authoritative telemetry remains available.';console.warn(error);}
const keys=new Set(),held=new Map();
const vectors={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
function movement(){
  let x=0,y=0;
  for(const k of keys){x+=vectors[k][0];y+=vectors[k][1];}
  for(const v of held.values()){x+=v[0];y+=v[1];}
  host.setMovement(x,y);
}
function clearMovement(){keys.clear();held.clear();movement();}
const host=createRunHost({
  onStep(s,events){
    arena?.step(s,events);
    for(const e of events){
      if(e.kind==='contact'&&e.hpDamage>0){if(e.sourceId===0)outgoing++;if(e.targetId===0)incoming++;}
      if(e.kind==='ingress'&&e.state==='active')admitted++;
    }
  },
  onState(s){
    arena?.render(s);
    $('start').disabled=!!s;$('pause').disabled=!s||s.status!=='running';$('restart').disabled=!s;
    $('state').textContent=s?s.status+(s.paused?' / paused':''):'Not started';
    $('telemetry').textContent=s?JSON.stringify({runId:s.runId,tick:s.tick,hp:s.player.hp,xp:s.xp,kills:s.kills,position:s.player.position,creatures:s.creatures.map(c=>({id:c.id,state:c.state})),outgoing,incoming,admitted,cursor:host.diagnostics().cursor,visual:arena?.diagnostics()??null},null,2):'';
  },
  onError(error){$('state').textContent='Simulation stopped: '+error.message;$('pause').disabled=true;}
});
function fresh(){
  clearMovement();outgoing=incoming=admitted=0;manualPaused=false;
  $('pause').textContent='Pause';$('auto').checked=true;
  host.start(0);
}
$('start').onclick=fresh;
$('restart').onclick=()=>{if(confirm('Discard this diagnostic run and restart?')){host.end();fresh();}};
$('pause').onclick=()=>{
  manualPaused=!manualPaused;clearMovement();host.setPause('manual',manualPaused);
  $('pause').textContent=manualPaused?'Resume':'Pause';
};
$('auto').onchange=()=>host.setAutoEngage($('auto').checked);
for(const button of document.querySelectorAll('[data-move]')){
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);held.set(e.pointerId,button.dataset.move.split(',').map(Number));movement();});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,e=>{held.delete(e.pointerId);movement();});
}
window.addEventListener('keydown',e=>{if(vectors[e.key]&&!/INPUT|BUTTON|TEXTAREA/.test(e.target.tagName)){e.preventDefault();keys.add(e.key);movement();}});
window.addEventListener('keyup',e=>{if(keys.delete(e.key))movement();});
window.addEventListener('blur',()=>{clearMovement();host.setPause('blur',true);});
window.addEventListener('focus',()=>host.setPause('blur',false));
document.addEventListener('visibilitychange',()=>{clearMovement();host.setPause('hidden',document.hidden);});
window.addEventListener('pagehide',event=>{clearMovement();host.setPause('hidden',true);if(!event.persisted){arena?.dispose();arena=null;host.dispose();}});
window.addEventListener('pageshow',()=>host.setPause('hidden',document.hidden));
