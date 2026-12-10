import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createHornArcs} from './horn-arcs.mjs';
test('native Three line batch reuses attributes and releases resources once',()=>{const scene=new THREE.Scene(),h=createHornArcs({THREE,scene,enabled:true}),p={id:1,born:1,x:0,y:0,angle:0,length:250,halfWidth:22},mesh=scene.children[0],g=mesh.geometry,m=mesh.material,pos=g.attributes.position;let gd=0,md=0;g.addEventListener('dispose',()=>gd++);m.addEventListener('dispose',()=>md++);assert.equal(h.sync([p],1,'enhanced'),36);assert.equal(g.drawRange.count,72);assert.equal(h.sync([p],1.1,'standard'),12);assert.equal(g.attributes.position,pos);assert.equal(h.sync([p],1.1,'minimal'),0);assert.equal(mesh.visible,false);h.dispose();h.dispose();assert.equal(scene.children.length,0);assert.equal(gd,1);assert.equal(md,1);});
