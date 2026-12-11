import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPistonHandArt,pistonArtRank} from './piston-hand-art.mjs';
test('Piston art uses installed canonical rank only, with explicit gate',()=>{
 for(const rank of [1,2,3,4,5]){assert.equal(pistonArtRank({pistonFist:rank},true),rank);assert.equal(pistonArtRank({pistonFist:rank},false),0);}
 for(const rank of [undefined,0,6,1.5,'5',NaN])assert.equal(pistonArtRank({pistonFist:rank},true),0);
 assert.equal(pistonArtRank({pistonFist:5},1),0);
});
test('native Piston art applies only to approved ordinary hand, preserves pose and caches ranks',()=>{
 const unit=new THREE.SphereGeometry(1,8,6),talon=unit.clone(),fusion=unit.clone(),skin=new THREE.MeshStandardMaterial(),claw=skin.clone(),fused=skin.clone();
 const hand=new THREE.Mesh(talon,claw);hand.position.set(2,9,3);hand.scale.set(3,4,5);hand.rotation.set(.1,.2,.3);
 const pose=()=>[...hand.position.toArray(),...hand.scale.toArray(),...hand.quaternion.toArray()];
 const before=pose(),art=createPistonHandArt({THREE,hand}),opts={enabled:true,progression:{pistonFist:3},ordinaryGeometries:[unit,talon],acceptGeometry:({geometry,hand:h,rank})=>{assert.equal(h,hand);assert.equal(rank,3);assert.ok(geometry.boundingBox);return true;}};
 let disposed=0,materialDisposed=0;
 try{
  assert.equal(art.apply({...opts,acceptGeometry:undefined}).mode,'clearance-unavailable');assert.equal(hand.geometry,talon);
  assert.equal(art.apply({...opts,acceptGeometry:()=>false}).mode,'clearance-rejected');assert.equal(hand.geometry,talon);
  const row=art.apply(opts);assert.equal(row.mode,'piston');assert.equal(row.triangles,720);const g=hand.geometry,m=hand.material;g.addEventListener('dispose',()=>disposed++);m.addEventListener('dispose',()=>materialDisposed++);
  assert.deepEqual(pose(),before);assert.equal(m.vertexColors,true);art.prepare();assert.equal(hand.geometry,talon);assert.equal(hand.material,claw);
  assert.equal(art.apply(opts).mode,'piston');assert.equal(hand.geometry,g);assert.equal(hand.material,m);
  hand.geometry=fusion;hand.material=fused;art.prepare();assert.equal(hand.geometry,fusion);assert.equal(hand.material,fused);assert.equal(art.apply(opts).mode,'mutation-priority');
  hand.geometry=unit;hand.material=skin;for(let rank=1;rank<=5;rank++){const q=art.apply({...opts,progression:{pistonFist:rank},acceptGeometry:()=>true});assert.equal(q.rank,rank);assert.deepEqual(pose(),before);}
  art.reset();assert.equal(hand.geometry,unit);assert.equal(hand.material,skin);
  art.apply({...opts,acceptGeometry:()=>true});art.dispose();art.dispose();assert.equal(hand.geometry,unit);assert.equal(hand.material,skin);assert.equal(disposed,1);assert.equal(materialDisposed,1);assert.throws(()=>art.apply(opts));
 }finally{art.dispose();for(const g of [unit,talon,fusion])g.dispose();for(const m of [skin,claw,fused])m.dispose();}
});
