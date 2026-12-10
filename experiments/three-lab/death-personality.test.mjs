import test from 'node:test';
import assert from 'node:assert/strict';
import {deathPose,deathStyle,DEATH_LIFE,deathEvents,corpseEvictions,MAX_CORPSES} from './death.mjs';
const event=Object.freeze({id:7,born:2,target:10,dead:true,creature:'enemy',kind:'slap',dx:1,dy:0});
const kinds=['biter','intern','swarm','armored','toxic','support','reject','professor'];
const causes=['contact','spit','slap','bubble','electric','charge','blast','hostile'];
const options=(visualKind,heading=0)=>({visualKind,heading});
test('species options preserve actual cause, initial pose, lifetime and zero-scale expiry',()=>{
 for(const visualKind of kinds)for(const kind of causes){
  const e={...event,kind,creature:visualKind==='professor'||visualKind==='reject'?'reject':'enemy'};
  const life=DEATH_LIFE[deathStyle(e)],o=options(visualKind);
  assert.deepEqual(deathPose(e,e.born,o),deathPose(e,e.born));
  for(let i=0;i<=120;i++){
   const t=e.born+life*i/120,p=deathPose(e,t,o),base=deathPose(e,t);
   assert.equal(p.style,base.style);assert.equal(p.done,base.done);assert.equal(p.u,base.u);
   assert.ok(Object.values(p).filter(v=>typeof v==='number').every(Number.isFinite));
   assert.ok(p.sx>=0&&p.sy>=0&&p.sz>=0&&p.y>=0&&p.curl>=0&&p.curl<=1);
   assert.ok(Math.hypot(p.x,p.z)<=Math.hypot(base.x,base.z)+1e-9&&p.y<=base.y+1e-9);
   assert.deepEqual(p,deathPose(e,t,o));
  }
  const p=deathPose(e,e.born+life,o);assert.equal(p.done,true);assert.equal(p.sx,0);assert.equal(p.sy,0);assert.equal(p.sz,0);
 }
});
test('distinct captured species retain cause style but change collapse posture',()=>{
 const e={...event,creature:'reject',kind:'electric'},t=2.45;
 const boss=deathPose(e,t,options('professor')),elite=deathPose(e,t,options('reject'));
 assert.equal(boss.style,'heavy');assert.equal(elite.style,'heavy');assert.notDeepEqual(boss,elite);
 const a=deathPose(event,2.3,options('armored')),b=deathPose(event,2.3,options('biter'));
 assert.ok(a.y<b.y&&a.x<b.x);
 const toxic=deathPose({...event,kind:'contact'},2.35,options('toxic')),intern=deathPose({...event,kind:'contact'},2.35,options('intern'));
 assert.ok(toxic.sy<intern.sy&&toxic.sx>intern.sx);
});
test('actor-local fatal direction selects collapse side; no inferred boss from coarse receipt',()=>{
 const e={...event,creature:'reject',kind:'contact'},a=deathPose(e,2.5,options('professor',0)),b=deathPose(e,2.5,options('professor',Math.PI));
 assert.ok(a.roll>0&&b.roll<0);assert.ok(Math.abs(a.roll+b.roll)<1e-9);
 for(const o of [undefined,null,{},options('enemy'),options('unknown'),options('professor',NaN)])assert.deepEqual(deathPose(e,2.5,o),deathPose(e,2.5));
 assert.deepEqual(deathPose({...e,target:-1},2.5,options('professor')),deathPose({...e,target:-1},2.5));
 assert.deepEqual(deathPose({...e,dead:false},2.5,options('professor')),deathPose({...e,dead:false},2.5));
});
test('species deformation is continuous and bounded through two-stage collapse',()=>{
 for(const visualKind of kinds)for(const kind of causes){
  const e={...event,kind},life=DEATH_LIFE[deathStyle(e)];let prev=deathPose(e,2,options(visualKind));
  for(let i=1;i<=240;i++){
   const q=deathPose(e,2+life*i/240,options(visualKind));
   for(const k of ['sx','sy','sz','pitch','roll','curl'])assert.ok(Math.abs(q[k]-prev[k])<.12);
   assert.ok(Math.abs(q.pitch)<=1.5&&Math.abs(q.roll)<=2.5);prev=q;
  }
 }
});
test('corpse ownership and eviction remain independent of visual profile and input stays immutable',()=>{
 const before=JSON.stringify(event),opts=Object.freeze(options('toxic'));
 deathPose(event,2.3,opts);assert.equal(JSON.stringify(event),before);
 const list=Array.from({length:MAX_CORPSES+3},(_,i)=>({...event,target:i}));
 assert.deepEqual(deathEvents([...list,{...event,target:-1},{...event,dead:false}]),list);
 assert.deepEqual(corpseEvictions(list),[0,1,2]);assert.equal(list.length,MAX_CORPSES+3);
});
