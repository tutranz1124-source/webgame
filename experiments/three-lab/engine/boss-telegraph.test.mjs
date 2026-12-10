import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bossPracticeConfig,seedBossFixture,bossTelegraphSpec,writeBossFootprint,createBossTelegraph} from './boss-telegraph.mjs';
const w={id:7,kind:'inspection',x:600,y:600,endX:790,endY:600,radius:24,progress:.4};
test('explicit practice gate requires accepted advanced boss and enemy director, excludes benchmarks',()=>{
 class Core{get advancedBossEnabled(){return true;}}
 const p=new URLSearchParams('practice=1&advancedBoss=1&bossFixture=inspection');
 assert.deepEqual(bossPracticeConfig(p,true,Core,true),{enabled:true,fixture:'inspection'});
 for(const args of [[p,false,Core,true],[p,true,{},true],[p,true,Core,false],[new URLSearchParams('practice=1&advancedBoss=1&benchmark=1'),true,Core,true]])assert.equal(bossPracticeConfig(...args).enabled,false);
 const sim={advancedBossEnabled:true,position:{x:600,y:600},progression:{spit:1},enemies:[]};
 assert.equal(seedBossFixture(sim,'inspection',()=>({attacks:0}),()=>({phase:'approach'})),true);
 assert.equal(sim.enemies[0].hp,100);assert.equal(sim.enemies[0].x,660);assert.equal(sim.progression.spit,0);
 assert.equal(seedBossFixture(sim,'invalid',()=>{},()=>{}),false);
});
test('locked geometry preserved; reduced motion keeps footprint and fixed visibility',()=>{
 const s=bossTelegraphSpec(w),r=bossTelegraphSpec({...w,progress:.9},{reduced:true});
 assert.equal(s.endX,790);assert.equal(s.radius,24);assert.equal(r.opacity,bossTelegraphSpec(w,{reduced:true}).opacity);
 assert.equal(bossTelegraphSpec({...w,endX:undefined}),null);assert.equal(bossTelegraphSpec({...w,progress:2}),null);assert.equal(bossTelegraphSpec({...w,kind:'unknown'}),null);
 const colors=['slam','reactor','inspection'].map(kind=>bossTelegraphSpec({...w,kind}).color);assert.equal(new Set(colors).size,3);
});
test('circle and capsule geometry retain extents and rounded end caps, including zero length',()=>{
 const a=new Float32Array(201);const extent=n=>{const pts=Array.from({length:n},(_,i)=>[a[(i+1)*3],a[(i+1)*3+2]]);return [Math.min(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[1]))];};
 assert.equal(writeBossFootprint(bossTelegraphSpec(w),a),66);assert.deepEqual(extent(66),[576,814,576,624]);
 assert.equal(writeBossFootprint(bossTelegraphSpec({...w,kind:'reactor'}),a),64);assert.deepEqual(extent(64),[576,624,576,624]);
 assert.equal(writeBossFootprint(bossTelegraphSpec({...w,endX:600}),a),64);assert.deepEqual(extent(64),[576,624,576,624]);
});
test('actual Three buffers bounded, clear and exact-once disposal',()=>{
 const scene=new THREE.Scene(),fx=createBossTelegraph(THREE,scene);assert.equal(scene.children.length,2);
 const [fill,edge]=scene.children;let disposed=0;for(const resource of [fill.geometry,edge.geometry,fill.material,edge.material])resource.addEventListener('dispose',()=>disposed++);
 assert.equal(fx.sync(w).vertices,66);assert.equal(fill.geometry.drawRange.count,198);assert.equal(edge.geometry.drawRange.count,66);assert.equal(fill.visible,true);
 fx.sync(null);assert.equal(fill.visible,false);assert.equal(edge.visible,false);assert.equal(fx.snapshot(),null);
 fx.dispose();fx.dispose();assert.equal(disposed,4);assert.equal(scene.children.length,0);assert.equal(fx.sync(w),null);
});
