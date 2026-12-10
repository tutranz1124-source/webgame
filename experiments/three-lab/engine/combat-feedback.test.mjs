import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombatFeedback,impactColor} from './combat-feedback.mjs';
const event=(id,patch={})=>({id,born:1,target:7,x:20,y:30,dx:1,dy:0,amount:9,dead:false,kind:'slap',creature:'enemy',...patch});
test('one immutable authoritative batch feeds all consumers without duplicate receipts',()=>{
 const f=createCombatFeedback(),a=Object.freeze(event(3)),b=Object.freeze(event(1)),input=Object.freeze([a,b,a]);
 const r=f.consume(input,1);assert.deepEqual(r.events,[a,b]);assert.equal(r.events[0],a);assert.equal(r.cue,'slap');assert.equal(f.consume([b,a],1).events.length,0);assert.equal(f.diagnostics().duplicates,3);
});
test('unknown kinds are neutral cosmetics and never drop valid death receipts',()=>{
 const f=createCombatFeedback(),e=event(1,{kind:'new-recipe',dead:true});const r=f.consume([e],1);assert.equal(r.events[0],e);assert.equal(r.cue,'hit');assert.equal(impactColor(e),impactColor(event(2,{kind:'contact'})));assert.equal(f.diagnostics().unknown,1);
});
test('invalid receipts do not advance the run watermark',()=>{
 const f=createCombatFeedback();const r=f.consume([event(100,{x:NaN}),event(101,{born:2}),event(102,{amount:0}),event(1)],1);assert.equal(r.events.length,1);assert.equal(f.diagnostics().invalid,3);assert.equal(f.diagnostics().watermark,1);
});
test('single audio priority protects player hurt, then kill, gold, and hit',()=>{
 const f=createCombatFeedback();assert.equal(f.consume([event(1),event(2,{target:-1,kind:'hostile'})],1,{killed:true,collected:true}).cue,'hurt');assert.equal(f.consume([event(3)],1,{killed:true,collected:true}).cue,'kill');assert.equal(f.consume([event(4)],1,{collected:true}).cue,'gold');assert.equal(f.consume([event(5,{kind:'contact'})],1).cue,'hit');assert.equal(f.consume([],1).cue,null);
});
test('camera uses only real nonfatal player hurt and has bounded world offset',()=>{
 const f=createCombatFeedback();f.consume([event(1)],1);assert.deepEqual(f.cameraOffset(1.09,{enabled:true}),{x:0,z:0});f.consume([event(2,{target:-1,amount:100,dx:3,dy:4})],1);const p=f.cameraOffset(1.09,{enabled:true});assert.ok(Math.abs(Math.hypot(p.x,p.z)-2.4)<1e-8);assert.ok(p.x>0&&p.z>0);assert.deepEqual(f.cameraOffset(1.2,{enabled:true}),{x:0,z:0});
});
test('reduced motion, pause, terminal, disabled camera and context reset discard old impulses',()=>{
 for(const options of [{reduced:true},{paused:true},{terminal:true},{enabled:false}]){
  const f=createCombatFeedback();f.consume([event(1,{target:-1})],1);assert.deepEqual(f.cameraOffset(1.08,{enabled:true,...options}),{x:0,z:0});assert.deepEqual(f.cameraOffset(1.09,{enabled:true}),{x:0,z:0});
 }
 const f=createCombatFeedback();f.consume([event(1,{target:-1})],1);f.clearCamera();assert.deepEqual(f.cameraOffset(1.08,{enabled:true}),{x:0,z:0});
});
test('fatal player hit does not leave camera motion; reset accepts next run ids',()=>{
 const f=createCombatFeedback();f.consume([event(8,{target:-1}),event(9,{target:-1,dead:true})],1);assert.deepEqual(f.cameraOffset(1.09,{enabled:true}),{x:0,z:0});f.reset();assert.equal(f.consume([event(1)],1).events.length,1);assert.equal(f.diagnostics().watermark,1);
});
test('impact palette distinguishes real kinds and player hurt without per-event materials',()=>{
 const colors=['spit','slap','bubble','electric','blast'].map(kind=>impactColor(event(1,{kind})));assert.equal(new Set(colors).size,colors.length);assert.equal(impactColor(event(1,{target:-1,kind:'electric'})),0xff9385);assert.equal(impactColor(event(1,{kind:'__proto__'})),0xd4bf8a);
});
