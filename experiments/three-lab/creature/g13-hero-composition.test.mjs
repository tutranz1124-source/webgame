import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePlayerPresentation,handFloorClearance} from './creature-presentation.mjs';
import {ellipsoidFloorLift} from './organ-clearance.mjs';
import {gaitSample} from '../motion.mjs';
import {stepFeet} from '../ik.mjs';
const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
const empty=()=>({chitin:[],horn:[],impacts:[]});
const emptyLinks={contacts:[],casts:[]};
const pulse=(born,id,rank)=>{
 const targetId=100+id,impactId=id*2,attackId=20+id;
 return {chitin:[{id,bladeId:1,targetId,born,x:530,y:501,hpDamage:5,rank,bladeX:527,bladeY:501,bladeAngle:.2,impactId}],
 horn:[{id,attackId,rank,born,x:500,y:500,angle:0,length:290,halfWidth:22,targets:[{id:targetId+20,x:560,y:500,hpDamage:8,impactId:impactId+1}]}],
 impacts:[{id:impactId,born,target:targetId,x:530,y:501,amount:5,kind:'slap',creature:'enemy'},
 {id:impactId+1,born,target:targetId+20,x:560,y:500,amount:8,kind:'electric',creature:'enemy'}]};
};
const receipt=(id,at,from,to)=>({id,at,offerId:id,level:id+1,choice:'fixture',changes:[
 {id:'bioelectricHorn',from,to},{id:'chitinBlades',from,to}]});
const flags={localGrowth:true,directChoreography:true,heroWeightTransfer:true,anatomicalTransition:true,heroLocomotion:true};
const bounded=v=>Number.isFinite(v)&&v>=0&&v<=1;
function checkLiving(p){
 assert.ok([p.body.y,p.body.pitch,p.body.roll,...p.body.scale].every(Number.isFinite));
 for(const arm of p.arms)assert.ok(handFloorClearance(arm,p.body).bottom>=-1e-8);
 assert.ok(bounded(p.heroWeightTransfer.load));assert.ok(bounded(p.combatStyle.stance.brace));
 assert.ok(Math.abs(p.combatStyle.stance.weightShift)<=.65);
 for(const o of Object.values(p.localGrowth)){
  assert.ok(bounded(o.weight)&&bounded(o.surface));assert.ok(o.reveal.weights.every(bounded));
  assert.equal(o.rank,o.reveal.rank);assert.ok(o.reveal.weights.every((w,i)=>i===0||w<=o.reveal.weights[i-1]+1e-12));
  assert.ok(Math.abs(o.scale.reduce((a,b)=>a*b,1)-1)<1e-10);
 }
 assert.deepEqual(p.localGrowth.chitinBlades.scale,[1,1,1]);
 assert.equal(p.mutationGrowth,undefined);
}
test('all G13 hero layers compose during rank changes, historical contacts, casts and moving recovery',()=>{
 let state=null,control=null,gait=null,feet=null,x=500,rank=1,latest=0,lastCast=null,contacts=0,casts=0,peak=0,revealSeen=false;
 const receipts=[];
 for(let i=0;i<=90;i++){
  const time=i/60,moving=i>=25&&i<50,heading=moving?.3:0;
  if(moving)x+=.8;
  gait=gaitSample(gait,x,500,time,'player');
  let events=empty();
  if(i===6||i===12){
   const next=i===6?3:5;
   events=pulse(time,++latest,rank);lastCast=events.horn[0];
   receipts.push(receipt(latest,time,rank,next));rank=next;
  }
  const age=lastCast?time-lastCast.born:1;
  const attacks=age<.2?[{id:lastCast.attackId,weapon:'bioelectricHorn',releasedAt:lastCast.born,heading:Math.PI/2,
   phase:age===0?'active':'follow-through',progress:Math.min(1,age/.2)}]:[];
  const frame=freeze({time,dt:1/60,heading,gait,bounce:gait.lift*.45,gaitRoll:gait.swing*.03,
   progression:{level:latest+1,bioelectricHorn:rank,chitinBlades:rank,slobber:3},
   animation:{...flags,attacks,mutationReceipts:{latestId:latest,gap:false,receipts:receipts.slice()},pilotImpactLinks:events},
   chitinResponse:{receipts:events.chitin}});
  const p=samplePlayerPresentation(state,frame);
  const baseline=samplePlayerPresentation(control,{...frame,animation:{...frame.animation,heroWeightTransfer:false,heroLocomotion:false,anatomicalTransition:false,pilotImpactLinks:undefined}});
  state=p.state;control=baseline.state;checkLiving(p);
  assert.deepEqual(p.animation.attacks,baseline.animation.attacks);assert.deepEqual(p.animation.cues,baseline.animation.cues);
  assert.deepEqual(p.organMotion,baseline.organMotion);assert.deepEqual(p.chitinResponse,baseline.chitinResponse);
  assert.ok(ellipsoidFloorLift(p.glandPosition,p.attachment.glandScale,p.body).lift<1e-8);
  for(const id of ['bioelectricHorn','chitinBlades']){
   const {reveal,...rest}=p.localGrowth[id];assert.deepEqual(rest,baseline.localGrowth[id]);
  }
  if(events.chitin.length){
   assert.equal(p.pilotImpactLinks.contacts[0].rank,events.chitin[0].rank);
   assert.equal(p.pilotImpactLinks.contacts[0].target.status,'matched');
   assert.equal(p.pilotImpactLinks.casts[0].attackStatus,'matched');
   assert.equal(p.pilotImpactLinks.casts[0].targets[0].status,'matched');
   assert.equal(p.heroWeightTransfer.load,1);
   const again=samplePlayerPresentation(p.state,frame);
   assert.deepEqual(again.pilotImpactLinks,emptyLinks);
   assert.deepEqual(again.localGrowth,p.localGrowth);
  }
  contacts+=p.pilotImpactLinks.contacts.length;casts+=p.pilotImpactLinks.casts.length;
  peak=Math.max(peak,p.localGrowth.bioelectricHorn.weight);
  revealSeen||=p.localGrowth.bioelectricHorn.reveal.active;
  const previous=feet;
  feet=stepFeet(feet,{x,z:500,heading,scale:1,t:time,count:6,world:1000,stance:p.combatStyle.stance});
  if(previous&&i<25)assert.deepEqual(feet.feet,previous.feet);
 }
 assert.equal(contacts,2);assert.equal(casts,2);assert.ok(peak>.5);assert.ok(revealSeen);
});
test('combined hero layers consume muted events and return to neutral without replay',()=>{
 const base={time:1,dt:1/60,heading:0,gait:{x:500,y:500,t:1,phase:0,moving:false},progression:{level:1,bioelectricHorn:1,chitinBlades:1},
  animation:{...flags,attacks:[],mutationReceipts:{latestId:0,gap:false,receipts:[]},pilotImpactLinks:empty()},chitinResponse:{receipts:[]}};
 const a=samplePlayerPresentation(null,base);
 const events=pulse(1.01,1,1);
 const next={...base,time:1.01,gait:{...base.gait,t:1.01},progression:{...base.progression,level:2,bioelectricHorn:3,chitinBlades:3},
 animation:{...base.animation,mutationReceipts:{latestId:1,gap:false,receipts:[receipt(1,1.01,1,3)]},pilotImpactLinks:events},
 chitinResponse:{receipts:events.chitin}};
 for(const gate of [{reduced:true},{runPhase:'settlement'}]){
  const muted=samplePlayerPresentation(a.state,{...next,...gate});
  assert.deepEqual(muted.pilotImpactLinks,emptyLinks);assert.equal(muted.heroWeightTransfer.load,0);
  assert.equal(muted.animation.heroLocomotion.y,0);
  for(const o of Object.values(muted.localGrowth)){assert.equal(o.weight,0);assert.equal(o.reveal.active,false);}
  const resumed=samplePlayerPresentation(muted.state,{...next,time:1.02,gait:{...next.gait,t:1.02}});
  assert.deepEqual(resumed.pilotImpactLinks,emptyLinks);
  assert.equal(resumed.chitinResponse.weight,0);
  for(const o of Object.values(resumed.localGrowth)){assert.equal(o.weight,0);assert.equal(o.reveal.active,false);}
 }
});
