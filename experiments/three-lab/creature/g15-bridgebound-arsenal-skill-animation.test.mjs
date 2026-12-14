import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleArsenalGripIntent as sample} from './animation/bridgebound-arsenal-pose.mjs';
const roster={claws:{id:'claws',attackId:'clawRake',windup:12,followThrough:9,duration:44,damage:16,reach:34,arcCos:.5,maxTargets:1},spear:{id:'spear',attackId:'spearThrust',windup:20,followThrough:12,duration:70,damage:22,reach:60,arcCos:.9,maxTargets:1}};
function make(id,age){
 const w=roster[id],startTick=100,tick=startTick+age,first=startTick+w.windup,second=first+w.followThrough+8,endTick=startTick+w.duration+24;
 const windowId=tick>first+w.followThrough?1:0,contactTick=windowId?second:first,phase=tick<contactTick?'windup':tick===contactTick?'contact':tick<=contactTick+w.followThrough?'followThrough':'recovery';
 const rules={damage:w.damage,reach:w.reach,arcCos:w.arcCos,maxTargets:1,duration:w.duration+24,secondDamage:id==='claws'?10:12,secondContact:second-startTick,guard:0,bleed:false,interrupt:false};
 return {mode:'bridgebound',version:1,status:'running',runId:'combo',tick,weaponId:id,weaponTrial:{progressionEnabled:true},player:{position:{x:100,y:100},attack:{id:1,weaponId:id,definitionId:w.attackId,hand:null,doubleStrike:false,element:null,counterLeadTicks:0,startTick,endTick,contactTick,windowId,heading:{x:0,y:1},phase,phaseStartTick:phase==='windup'?(windowId?first+w.followThrough+1:startTick):phase==='contact'?contactTick:phase==='followThrough'?contactTick+1:contactTick+w.followThrough+1,windows:[{windowId:0,tick:first,damage:w.damage,hand:null},{windowId:1,tick:second,damage:rules.secondDamage,hand:null}],weaponSkills:rules}}};
}
test('A30 two-contact windows have continuous guard transition and distinct contact poses',()=>{
 for(const id of Object.keys(roster)){
  const w=roster[id],contacts=[];let last=null;
  for(let age=0;age<w.duration+24;age++){
   const s=make(id,age),f=sample(s,roster,{skillChoreography:true});assert.ok(f);assert.equal(f.windowId,s.player.attack.windowId);assert.equal(f.contact,s.player.attack.phase==='contact');
   if(last?.windowId===0&&f.windowId===1)assert.deepEqual(f.targetSockets,last.targetSockets);
   if(f.contact)contacts.push(f);
   last=f;
  }
  assert.equal(contacts.length,2);assert.notDeepEqual(contacts[0].targetSockets,contacts[1].targetSockets);
  const s=make(id,w.windup);assert.equal(sample(s,roster),null);
  for(const patch of [{secondDamage:99},{duration:999},{secondContact:1},{guard:9}]){
   const bad=structuredClone(s);Object.assign(bad.player.attack.weaponSkills,patch);assert.equal(sample(bad,roster,{skillChoreography:true}),null);
  }
 }
});
