import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleStonebackIngressPath as path} from './animation/bridgebound-stoneback-ingress.mjs';
test('heavy path endpoints and reverse path remain continuous on both bridge sides',()=>{
 for(const side of ['north','south']){
  const entry={side,edgeZ:side==='north'?550:650,landing:{x:600,y:side==='north'?564:636}};
  const equal=(a,b)=>{for(const k of ['root','yaw','brace','pull','leftReach','rightReach','kneeLift','pitch']){
   if(Array.isArray(a[k]))assert.ok(a[k].every((v,i)=>Math.abs(v-b[k][i])<1e-9));else assert.ok(Math.abs(a[k]-b[k])<1e-9,k);
  }};
  equal(path('climb',1,entry),path('crest',0,entry));
  equal(path('crest',1,entry),path('land',0,entry));
  equal(path('land',1,entry),path('retract',0,entry));
  equal(path('retract',1,entry),path('climb',0,entry));
  for(const stage of ['climb','crest','land','retract'])for(let i=0;i<=100;i++){
   const f=path(stage,i/100,entry),low=path(stage,i/100,entry,{reduced:true});
   assert.deepEqual(f.root,low.root);assert.equal(f.yaw,low.yaw);
   for(const k of ['brace','pull','leftReach','rightReach','kneeLift','pitch']){assert.ok(f[k]>=0&&f[k]<=1);assert.equal(low[k],f[k]*.45);}
   if(f.root[1]<0)assert.ok(side==='north'?f.root[2]<entry.edgeZ:f.root[2]>entry.edgeZ);
  }
  const end=path('land',1,entry);assert.deepEqual(end.root,[entry.landing.x,0,entry.landing.y]);assert.equal(end.brace,0);
 }
});
