import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ARSENAL_ART_IDS,ARSENAL_ART_GRIPS,createArsenalArt} from './bridgebound-arsenal-art.mjs';
test('six isolated art assemblies have finite geometry, grips, bounded draws and independent resources',()=>{
 const signatures=new Set(),report=[];
 for(const id of ARSENAL_ART_IDS){
  const a=createArsenalArt(THREE,mergeGeometries,id),b=createArsenalArt(THREE,mergeGeometries,id);
  assert.equal(a.grips,ARSENAL_ART_GRIPS[id]);assert.equal(a.parts.length,['warGauntlets','dualBlades','claws'].includes(id)?2:1);
  assert.notEqual(a.root,b.root);assert.ok(Object.isFrozen(a.grips));
  const resources=new Set();let draws=0,triangles=0;
  a.root.traverse(o=>{if(!o.isMesh)return;draws++;const g=o.geometry;resources.add(g);resources.add(o.material);
   const p=g.getAttribute('position');assert.ok(p.count>0);assert.ok(p.array.every(Number.isFinite));g.computeBoundingBox();assert.ok(!g.boundingBox.isEmpty());
   triangles+=(g.index?.count??p.count)/3;
  });
  const bounds=new THREE.Box3().setFromObject(a.root),size=bounds.getSize(new THREE.Vector3()).toArray();
  assert.ok(size.every(x=>Number.isFinite(x)&&x>0&&x<100));assert.ok(draws>0&&draws<=24);assert.ok(triangles>0&&triangles<10000);
  for(const {point} of a.grips){assert.ok(bounds.containsPoint(new THREE.Vector3(...point)));}
  const sig=JSON.stringify([draws,triangles,size.map(x=>x.toFixed(3))]);assert.ok(!signatures.has(sig));signatures.add(sig);
  const counts=new Map();for(const r of resources){counts.set(r,0);r.addEventListener('dispose',()=>counts.set(r,counts.get(r)+1));}
  const scene=new THREE.Scene();scene.add(a.root,b.root);a.dispose();a.dispose();assert.equal(a.root.parent,null);assert.equal(b.root.parent,scene);assert.ok([...counts.values()].every(n=>n===1));b.dispose();
  report.push({id,draws,triangles,size});
 }
 assert.throws(()=>createArsenalArt(THREE,mergeGeometries,'unknown'),RangeError);
 console.log('G15_C_ARSENAL_ART '+JSON.stringify(report));
});
