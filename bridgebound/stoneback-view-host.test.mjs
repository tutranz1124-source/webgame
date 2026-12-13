import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as sampleDeath} from '../experiments/three-lab/creature/animation/bridgebound-stoneback-presentation.mjs';
import {createStonebackViewHost} from './stoneback-view-host.mjs';
const options={eliteRules:BRIDGEBOUND_ELITE,ingressRules:BRIDGEBOUND_V1.ingress,anchors:BRIDGEBOUND_ANCHORS,neutralFeet:f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}))};
function fixture(){
 const live=new Map(),counts={created:0,disposed:0,active:0,ingress:0,death:0,reaction:0};
 const host=createStonebackViewHost({advance,sampleDeath,options,createView(id){
  assert.ok(!live.has(id));const row={id,kind:null};live.set(id,row);counts.created++;
  function update(kind,r){assert.equal(r.actorId,id);assert.equal(live.get(id),row);row.kind=kind;counts[kind]++;if(kind==='active'&&r.reaction)counts.reaction++;return true;}
  return {active:r=>update('active',r),ingress:r=>update('ingress',r),death:r=>update('death',r),dispose(){assert.equal(live.get(id),row);live.delete(id);counts.disposed++;}};
 }});
 return {host,live,counts};
}
test('actual A19/B20 tick stream drives bounded view allocation, transition, replay and cleanup',()=>{
 const sums={active:0,ingress:0,death:0,reaction:0,created:0,disposed:0,captured:0};
 const admittedSides={north:0,south:0};
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const id='d-heavy-'+seed+'-'+element,run=new BridgeboundRun(id,seed,'breach'),control=new BridgeboundRun(id,seed,'breach'),{host,live,counts}=fixture();
  host.step(run.snapshot(),[]);
  const ingressSides=new Map(),admitted=new Set();
  for(let i=0;i<24000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available);
   const input={purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:id,element}:undefined};
   const events=run.step(input),s=run.snapshot();
   assert.deepEqual(control.step(input),events);assert.deepEqual(control.snapshot(),s);
   const r=host.step(s,events);sums.captured+=r.captured.length;
   assert.equal(host.diagnostics().cursor,r.state.cursor);
   const expected=new Set([...r.active,...r.ingress,...r.deaths.filter(x=>x.visible)].map(x=>x.actorId));
   assert.deepEqual(new Set(live.keys()),expected);
   assert.ok(live.size<=s.creatures.filter(x=>x.species==='stoneback').length+4);
   for(const row of r.active)assert.equal(live.get(row.actorId).kind,'active');
   for(const row of r.ingress){
    assert.equal(live.get(row.actorId).kind,'ingress');
    const actor=s.creatures.find(a=>a.id===row.actorId);
    assert.ok(actor&&actor.state!=='active'&&!actor.targetable);
    const side=BRIDGEBOUND_ANCHORS[actor.anchor].edgeZ<600?'north':'south';
    ingressSides.set(row.actorId,side);
   }
   for(const row of r.active)if(!admitted.has(row.actorId)){
    const side=ingressSides.get(row.actorId);assert.ok(side,'actual ingress before admission');
    admitted.add(row.actorId);admittedSides[side]++;
   }
   for(const row of r.deaths.filter(x=>x.visible))assert.equal(live.get(row.actorId).kind,'death');
   const beforeReplay={...counts};host.step(s,events);assert.deepEqual(counts,beforeReplay);
   if(s.status==='defeat'){
    const frozen=run.snapshot();for(let j=0;j<15;j++)host.advanceTerminal(.1);
    assert.deepEqual(run.snapshot(),frozen);assert.equal(live.size,0);break;
   }
  }
  host.reset();assert.equal(live.size,0);
  host.step(new BridgeboundRun(id+'-retry',seed,'breach').snapshot(),[]);
  assert.equal(host.diagnostics().cursor,0);host.dispose();host.dispose();
  assert.equal(counts.created,counts.disposed);
  for(const k of Object.keys(counts))sums[k]+=counts[k];
 }
 for(const k of ['active','ingress','death','reaction','captured'])assert.ok(sums[k]>0,k);
 assert.equal(sums.created,sums.disposed);assert.ok(admittedSides.north>0&&admittedSides.south>0);
 console.log('G15_D_STONEBACK_HOST_A19',JSON.stringify({...sums,admittedSides}));
});
test('gap fails closed, reset starts fresh, terminal time cannot advance a running core',()=>{
 const {host,counts}=fixture(),run=new BridgeboundRun('gap',0,'breach');host.step(run.snapshot(),[]);
 assert.equal(host.advanceTerminal(.1),false);
 run.step({});const events=run.step({});
 assert.throws(()=>host.step(run.snapshot(),events),/continuity/);assert.equal(host.diagnostics().faulted,true);
 assert.throws(()=>host.step(run.snapshot(),[]),/unavailable/);
 host.reset();host.step(new BridgeboundRun('fresh').snapshot(),[]);assert.equal(host.diagnostics().cursor,0);
 host.dispose();assert.equal(counts.created,counts.disposed);
});
