import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureMorphology,morphologyDelta} from './morphology.mjs';
import {ORGAN_SHAPES,organPoint,organPointG08} from './organ-shapes.mjs';
import {blendVertices} from './shape-morph.mjs';
import {createBodySurface,bodyVisual} from './asymmetry.mjs';
const keys=['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress'];
test('new fusion families use stable IDs and distinct rank 1/3/5 dimensions',()=>{for(const id of keys){const plans=[1,3,5].map(r=>creatureMorphology({[id]:r}));assert.ok(plans.every(p=>p.organs.length>0));assert.deepEqual(plans[0].organs.map(o=>o.id),plans[2].organs.map(o=>o.id));assert.ok(plans[2].organs[0].scale[0]>plans[0].organs[0].scale[0]);for(const p of plans)for(const o of p.organs)for(const d of [o,...o.details])assert.ok(ORGAN_SHAPES.includes(d.shape));}});
test('consumed visual sources and conflicting fusions fail closed',()=>{for(const p of [{neural:1,spit:1},{kinetic:1,speed:1},{fortress:1,health:1},{handshake:1,neural:1},{fortress:1,shock:1}])assert.throws(()=>creatureMorphology(p),RangeError);const p=creatureMorphology({acid:3,handshake:3});assert.equal(p.organs.length,2);});
test('retained passive effects are not doubled and rank changes retain organ identity',()=>{const p=creatureMorphology({kinetic:1,fortress:1}),b=bodyVisual(p,createBodySurface(p.ranks));assert.equal(b.legBands,3);assert.equal(b.skinPlates,3);assert.ok(Math.abs(b.scale[0]-1.18)<1e-9);assert.ok(Math.abs(b.legTaper-.82)<1e-9);const d=morphologyDelta(p,creatureMorphology({kinetic:3,fortress:1}));assert.deepEqual(d.added,[]);assert.deepEqual(d.changed,['kinetic-arm']);});
test('all procedural shapes remain in clearance unit envelope',()=>{for(const shape of ORGAN_SHAPES)for(let i=0;i<64;i++){const y=1-2*i/63,r=Math.sqrt(1-y*y),a=i*2.399963;assert.ok(Math.hypot(...organPoint(shape,r*Math.cos(a),y,r*Math.sin(a)))<=1+1e-9);}});

test('direct distal silhouettes differ by family while retaining axial coordinates and clearance',()=>{
 const families=['secretion','seed','toxic','horn'];
 const shapes=families.map(f=>ORGAN_SHAPES.filter(s=>s.startsWith(f+'-')));
 assert.ok(shapes.every(v=>v.length===3));
 for(const [i,group] of shapes.entries())for(const shape of group){
  for(let k=0;k<=24;k++)for(let j=0;j<48;j++){
   const y=k/24,r=Math.sqrt(1-y*y),a=j*Math.PI/24,d=[r*Math.cos(a),y,r*Math.sin(a)];
   const before=organPointG08(shape,...d),after=organPoint(shape,...d);
   assert.equal(after[1],before[1]);assert.ok(Math.hypot(...after)<=Math.hypot(...before)+1e-12);
   if(k===0||k===24)assert.deepEqual(after,before);
  }
  const d=Math.sqrt(.75),a=organPoint(shape,d,.5,0),b=organPoint(shape,0,.5,d);
  const x=a[0]/organPointG08(shape,d,.5,0)[0],z=b[2]/organPointG08(shape,0,.5,d)[2];
  if(i===0||i===3)assert.ok(x-z>.17);
  if(i===1)assert.ok(z-x>.17);
  if(i===2){assert.ok(Math.abs(x-z)<1e-12);assert.ok(x<=.84);}
 }
 // Non-direct organs and detail geometry preserve their old distal shape.
 for(const shape of ORGAN_SHAPES.filter(s=>!shapes.flat().includes(s)))assert.deepEqual(organPoint(shape,.6,.8,0),organPointG08(shape,.6,.8,0));
});

test('direct rank morphs preserve a bounded common topology at intermediate fractions',()=>{
 const dirs=[];
 for(let k=0;k<=24;k++)for(let j=0;j<48;j++){const y=1-2*k/24,r=Math.sqrt(1-y*y),a=j*Math.PI/24;dirs.push([r*Math.cos(a),y,r*Math.sin(a)]);}
 for(const family of ['secretion','seed','toxic','horn']){
  const shapes=ORGAN_SHAPES.filter(s=>s.startsWith(family+'-'));
  const vertices=shapes.map(s=>Float32Array.from(dirs.flatMap(d=>organPoint(s,...d))));
  for(const [a,b] of [[0,1],[1,2],[0,2]]){
   const from=vertices[a],to=vertices[b],out=new Float32Array(from.length);
   for(const fraction of [0,.125,.25,.5,.75,.875,1]){
    blendVertices(from,to,out,fraction);
    assert.ok(out.every(Number.isFinite));
    for(let i=0;i<out.length;i+=3)assert.ok(Math.hypot(out[i],out[i+1],out[i+2])<=1+1e-6);
    if(fraction===0)assert.deepEqual(out,from);if(fraction===1)assert.deepEqual(out,to);
   }
  }
 }
});


test('blend endpoints copy signed zero and clamp exactly without changing shared source vertices',()=>{
 const from=new Float32Array([-0,1,0,0,-1,-0]),to=new Float32Array([0,.75,-0,-0,-.75,0]),out=new Float32Array(from.length);
 const a=from.slice(),b=to.slice();
 for(const t of [-1,0,1,2]){assert.equal(blendVertices(from,to,out,t),out);assert.deepEqual(out,t<=0?a:b);}
 assert.deepEqual(from,a);assert.deepEqual(to,b);
});
