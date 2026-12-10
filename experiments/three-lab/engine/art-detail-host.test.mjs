import test from 'node:test';
import assert from 'node:assert/strict';
import {artDetailConfig,createArtDetailHost,biomeEvidence} from './art-detail-host.mjs';
const query=new URLSearchParams('practice=1&creatureArt=1&biomeDepth=layered');
test('art detail requires unsaved G08 and leaves benchmark unchanged',()=>{
 assert.deepEqual(artDetailConfig(query,true),{sculpted:true,depth:'layered'});
 assert.deepEqual(artDetailConfig(query,false),{sculpted:false,depth:'baseline'});
 assert.deepEqual(artDetailConfig(new URLSearchParams(query.toString()+'&benchmark=1'),true),{sculpted:false,depth:'baseline'});
});
test('shared sculpted geometry ownership, bounded roles, no source mutation and exact disposal',()=>{
 let clones=0,disposed=0,bossDisposals=0;const unit={clone(){clones++;return {dispose(){disposed++;}};}};
 const bossPart={};const h=createArtDetailHost({enabled:true,unit,bossFactory:u=>{assert.equal(u,unit);return {get:()=>bossPart,dispose:()=>bossDisposals++};},sculptOrnament:(g,k)=>{g.role=k;}});
 for(const k of ['swarm','armored','toxic','support']){const g=h.ornament(k);assert.equal(g.role,k);assert.equal(h.ornament(k),g);assert.equal(h.owns(g),true);}
 assert.equal(h.ornament('professor'),unit);assert.equal(h.ornament('__proto__'),unit);assert.equal(h.owns(unit),false);assert.equal(clones,4);
 assert.equal(h.partGeometry.get('armor'),bossPart);assert.equal(h.owns(bossPart),true);assert.deepEqual(h.snapshot(),{bossGeometries:1,ornamentGeometries:4});
 h.dispose();h.dispose();assert.equal(disposed,4);assert.equal(bossDisposals,1);assert.equal(h.owns(bossPart),false);assert.equal(h.ornament('swarm'),unit);
});
test('missing or disabled adapters use legacy unit',()=>{
 const unit={};let created=0;const h=createArtDetailHost({enabled:false,unit,bossFactory:()=>{created++;},sculptOrnament:()=>{created++;}});
 assert.equal(h.partGeometry,undefined);assert.equal(h.roleEnabled,false);assert.equal(h.ornament('swarm'),unit);h.dispose();assert.equal(created,0);
 const missing=createArtDetailHost({enabled:true,unit});assert.equal(missing.ornament('toxic'),unit);missing.dispose();
});
test('instance evidence reads actual scene graph and accepted layout',()=>{
 assert.deepEqual(biomeEvidence({layout:{depth:'layered'},group:{children:[{isInstancedMesh:true,count:12},{isInstancedMesh:true,count:7},{count:100}]}}),{depth:'layered',batches:2,instances:19});
 assert.deepEqual(biomeEvidence(null),{depth:'baseline',batches:0,instances:0});
});
