// D-owned read-only HUD projection. No extra progression or combat calculations.
import {setProperty} from './render-quality.mjs';
export function deriveRunHud(s,rules){
 if(!s)return null;
 const threshold=rules.xpPerLevel;
 if(!Number.isSafeInteger(threshold)||threshold<=0)throw RangeError('Invalid XP threshold');
 const seconds=Math.floor(s.tick*rules.tickSeconds+1e-7);
 return {runId:s.runId,tick:s.tick,hp:s.player.hp,maxHp:s.player.maxHp,
   xp:s.xp,level:s.level,levelXp:s.xp%threshold,levelTarget:threshold,kills:s.kills,
   time:String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'),
   active:s.creatures.filter(a=>a.state==='active').length,
   ingress:s.creatures.filter(a=>['climb','crest','land','retract'].includes(a.state)).length};
}
export function createRunHud(document,rules){
 const $=id=>document.getElementById(id);
 let runId=null,cursor=0,feedback='No combat yet.',latest=null;
 function reset(id){runId=id;cursor=0;feedback='No combat yet.';latest=null;}
 function consume(s,events){
   if(s.runId!==runId)reset(s.runId);
   for(const e of events){
     if(e.runId!==runId||e.eventId<=cursor)continue;
     if(e.eventId!==cursor+1||e.tick!==s.tick)throw Error('HUD receipt stream discontinuity');
     cursor=e.eventId;
     switch(e.kind){
       case 'contact':
         if(e.result==='miss')feedback=e.sourceId===0?'Strike missed.':'Crawler attack missed.';
         else if(e.targetId===0)feedback='Damage received: '+e.hpDamage+(e.mitigatedDamage>0?' · '+e.mitigatedDamage+' blocked'+(e.earthMitigation>0?' · Earth ward':'')+(e.guardMitigation>0?' · Iron Guard':''):'');
         else if(e.sourceId===0)feedback=(e.windowId===1?'Follow-up':'Strike')+' · '+e.hpDamage+' damage';
         break;
       case 'elementSelected':feedback=e.element==='fire'?'Fire attuned.':'Earth attuned.';break;
       case 'elementDamage':feedback='Burn · '+e.hpDamage+' damage';break;
       case 'signatureCharged':feedback='Signature charge · '+e.charge+' / '+e.chargeRequired;break;
       case 'signatureReleased':feedback=e.element==='fire'?'Inferno Fist released.':'Seismic Fist released.';break;
       case 'signatureDamage':feedback=(e.element==='fire'?'Inferno Fist':'Seismic Fist')+' · '+e.hpDamage+' damage';break;
       case 'attackInterrupted':feedback='Crawler windup interrupted.';break;
       case 'kill':feedback='Creature defeated · +'+e.xp+' XP';break;
       case 'defeat':feedback='Defeated. Restart to begin a new run.';break;
     }
   }
 }
 function set(id,value){const node=$(id),str=String(value);if(node.textContent!==str)node.textContent=str;}
 function render(s){
   if((s?.runId??null)!==runId)reset(s?.runId??null);
   latest=deriveRunHud(s,rules);
   const h=latest;
   set('hud-hp',h?h.hp+' / '+h.maxHp:'—');set('hud-level',h?'Level '+h.level:'Level —');set('hud-xp',h?h.levelXp+' / '+h.levelTarget+' XP':'—');
   set('hud-time',h?.time??'—');set('hud-kills',h?.kills??'—');set('hud-active',h?.active??'—');set('hud-ingress',h?.ingress??'—');
   set('hud-feedback',feedback);
   setProperty($('hud-health'),'max',h?.maxHp??100);setProperty($('hud-health'),'value',h?.hp??0);
   setProperty($('hud-experience'),'max',h?.levelTarget??1);setProperty($('hud-experience'),'value',h?.levelXp??0);
 }
 return {consume,render,diagnostics:()=>latest?{...latest,cursor,feedback}:null};
}
