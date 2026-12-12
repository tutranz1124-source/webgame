import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleBridgeboundIngress} from './animation/bridgebound-ingress.mjs';
function entryFor(a){const outward=a.side==='north'?-1:1,x=a.landing.x;return {...a,x,outward,lip:[x,-2,a.edgeZ],grips:[-11,-24,-37].map(y=>[x,y,a.edgeZ+outward*1.5])};}
function verify(sample,entries,assert){
 let frames=0,maxError=0,maxTransition=0;
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(const entry of entries)for(const scale of [.55,.65,.8])for(const reduced of [false,true]){
  const get=(state,d,i)=>sample({mode:'bridgebound',version:1,runId:'fixture',tick:i,status:'running',creatures:[{id:1,hp:36,state,stageTick:0,stageDuration:d,targetable:false,attack:null,anchor:entry.index,position:entry.landing}]},1,entry,{scale,reduced});
  let last=null;
  for(const [state,d] of [['climb',60],['crest',18],['land',18],['retract',36]])for(let i=0;i<d;i++){
   const f=get(state,d,i);assert(f&&f.unreachable===0,'reachable six limbs');
   assert(f.arms.length===2&&f.legs.length===4,'crawler rig rows');
   for(const q of [...f.arms,...f.legs]){const err=dist(q.end,q.target);maxError=Math.max(maxError,err);assert(err<1e-8,'exact target');}
   if(state==='climb')assert(f.root[1]<0&&(f.root[2]-entry.edgeZ)*entry.outward>0,'offdeck climb');
   if(state==='land')assert(dist(f.root,[entry.x,0,entry.landing.y])===0&&f.legs.every(q=>Math.abs(q.end[1])<1e-8),'landing planted');
   if(state==='crest'&&(f.root[2]-entry.edgeZ)*entry.outward<0)assert(f.root[1]===0,'root crosses only at deck level');
   if(i===0&&last){const delta=dist(f.root,last.root);maxTransition=Math.max(maxTransition,delta);assert(delta<2,'stage root continuity');}
   if(state==='climb'&&i%10>0&&last){const stationary=Math.floor(i/10)%2===0?1:0;assert(dist(f.arms[stationary].target,last.arms[stationary].target)<1e-8,'support grip fixed');}
   last=f;frames++;
  }
  assert(get('queued',60,0)===null&&get('active',60,0)===null,'no queued or active override');
 }
 return {frames,maxError,maxTransition};
}
const anchors=[{"index":0,"side":"north","landing":{"x":485,"y":544},"edgeZ":530},{"index":1,"side":"north","landing":{"x":600,"y":544},"edgeZ":530},{"index":2,"side":"north","landing":{"x":715,"y":544},"edgeZ":530},{"index":3,"side":"south","landing":{"x":485,"y":656},"edgeZ":670},{"index":4,"side":"south","landing":{"x":600,"y":656},"edgeZ":670},{"index":5,"side":"south","landing":{"x":715,"y":656},"edgeZ":670}];
test('G15 ingress candidate art grip contract, both sides and reduced motion',()=>{const r=verify(sampleBridgeboundIngress,anchors.map(entryFor),(v,m)=>assert.ok(v,m));console.log('G15_B05_INGRESS '+JSON.stringify(r));});

test('lip support stays on outward ledge top and does not alter admission',()=>{
 for(const a of anchors){const e=entryFor(a);for(const reduced of [false,true]){const f=sampleBridgeboundIngress({mode:'bridgebound',version:1,runId:'lip',tick:18,status:'running',creatures:[{id:1,hp:36,state:'retract',stageTick:0,stageDuration:36,targetable:false,attack:null,anchor:e.index,position:e.landing}]},1,e,{reduced});assert.ok(f&&f.unreachable===0);for(const q of f.arms){assert.ok(Math.abs(q.end[1]-e.lip[1])<1e-8);assert.ok(Math.abs(q.end[2]-e.lip[2]-e.outward*1.5)<1e-8);}}}
});
