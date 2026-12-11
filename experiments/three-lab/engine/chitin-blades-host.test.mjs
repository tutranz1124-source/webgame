import test from 'node:test';
import assert from 'node:assert/strict';
import {chitinContract,chitinEnabled,acceptedChitinBlades,createChitinReader,createChitinHost} from './chitin-blades-host.mjs';
const contract=chitinContract(r=>({count:2+Math.floor((r-1)/2),radius:106+3*(r-1)}),{contactRadius:27});
const blades=[{id:1,angle:0,x:106,y:0,radius:106,contactRadius:27},{id:2,angle:Math.PI,x:-106,y:0,radius:106,contactRadius:27}];
const contact={id:1,bladeId:1,targetId:9,born:1,x:108,y:2,hpDamage:0};
test('practice, capability and immutable legal rank contract',()=>{class Core{get chitinBladeSnapshots(){return [];}drainChitinCues(){return [];}}const p=new Map([['practice','1'],['chitinBlades','1']]);assert.equal(chitinEnabled(p,true,Core,contract),true);assert.equal(chitinEnabled(p,true,Core,null),false);assert.equal(chitinEnabled(p,false,Core,contract),false);assert.equal(chitinEnabled(p,true,class{},contract),false);assert.equal(chitinEnabled(new Map([['chitinBlades','1']]),true,Core,contract),false);assert.equal(Object.isFrozen(contract.ranks[0]),true);assert.equal(chitinContract(()=>({count:5,radius:2}),{contactRadius:27}),null);});
test('complete legal snapshot; preserve coordinates, angles and stable IDs',()=>{assert.deepEqual(acceptedChitinBlades([...blades].reverse(),1,contract),blades);assert.deepEqual(acceptedChitinBlades(blades,2,contract),[]);assert.deepEqual(acceptedChitinBlades([blades[0],blades[0]],1,contract),[]);assert.deepEqual(acceptedChitinBlades([blades[0]],1,contract),[]);assert.deepEqual(acceptedChitinBlades([{...blades[0],x:NaN},blades[1]],1,contract),[]);assert.deepEqual(acceptedChitinBlades([{...blades[0],contactRadius:28},blades[1]],1,contract),[]);const moved=[{...blades[0],angle:7,x:50,y:60},blades[1]];assert.deepEqual(acceptedChitinBlades(moved,1,contract),moved);});
test('receipt-only contact, zero HP damage, duplicate, pause, expiry and rewind',()=>{let cues=[];const s={elapsed:1,progression:{chitinBlades:1},chitinBladeSnapshots:blades,drainChitinCues:()=>cues};const h=createChitinReader(contract);h.sample(s);assert.deepEqual(h.snapshot(),{blades,contacts:[]});cues=[contact,contact,{...contact,id:2,hpDamage:-1}];h.sample(s);h.sample(s);assert.deepEqual(h.snapshot().contacts,[contact]);s.elapsed=1.4;h.sample(s);assert.deepEqual(h.snapshot().contacts,[]);s.elapsed=1;cues=[];h.sample(s);assert.deepEqual(h.snapshot().contacts,[]);s.defeated=true;h.sample(s);assert.deepEqual(h.snapshot(),{blades:[],contacts:[]});});
test('bounded receipt pressure',()=>{const h=createChitinReader(contract);h.sample({elapsed:1,progression:{chitinBlades:1},chitinBladeSnapshots:blades,drainChitinCues:()=>Array.from({length:128},(_,i)=>({...contact,id:i+1}))});assert.equal(h.snapshot().contacts.length,16);assert.equal(h.snapshot().contacts[0].id,113);});
test('fixed meshes use world X/Z and angle, gate-off allocates nothing, disposal once',()=>{const nodes=[],resources=[];class R{constructor(){this.n=0;resources.push(this);}dispose(){this.n++;}}class Mesh{constructor(){this.position={set:(...v)=>this.pos=v};this.rotation={set:(...v)=>this.rot=v};this.scale={set:(...v)=>this.size=v};}}const THREE={ConeGeometry:R,RingGeometry:R,MeshStandardMaterial:R,MeshBasicMaterial:R,Mesh},scene={add:n=>nodes.push(n),remove:n=>nodes.splice(nodes.indexOf(n),1)};const off=createChitinHost({THREE,scene,enabled:false,contract});off.dispose();assert.equal(resources.length,0);const h=createChitinHost({THREE,scene,enabled:true,contract}),s={elapsed:1,progression:{chitinBlades:1},chitinBladeSnapshots:blades,drainChitinCues:()=>[contact]};h.sync(s);assert.equal(nodes.length,20);assert.deepEqual(nodes[0].pos,[106,15,0]);assert.deepEqual(nodes[1].rot,[Math.PI/2,-Math.PI,0,'YXZ']);assert.deepEqual(nodes[4].pos,[108,.56,2]);h.sync(s,true);assert.deepEqual(nodes[0].pos,[106,15,0]);h.clear();assert.equal(nodes.every(n=>!n.visible),true);h.dispose();h.dispose();assert.equal(nodes.length,0);assert.equal(resources.every(r=>r.n===1),true);});

test('C crescent bank uses exact snapshot transform and shared borrowed maps; no fallback allocation or double disposal',()=>{
 const nodes=[],resources=[];let calls=0,bankDisposals=0;
 class R{constructor(){this.n=0;resources.push(this);}dispose(){this.n++;}}
 class Mesh{constructor(g,m){this.geometry=g;this.material=m;this.position={set:(...v)=>this.pos=v};this.rotation={set:(...v)=>this.rot=v};this.scale={set:(...v)=>this.size=v};}}
 const THREE={ConeGeometry:R,RingGeometry:R,MeshStandardMaterial:R,MeshBasicMaterial:R,Mesh},scene={add:n=>nodes.push(n),remove:n=>nodes.splice(nodes.indexOf(n),1)};
 const maps={map:{},normalMap:{},roughnessMap:{}},skinTextures={materialParams:()=>({...maps})};
 const artFactory=(_,borrow)=>{calls++;assert.equal(borrow,skinTextures);const geometry=new R(),material=Object.assign(new R(),borrow.materialParams());return {geometry,material,dispose(){bankDisposals++;geometry.dispose();material.dispose();}};};
 const artTransform=r=>({position:[r.x,9,r.y],yaw:-r.angle-Math.PI/2,scale:r.contactRadius});
 const off=createChitinHost({THREE,scene,enabled:false,contract,artFactory,artTransform,skinTextures});off.dispose();assert.equal(calls,0);
 const h=createChitinHost({THREE,scene,enabled:true,contract,artFactory,artTransform,skinTextures});
 const s={elapsed:1,progression:{chitinBlades:1},chitinBladeSnapshots:blades,drainChitinCues:()=>[]};
 h.sync(s);assert.equal(calls,1);assert.equal(resources.length,4);assert.equal(nodes.length,20);assert.deepEqual(nodes[0].pos,[106,9,0]);assert.deepEqual(nodes[1].rot,[0,-Math.PI-Math.PI/2,0]);assert.deepEqual(nodes[0].size,[27,27,27]);
 assert.deepEqual(h.artSnapshot(),{mode:'crescent',mapped:true,sharedGeometry:true,sharedMaterial:true,visibleBlades:2});
 h.clear();assert.equal(h.artSnapshot().visibleBlades,0);h.dispose();h.dispose();assert.equal(bankDisposals,1);assert.equal(resources.every(r=>r.n===1),true);assert.equal(nodes.length,0);assert.equal(h.artSnapshot().mode,'off');
});

test('premium Chitin surface consumes one authoritative sample and never changes transforms',()=>{
 const nodes=[],resources=[];let drains=0,disposed=0;
 class R{constructor(){this.n=0;resources.push(this);}dispose(){this.n++;}}
 class Mesh{constructor(g,m){this.geometry=g;this.material=m;this.position={set:(...v)=>this.pos=v};this.rotation={set:(...v)=>this.rot=v};this.scale={set:(...v)=>this.size=v};}}
 const THREE={ConeGeometry:R,RingGeometry:R,MeshStandardMaterial:R,MeshBasicMaterial:R,Mesh},scene={add:n=>nodes.push(n),remove:n=>nodes.splice(nodes.indexOf(n),1)};
 const artFactory=()=>{const geometry=new R(),material=new R();return {geometry,material,dispose(){geometry.dispose();material.dispose();}};};
 const geometry=new R(),material=new R();geometry.index={count:4560};
 const heroFactory=()=>({geometryCount:1,materialCount:1,get(rank,cue,{reduced,quiet}){assert.equal(rank,1);return {geometry,material,tier:1,step:reduced||quiet?0:cue?.surface===1?4:0};},dispose(){disposed++;geometry.dispose();material.dispose();}});
 const artTransform=r=>({position:[r.x,9,r.y],yaw:-r.angle-Math.PI/2,scale:r.contactRadius});
 const h=createChitinHost({THREE,scene,enabled:true,contract,artFactory,artTransform,heroFactory});
 const s={elapsed:1,progression:{chitinBlades:1},chitinBladeSnapshots:blades,drainChitinCues:()=>{drains++;return [contact];}};
 h.sync(s);const before=nodes.slice(0,2).map(n=>[n.pos,n.rot,n.size]);
 h.applyHeroSurface({rank:1,surface:1,scale:[1,1,1]});
 assert.deepEqual(nodes.slice(0,2).map(n=>[n.pos,n.rot,n.size]),before);
 assert.equal(drains,1);assert.equal(nodes[0].geometry,geometry);assert.equal(nodes[0].material,material);assert.equal(h.heroSnapshot().step,4);assert.equal(h.heroSnapshot().triangles,1520);
 const review=h.bladeReview(n=>({position:n.pos}));assert.deepEqual(review,[{id:1,mapped:false,triangles:1520,bounds:{position:[106,9,0]}},{id:2,mapped:false,triangles:1520,bounds:{position:[-106,9,0]}}]);assert.equal(drains,1);
 h.applyHeroSurface({rank:1,surface:1,scale:[1,1,1]},{reduced:true});assert.equal(h.heroSnapshot().step,0);assert.equal(h.heroSnapshot().peak,4);
 h.clear();assert.equal(h.heroSnapshot().peak,0);assert.deepEqual(h.bladeReview(()=>{throw Error('hidden mesh projected');}),[]);h.dispose();h.dispose();assert.equal(disposed,1);assert.equal(resources.every(r=>r.n===1),true);
});
