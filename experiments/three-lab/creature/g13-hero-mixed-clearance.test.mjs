import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureController} from './controller.mjs';
import {socketFrame} from './sockets.mjs';

const forms=['classic','athletic','armored','asymmetric'];
const builds=[
 ['acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'],
 ['acidTrail','parasiteSeeds','bone','wiring'],
 ['toxicGlands','bioelectricHorn','spit','bubble'],
];
// Deterministic render-only stress fixture, not real combat or a gameplay
// acquisition timeline. Default controller face proxies, not mesh collision.
for(const form of forms)test('mixed-rank clearance and socket frames: '+form,()=>{
 let frames=0;
 for(const ids of builds){
  const c=createCreatureController({heroDetail:true,heroForm:form,bodyDuration:.45});
  for(let i=0;i<=120;i++){
   const elapsed=i/60,rank=i<30?1:i<72?3:5;
   const progression=Object.fromEntries(ids.map(k=>[k,rank]));
   const s=c.sync(progression,elapsed);
   const coreScale=[12*(1+.08*Math.sin(elapsed*3)),15*(1+.07*Math.cos(elapsed*5)),10*(1+.06*Math.sin(elapsed*2))];
   const weapon=Object.fromEntries(ids.map((id,k)=>[id+'Release',(.5+.5*Math.sin(elapsed*4+k))]));
   const surface=.5+.5*Math.sin(elapsed*4),x=1-.018*surface,y=1+.04*surface;
   const localGrowth={bioelectricHorn:{rank,surface,scale:[x,y,1/(x*y)]}};
   const p=c.pose({elapsed,coreScale,weapon,localGrowth});
   assert.equal(p.organs.length,4);
   assert.equal(p.clearance.layouts.length,4);
   assert.deepEqual(p.clearance.unresolved,[],form+' '+ids.join(',')+' at '+elapsed);
   for(const o of p.organs){
    const l=p.clearance.layouts.find(q=>q.id===o.id);
    assert.ok(l.coreScale.every(v=>Number.isFinite(v)&&v>0));
    assert.ok(l.factor>=.72&&l.factor<=1);
    assert.deepEqual(l.coreScale,o.scale.map(v=>v*l.factor));
    assert.equal(o.anchorMode,'neck-tip');
    assert.deepEqual(o.frame,socketFrame('player',o.descriptor.socket,coreScale,{sculpt:s.surface.sculpt}));
    frames++;
   }
  }
 }
 assert.equal(frames,1452);
});
