import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureController} from './controller.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
import {creatureFixture,fixtureFrames} from './visual-fixture.mjs';
import {socketFrame} from './sockets.mjs';

const base=Object.fromEntries(['eyeLeft','eyeRight','jaw'].map(k=>[k,socketFrame('player',k,[12,15,10],{inset:0}).position]));
test('40 deterministic fusion and terminal sequences retain finite clear poses',()=>{
 let sequences=0,frames=0,morphFrames=0;
 for(const name of ['shock-morph','slobber-morph','dual-morph','defeat','victory'])
 for(const pose of ['idle','windup','charge','recovery'])
 for(const reduced of [false,true]){
  const q={fixture:name,fixtureTime:'1.3',fixturePose:pose};
  const f=creatureFixture({get:k=>q[k]??null}),c=createCreatureController();let prev=null;sequences++;
  for(const s of fixtureFrames(f)){
   const v=samplePlayerPresentation(prev,{progression:s.progression,cues:s.cues,heading:0,time:s.time,dt:s.dt,reduced,defeated:s.defeated,runPhase:s.victory?'victory':undefined,runOutcome:s.victory?'victory':undefined});prev=v.state;
   const sync=c.sync(s.progression,s.time,{reduced}),scale=[12,15,10].map((x,i)=>x*v.attack.core[i]*sync.plan.body.scale[i]);
   const shift=(name,origin)=>{const a=base[name],b=socketFrame('player',name,scale,{inset:0,sculpt:sync.surface.sculpt}).position;return origin.map((x,i)=>x+b[i]-a[i]);};
   const bounds=[
    {id:'eye0',center:shift('eyeLeft',[-5,32,8+4.5*.30]),radius:5.5},
    {id:'eye1',center:shift('eyeRight',[5,28,9+3.5*.30]),radius:4.5},
    {id:'jaw',center:shift('jaw',[0,20,12]),radius:Math.max(...[7,3,3].map((x,i)=>x*v.attack.jaw[i]))},
    ...v.arms.map((a,i)=>({id:'hand'+i,center:a.end,radius:a.handRadius}))
   ];
   const r=c.pose({elapsed:s.time,coreScale:scale,weapon:v.death.active||v.terminal.active?{}:s.cues,reduced:reduced||v.death.active||v.terminal.active,attachment:v.attachment,fusion:v.fusion,shockProgress:v.fusion.progress,protectedBounds:bounds});frames++;
   assert.equal(r.clearance.unresolved.length,0,[name,pose,reduced,s.time,JSON.stringify(r.clearance.unresolved)].join(' '));
   if(r.organs.some(o=>o.shapeMorph))morphFrames++;
   for(const o of r.organs){
    assert.ok([...o.scale,...o.frame.position,...o.neck.positions,...o.neck.tip].every(Number.isFinite));
    assert.ok(o.externalShift>=0&&o.externalShift<=3+1e-9);
   }
  }
 }
 assert.equal(sequences,40);assert.equal(frames,1080);assert.ok(morphFrames>0);
});
