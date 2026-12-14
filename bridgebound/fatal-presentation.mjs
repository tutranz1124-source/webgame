// D-owned visual-only fatal lifecycle. Never retains a gameplay actor or advances core time.
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {captureBridgeboundDeaths,sampleBridgeboundDeath} from './owner-pins/three-lab/creature/animation/bridgebound-death.mjs';
import {createBridgeboundCrawler} from '../experiments/three-lab/creature/bridgebound-crawler-model.mjs';
import {createBridgeboundWarrior} from '../experiments/three-lab/creature/bridgebound-warrior-model.mjs';
import {createBridgeboundGauntletAttunement} from '../experiments/three-lab/creature/bridgebound-gauntlet-attunement.mjs';
const MAX_CORPSES=6,TERMINAL_TICKS=72;
export function createFatalPresentation(THREE,scene,{reduced=false,heroFatalFactory=null}={}){
 const rows=new Map(),v=new THREE.Vector3(),localTilt=new THREE.Quaternion(),euler=new THREE.Euler();
 let runId=null,tick=-1,terminalAge=0,terminal=false,disposed=false,captured=0,removed=0,evicted=0,heroCaptured=0,secondaryCaptured=0,lastEventId=0;
 function remove(id){const row=rows.get(id);if(!row)return;row.overlay?.dispose();row.model.dispose();rows.delete(id);removed++;}
 function reset(id=null){for(const key of [...rows.keys()])remove(key);runId=id;tick=-1;terminalAge=0;terminal=false;captured=removed=evicted=heroCaptured=secondaryCaptured=lastEventId=0;}
 function make(c){
   const hero=c.actorId===0,arsenal=hero&&c.pose.weaponId&&c.pose.weaponId!=='warGauntlets';if(arsenal&&typeof heroFatalFactory!=='function')throw Error('Missing weapon-specific fatal rig');const model=hero?(heroFatalFactory?heroFatalFactory(c.pose.weaponId??'warGauntlets'):createBridgeboundWarrior(THREE,mergeGeometries)):createBridgeboundCrawler(THREE,mergeGeometries);
   let overlay=null;
   try{if(hero&&!arsenal)overlay=createBridgeboundGauntletAttunement(THREE,mergeGeometries,model.root);
    model.root.name=hero?'bridgebound-fallen-warrior':'bridgebound-fallen-crawler';scene.add(model.root);
    return {c,model,overlay,artProfile:model.artProfile??'classic',palette:model.palette??'classic',age:-1,floor:null,finished:false,fade:0};
   }catch(error){overlay?.dispose();model.dispose();throw error;}
 }
 // Measure actual visible vertices, not the rotated world AABB of a prior AABB.
 function lowest(root){
   let y=Infinity;root.updateMatrixWorld(true);
   root.traverseVisible(o=>{if(!o.isMesh)return;const p=o.geometry?.attributes?.position;if(!p)return;
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);y=Math.min(y,v.y);}
   });
   if(!Number.isFinite(y))throw Error('No fatal mesh vertices');return y;
 }
 function apply(row,age){
   if(row.age===age)return;
   const q=sampleBridgeboundDeath(row.c,age,{reduced});if(!q)throw Error('Invalid fatal pose');
   if(!q.visible){remove(row.c.actorId);return;}
   const root=row.model.root;
   if(!row.model.update(q.frame))throw Error('Invalid fatal geometry');
   row.overlay?.setElement(q.frame.element??null);
   root.position.set(q.position.x,0,q.position.y);
   root.rotation.set(0,q.heading,0);root.quaternion.multiply(localTilt.setFromEuler(euler.set(q.tilt.pitch,0,q.tilt.roll,'XYZ')));
   const min=lowest(root),beforeY=root.matrixWorld.elements[13];
   root.position.y-=min;root.updateMatrixWorld(true);
   // Only the root's translation changes, so every vertex has the same world Y delta.
   row.floor=min+(root.matrixWorld.elements[13]-beforeY);
   row.age=age;row.finished=q.finished;row.fade=q.deathFade;
 }
 function sampleAll(){for(const row of [...rows.values()])apply(row,Math.min(row.c.actorId===0?72:60,tick-row.c.tick+terminalAge));}
 function step(previous,s,events,frames){
   if(disposed)return;
   if(runId!==s.runId)reset(s.runId);
   if(s.tick<=tick)return;
   if(terminal)throw Error('Fatal presentation advanced after terminal');
   tick=s.tick;terminal=s.status!=='running';
   sampleAll();
   for(const c of captureBridgeboundDeaths(previous,s,events,frames)){
     if(c.eventId<=lastEventId||rows.has(c.actorId))continue;
     lastEventId=c.eventId;
     if(c.actorId!==0){
       const corpses=[...rows.values()].filter(r=>r.c.actorId!==0);
       if(corpses.length>=MAX_CORPSES){remove(corpses[0].c.actorId);evicted++;}
     }
     const row=make(c);rows.set(c.actorId,row);captured++;if(c.actorId===0)heroCaptured++;if(c.cause==='elementDamage')secondaryCaptured++;
     apply(row,0);
   }
 }
 // Only the terminal presentation can use explicitly supplied elapsed time.
 // The caller owns scheduling and pauses. Clamp background/frame stalls.
 function advanceTerminal(seconds){
   if(disposed||!terminal||!Number.isFinite(seconds)||seconds<=0||!needsTerminalFrame())return false;
   terminalAge=Math.min(TERMINAL_TICKS,terminalAge+Math.min(seconds,.1)*60);sampleAll();return true;
 }
 function needsTerminalFrame(){return terminal&&[...rows.values()].some(r=>!r.finished);}
 function dispose(){if(disposed)return;reset();disposed=true;}
 function diagnostics(){return {runId,tick,captured,removed,evicted,heroCaptured,secondaryCaptured,visible:rows.size,terminalAge,needsTerminalFrame:needsTerminalFrame(),rows:[...rows.values()].map(r=>({actorId:r.c.actorId,weaponId:r.c.actorId===0?(r.c.pose.weaponId??'warGauntlets'):null,artProfile:r.artProfile,palette:r.palette,eventId:r.c.eventId,cause:r.c.cause,age:r.age,floor:r.floor,fade:r.fade,finished:r.finished}))};}
 function setHeroVisible(visible){const row=rows.get(0);if(row)row.model.root.visible=!!visible;}
 return {step,reset,dispose,advanceTerminal,needsTerminalFrame,diagnostics,setHeroVisible};
}
