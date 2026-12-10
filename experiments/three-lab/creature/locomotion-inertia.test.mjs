import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleLocomotionInertia as sample} from './animation/locomotion-inertia.mjs';
const frame=(time,x=100,y=100,heading=0,extra={})=>({time,heading,gait:{x,y,t:time,moving:true},...extra});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('actual forward, backward, lateral displacement and facing wrap produce mirrored local lean',()=>{
 const a=sample(null,frame(1));
 const f=sample(a.state,frame(1.05,100,106)),b=sample(a.state,frame(1.05,100,94));
 const r=sample(a.state,frame(1.05,106,100)),l=sample(a.state,frame(1.05,94,100));
 assert.ok(f.pose.pitch>0&&r.pose.roll<0);near(f.pose.pitch,-b.pose.pitch);near(r.pose.roll,-l.pose.roll);
 near(f.pose.roll,0);near(r.pose.pitch,0);
 const rotated=sample(a.state,frame(1.05,106,100,Math.PI/2));near(rotated.pose.pitch,f.pose.pitch);near(rotated.pose.roll,0);
 const wrap=sample(a.state,frame(1.05,100,106,2*Math.PI));near(wrap.pose.pitch,f.pose.pitch);near(wrap.pose.roll,0);
});
test('constant displacement speed is step-subdivision invariant, stop settles without synthetic movement',()=>{
 const a=sample(null,frame(1)),b=sample(a.state,frame(1.1,100,112));
 let s=a.state;
 for(let i=1;i<=10;i++)s=sample(s,frame(1+i*.01,100,100+i*1.2)).state;
 near(s.pitch,b.pose.pitch);near(s.roll,b.pose.roll);
 const stopped=sample(b.state,frame(1.15,100,112,0,{gait:{x:100,y:112,t:1.15,moving:false}}));
 assert.ok(stopped.pose.pitch>0&&stopped.pose.pitch<b.pose.pitch);
 s=stopped.state;
 for(let i=1;i<=100;i++){const t=1.15+i*.01;s=sample(s,frame(t,100,112,0,{gait:{x:100,y:112,t,moving:false}})).state;}
 assert.equal(s.pitch,0);assert.equal(s.roll,0);
});
test('same-time render frames, pause and resume preserve lean without catchup',()=>{
 const a=sample(null,frame(1)),b=sample(a.state,frame(1.05,106,100));
 assert.deepEqual(sample(b.state,frame(1.05,106,100,Math.PI)).pose,b.pose);
 const p=sample(b.state,frame(1.10,106,100,0,{paused:true}));
 assert.deepEqual(p.pose,b.pose);
 assert.deepEqual(sample(p.state,frame(1.15,106,100)).pose,b.pose);
 assert.deepEqual(sample(b.state,frame(1.05,120,100)).pose,{pitch:0,roll:0});
});
test('reset, teleport, rewind, gap, reduced and missing telemetry clear or rebase without false velocity',()=>{
 const a=sample(null,frame(1)),b=sample(a.state,frame(1.05,106,100));
 for(const v of [frame(1.06,107,100,0,{reset:true}),frame(1.06,300,300),frame(.5),frame(2),frame(1.06,107,100,0,{neutral:true})]){
  assert.deepEqual(sample(b.state,v).pose,{pitch:0,roll:0});
 }
 for(const v of [{time:1.06,gait:{moving:true},heading:0},frame(1.06,NaN),frame(1.06,106,100,NaN),frame(1.06,106,100,0,{gait:{x:106,y:100,t:1,moving:true}})]){
  const q=sample(b.state,v);assert.equal(q.state,null);assert.deepEqual(q.pose,{pitch:0,roll:0});
 }
});
test('rapid turn and movement sequence stays bounded across 360 samples, no lean from aim alone',()=>{
 let s=null,x=100,y=100;
 for(let i=0;i<360;i++){
  const h=i*.15;x+=2*Math.cos(h);y+=2*Math.sin(h);
  const p=sample(s,frame(1+i/60,x,y,h*2));s=p.state;
  assert.ok(Math.abs(p.pose.pitch)<=.045&&Math.abs(p.pose.roll)<=.065);
 }
 const a=sample(null,frame(1)),b=sample(a.state,frame(1.05,100,100,Math.PI));
 assert.deepEqual(b.pose,{pitch:0,roll:0});
});
