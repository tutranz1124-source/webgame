import test from 'node:test';
import assert from 'node:assert/strict';
import {deathStyle,deathPose,deathEvents,corpseEvictions,MAX_CORPSES,DEATH_LIFE} from './death.mjs';
const e={id:1,born:1,target:4,dead:true,creature:'enemy',kind:'slap',dx:1,dy:0};
test('actual cause and elite priority choose distinct styles',()=>{assert.equal(deathStyle(e),'launch');assert.equal(deathStyle({...e,kind:'spit'}),'melt');assert.equal(deathStyle({...e,kind:'bubble'}),'burst');assert.equal(deathStyle({...e,kind:'electric'}),'shock');assert.equal(deathStyle({...e,kind:'contact'}),'collapse');assert.equal(deathStyle({...e,creature:'reject'}),'heavy');});
test('poses are finite, deterministic and expire to zero',()=>{for(const kind of ['spit','bubble','electric','slap','contact'])for(const creature of ['enemy','reject']){const event={...e,kind,creature},life=DEATH_LIFE[deathStyle(event)];for(let i=0;i<=100;i++){const t=1+life*i/100,p=deathPose(event,t);assert.ok(Object.values(p).filter(v=>typeof v==='number').every(Number.isFinite));assert.ok(p.sx>=0&&p.sy>=0&&p.sz>=0&&p.y>=0);assert.deepEqual(p,deathPose(event,t));}const p=deathPose(event,1+life);assert.equal(p.done,true);assert.equal(p.sx,0);}});
test('launch follows impact direction; non-launch stays local',()=>{const p=deathPose(e,1.3);assert.ok(p.x>0&&p.y>0);assert.equal(p.z,0);assert.equal(deathPose({...e,kind:'spit'},1.3).x,0);});
test('only actual enemy deaths are retained, not hits or player defeat',()=>{assert.deepEqual(deathEvents([e,{...e,dead:false},{...e,target:-1}]),[e]);});
test('bounded corpse eviction is FIFO and does not alter source',()=>{const a=Array.from({length:MAX_CORPSES+5},(_,target)=>({target}));assert.deepEqual(corpseEvictions(a),[0,1,2,3,4]);assert.equal(a.length,MAX_CORPSES+5);assert.deepEqual(corpseEvictions(a.slice(0,2)),[]);});

test('species collapse follows continuous local fatal direction without changing lifetime',()=>{
 const event={...e,kind:'spit'};
 for(const visualKind of ['biter','intern','swarm','armored','toxic','support','reject','professor']){
  const opts={visualKind,heading:0};
  const left=deathPose({...event,dx:-1,dy:0},1.3,opts),right=deathPose(event,1.3,opts);
  assert.ok(left.roll<0&&right.roll>0);
  assert.ok(Math.abs(left.roll+right.roll)<1e-10);
  const front=deathPose({...event,dx:0,dy:1},1.3,opts),back=deathPose({...event,dx:0,dy:-1},1.3,opts);
  assert.ok(front.pitch>back.pitch&&front.roll===0&&back.roll===0);
  const nearA=deathPose({...event,dx:-.00001,dy:1},1.3,opts),nearB=deathPose({...event,dx:.00001,dy:1},1.3,opts);
  assert.ok(Math.abs(nearA.roll-nearB.roll)<.00001);
  const end=deathPose(event,1+DEATH_LIFE.melt,opts);
  assert.ok(end.done&&end.sx===0&&end.sy===0&&end.sz===0);
 }
});
test('directional bias is bounded and rotates with captured heading',()=>{
 const event={...e,kind:'spit'},opts={visualKind:'armored',heading:0};
 const a=deathPose(event,1.3,opts),b=deathPose({...event,dx:10000},1.3,opts);
 assert.deepEqual(a,b);
 const rotated=deathPose(event,1.3,{...opts,heading:Math.PI/2});
 assert.ok(Math.abs(rotated.roll)<1e-10&&rotated.pitch>a.pitch);
 assert.deepEqual(deathPose({...event,dead:false},1.3,opts),deathPose({...event,dead:false},1.3));
});
