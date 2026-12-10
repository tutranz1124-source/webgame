import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureController} from './controller.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
import {socketFrame} from './sockets.mjs';

// Numeric/exclusivity snapshot space, not a gameplay reachability proof.
const pairs=[];
for(let a=0;a<=5;a++)for(let b=0;b<=5;b++)pairs.push([a,b,0]);
for(let f=1;f<=5;f++)pairs.push([0,0,f]);
const modes=[
 {t:0,cues:{},scale:[12,15,10]},
 {t:.2,cues:{spitCharge:1,slapReach:1,slapWorldHeading:1,bubbleCharge:1,electricCharge:1},scale:[18,10,13]},
 {t:.4,cues:{},scale:[15,8,12],defeated:true,reduced:true}
];
const base=Object.fromEntries(['eyeLeft','eyeRight','jaw'].map(k=>[k,socketFrame('player',k,[12,15,10],{inset:0}).position]));
// Approximation of candidate main.mjs face/fist proxy wiring, not actual meshes.
function rendererBounds(surface,scale,visual){
 const shift=(name,origin)=>{
  const a=base[name],b=socketFrame('player',name,scale,{inset:0,sculpt:surface.sculpt}).position;
  return origin.map((x,i)=>x+b[i]-a[i]);
 };
 return [
  {id:'eye0',center:shift('eyeLeft',[-5,32,8+4.5*.30]),radius:5.5},
  {id:'eye1',center:shift('eyeRight',[5,28,9+3.5*.30]),radius:4.5},
  {id:'jaw',center:shift('jaw',[0,20,12]),radius:Math.max(...[7,3,3].map((x,i)=>x*visual.attack.jaw[i]))},
  ...visual.arms.map((a,i)=>({id:'hand'+i,center:a.end,radius:a.handRadius}))
 ];
}
function runSweep(custom){
 let builds=0,poses=0,dual=0;
 for(const [spit,slappy,slobber] of pairs)for(const [bubble,wiring,shock] of pairs){
  const c=createCreatureController(),p={spit,slappy,slobber,bubble,wiring,shock,health:3,speed:3,attack:3};
  const sync=c.sync(p,0);builds++;if(slobber&&shock)dual++;
  let previous=null;
  for(const m of modes){
   const v=samplePlayerPresentation(previous,{progression:p,time:m.t,dt:.1,cues:m.cues,reduced:m.reduced,defeated:m.defeated});previous=v.state;
   const r=c.pose({elapsed:m.t,coreScale:m.scale,weapon:m.cues,reduced:m.reduced,attachment:v.attachment,fusion:v.fusion,shockProgress:v.fusion.progress,protectedBounds:custom?rendererBounds(sync.surface,m.scale,v):undefined});
   poses++;
   assert.equal(r.clearance.unresolved.length,0,'Fixture overlap '+JSON.stringify(p)+' @ '+m.t);
   for(const o of r.organs){
    assert.ok([...o.scale,...o.frame.position,...o.neck.positions,...o.neck.tip].every(Number.isFinite));
    assert.ok(o.externalShift>=0&&o.externalShift<=3+1e-9);
   }
   for(const l of r.clearance.layouts)assert.ok(l.factor>=.72&&l.factor<=1);
  }
 }
 assert.deepEqual({builds,poses,dual},{builds:1681,poses:5043,dual:25});
}
test('1681 builds / 5043 poses with default face proxies',()=>runSweep(false));
test('1681 builds / 5043 poses with renderer-like face and fist proxies',()=>runSweep(true));
