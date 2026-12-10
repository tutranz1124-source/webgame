import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePlayerPresentation,handFloorClearance} from './creature-presentation.mjs';
import {sampleAnimationDirector} from './animation/director.mjs';
import {ellipsoidFloorLift} from './organ-clearance.mjs';
const direct=['acidTrail','parasiteSeeds','chitinBlades','toxicGlands','bioelectricHorn'];
const windows={acidTrail:.3,parasiteSeeds:.3,toxicGlands:.35,bioelectricHorn:.24,slobber:.3,shock:.3,handshake:.3,spit:.3};
const builds=[...direct.map(omitted=>direct.filter(w=>w!==omitted)),
 ['slobber','acidTrail','bioelectricHorn','chitinBlades'],
 ['shock','parasiteSeeds','toxicGlands','chitinBlades'],
 ['handshake','acidTrail','parasiteSeeds','bioelectricHorn'],
 ['spit','toxicGlands','chitinBlades','bioelectricHorn']];
const near=(a,b)=>Math.abs(a-b)<1e-8;
function finitePose(p){
 assert.ok([p.body.y,p.body.pitch,p.body.roll,...p.body.scale,...p.attack.core,...p.attack.jaw,...p.attack.gland.scale,...p.attack.gut.scale].every(Number.isFinite));
 assert.ok(p.attack.core.every(v=>v>0)&&p.body.scale.every(v=>v>0));
 assert.deepEqual(p.arms.map(a=>a.start),[[-9,25,1],[9,25,1]]);
 for(const arm of p.arms){
  assert.ok([...arm.start,...arm.middle,...arm.end,arm.handRadius].every(Number.isFinite));
  assert.ok(handFloorClearance(arm,p.body).lift<1e-8);
 }
 for(const tether of Object.values(p.attachment.tethers))assert.ok(tether.points.flat().every(Number.isFinite));
 assert.deepEqual(p.attachment.tethers.gland.points[2],p.glandPosition);
 assert.deepEqual(p.attachment.tethers.gut.points[2],p.fusion.center);
 if(p.attack.gland.visible&&p.attack.gland.attachment==='dominant-hand'){
  assert.ok(ellipsoidFloorLift(p.glandPosition,p.attack.gland.scale,p.body).bottom>=-1e-8);
  assert.ok(p.glandPosition.every((v,i)=>near(v,p.arms[1].end[i]+(i===1?p.arms[1].handRadius*.85:0))));
 }
}
test('nine legal four-slot mixed builds retain finite pose, clearance, receipt identity and growth through movement',()=>{
 let samples=0;
 for(const build of builds){
  let state=null,dirState=null;
  for(let i=0;i<=120;i++){
   const time=2+i/60,cycle=Math.floor(i/30),age=(i%30)/60;
   const rank=i<40?1:i<80?3:5;
   const progression={level:rank,...Object.fromEntries(build.map(w=>[w,rank]))};
   const attacks=build.filter(w=>w!=='chitinBlades').map((weapon,j)=>({
    id:cycle*10+j+1,weapon,releasedAt:time-age,heading:(j+1)*Math.PI/2,
    phase:age===0?'active':age<windows[weapon]?'follow-through':'recovery',
    progress:age===0?0:age<windows[weapon]?age/windows[weapon]:0
   }));
   const receipts=build.includes('chitinBlades')&&i%30===0?[{id:cycle+1,bladeId:1,targetId:90+cycle,born:time,x:140,y:150,hpDamage:cycle%2?5:0}]:[];
   const frame={time,heading:Math.sin(i/11)*Math.PI,progression,dt:1/60,bounce:-3.5+Math.sin(i/8)*2,gaitRoll:Math.sin(i/7)*.12,gait:{moving:true,swing:Math.sin(i/5)},animation:{attacks},...(build.includes('chitinBlades')?{chitinResponse:{receipts}}:{})};
   const p=samplePlayerPresentation(state,frame);
   const d=sampleAnimationDirector(dirState,{...frame,attacks});
   finitePose(p);assert.deepEqual(p.animation.cues,d.pose.cues);assert.deepEqual(p.animation.attacks,d.pose.attacks);
   assert.ok(p.combatStyle.stance.brace>=0&&p.combatStyle.stance.brace<=1&&Math.abs(p.combatStyle.stance.weightShift)<=.65);
   for(const w of direct.filter(w=>w!=='chitinBlades'))assert.equal(Object.hasOwn(p.animation.cues,w+'Release'),build.includes(w));
   assert.equal(p.animation.cues.chitinBladesRelease,undefined);
   if(receipts.length)assert.equal(p.chitinResponse.contacts[0].id,receipts[0].id);
   if(i===41||i===81)assert.ok(p.mutationGrowth.weight>0);
   if(i%20===0){
    const q=samplePlayerPresentation(p.state,{...frame,animation:{attacks:[],paused:true},...(frame.chitinResponse?{chitinResponse:{receipts:[],paused:true}}:{})});
    assert.deepEqual(q.animation.cues,p.animation.cues);assert.deepEqual(q.secondary,p.secondary);finitePose(q);
    const reduced=samplePlayerPresentation(p.state,{...frame,reduced:true});
    assert.ok(Object.entries(reduced.animation.cues).filter(([k])=>k.endsWith('Release')).every(([,v])=>v===0));
    assert.equal(reduced.mutationGrowth.weight,0);if(reduced.chitinResponse)assert.equal(reduced.chitinResponse.weight,0);
   }
   state=p.state;dirState=d.state;samples++;
  }
  const final=samplePlayerPresentation(state,{time:4,progression:{level:5,...Object.fromEntries(build.map(w=>[w,5]))},runPhase:'victory',runOutcome:'victory',dt:0,animation:{attacks:[]}});
  assert.equal(final.animation.attacks.length,0);assert.equal(final.mutationGrowth.weight,0);
 }
 assert.equal(samples,1089);
});
