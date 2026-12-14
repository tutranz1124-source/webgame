import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';
import {replayGuardianRig} from './bridgebound-guardian-rig-replay.mjs';
const box=new THREE.Box3(),v=new THREE.Vector3();
function floor(m,stats){m.root.updateMatrixWorld(true);box.setFromObject(m.root,true);assert.ok(box.min.y>=-1e-5);m.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);assert.ok([v.x,v.y,v.z].every(Number.isFinite)&&v.y>=-1e-5);stats.vertices++;}});}
test('actual patterned Guardian ingress, locked attack geometry, receipt-joined terminal corpse and defeat exclusion',()=>{
 const stats={frames:0,ingress:0,active:0,heavy:0,quick:0,contacts:0,reactions:0,victories:0,defeats:0,deathFrames:0,vertices:0,lateVictories:0};
 for(const reduced of [false,true])for(const [seed,profile] of [0,1,2].flatMap(seed=>[[seed,'guardianPatternPractice'],[seed,'guardianPatternTrial']])){
  const m=createBridgeboundStoneback(THREE);let terminal=false;
  try{replayGuardianRig({seed,profile,reduced},x=>{
   const {guardian:g,snapshot:s,out,victory,corpse}=x;stats.frames++;
   if(s.status==='running'&&g){const ingress=out.ingress.find(r=>r.actorId===g.id),active=out.active.find(r=>r.actorId===g.id);
    if(ingress){assert.equal(g.targetable,false);assert.ok(m.updateIngress(ingress,s.bounds[ingress.anchor<3?'minZ':'maxZ']));stats.ingress++;}
    if(active){assert.ok(m.updateReaction(active.pose,active.stance,active.reaction));assert.deepEqual(m.root.position.toArray(),active.pose.root);floor(m,stats);stats.active++;stats.reactions+=Number(!!active.reaction);
     if(g.attack){assert.equal(active.pose.guardianPattern,g.attack.guardianPattern);assert.equal(active.pose.attackId,g.attack.id);assert.equal(active.pose.yaw,Math.atan2(g.attack.heading.x,g.attack.heading.y));stats[g.attack.guardianPattern]++;stats.contacts+=Number(g.attack.phase==='contact');}
    }
   }
   if(s.status==='victory'){assert.ok(victory&&corpse);assert.equal(corpse.eventId,victory.causeEventId);assert.equal(corpse.terminalEventId,victory.killEventId);stats.victories++;stats.lateVictories+=Number(profile==='guardianPatternTrial');
    const frozen=JSON.stringify(s);for(let age=0;age<=84;age++){const d=x.sampleDeath(corpse,age);assert.ok(m.updateDeath(d));if(age===84){assert.equal(m.root.visible,false);continue;}assert.equal(m.root.visible,true);assert.equal(m.root.position.x,corpse.position.x);assert.equal(m.root.position.z,corpse.position.y);floor(m,stats);assert.ok(Math.abs(box.min.y)<1e-5);m.root.traverse(o=>{if(o.isMesh){assert.equal(o.material.opacity,1-d.deathFade);assert.equal(o.material.depthWrite,d.deathFade===0);}});stats.deathFrames++;}
    assert.equal(x.sampleSalute(victory,46).salute,reduced?0:1);assert.equal(x.sampleSalute(victory,88).finished,true);assert.equal(JSON.stringify(s),frozen);terminal=true;
   }else {assert.equal(victory,null);if(s.status==='defeat'){assert.ok(g&&g.hp>0);assert.ok(!out.captured.some(c=>c.actorId===g.id));stats.defeats++;terminal=true;}}
  });assert.ok(terminal);}finally{m.dispose();}
 }
 assert.equal(stats.victories+stats.defeats,12);for(const k of ['ingress','active','heavy','quick','contacts','victories','defeats','lateVictories','vertices'])assert.ok(stats[k]>0,k);assert.equal(stats.deathFrames,stats.victories*84);
 console.log('G15_C_GUARDIAN_RIG '+JSON.stringify(stats));
});
