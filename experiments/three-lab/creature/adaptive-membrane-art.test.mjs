import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureMorphology,morphologyDelta,VISUAL_RANK_CAPS} from './morphology.mjs';
import {createBodySurface} from './asymmetry.mjs';
import {passiveLayout} from './passive-visuals.mjs';
import {adaptiveGalleryFixtures} from './gallery-catalog.mjs';
import {anatomyProfile} from '../anatomy.mjs';
import {surfaceFrame} from './appendage-art.mjs';
import {organicMaterialSpec} from './materials.mjs';
const scale=anatomyProfile('player').core,center=[0,24,0];
const rows=(p,s=scale)=>passiveLayout(creatureMorphology(p).body,createBodySurface(p),s,center);
test('Adaptive Membrane is independent body-only art with legal ranks and no shield state',()=>{
 const base={fortress:3,membrane:3,regeneration:3,serratedTissue:3},old=creatureMorphology(base);
 assert.equal(VISUAL_RANK_CAPS.adaptiveMembrane,3);assert.equal(rows(base).filter(d=>d.material==='adaptive').length,0);
 for(let r=1;r<=3;r++){
  const p={...base,adaptiveMembrane:r},plan=creatureMorphology(p),{adaptivePanels,...body}=plan.body;
  assert.equal(adaptivePanels,r);assert.deepEqual(body,old.body);assert.deepEqual(plan.organs,old.organs);assert.deepEqual(plan.appendages,old.appendages);
  assert.deepEqual(morphologyDelta(old,plan),{added:[],removed:[],changed:[],bodyChanged:true});
  assert.deepEqual(rows(p).filter(d=>d.material!=='adaptive'),rows(base));
  const a=createBodySurface(p),b=createBodySurface(base);
  for(let i=0;i<=24;i++){const y=i/12-1,x=Math.sqrt(1-y*y);assert.deepEqual(a.sculpt(x,y,0,'player'),b.sculpt(x,y,0,'player'));}
 }
 for(const bad of [-1,4,1.5,'1',NaN,null])assert.throws(()=>creatureMorphology({adaptiveMembrane:bad}));
});
test('paired ventral plates retain earlier identities and surface roots at deformed body scales',()=>{
 const base={acidTrail:5,bioelectricHorn:5,parasiteSeeds:5,chitinBlades:5,health:3,serratedTissue:3,membrane:3};
 const dirs=[[.26,-.66,.82],[.48,-.79,.42],[.36,-.93,.08]];
 for(const s of [scale,scale.map((v,i)=>v*[1.18,.9,1.12][i])]){
  let previous=[];
  for(let r=1;r<=3;r++){
   const p={...base,adaptiveMembrane:r},surface=createBodySurface(p),all=rows(p,s),newRows=all.filter(d=>d.material==='adaptive');
   assert.equal(newRows.length,r*2);assert.equal(new Set(all.map(d=>d.id)).size,all.length);assert.deepEqual(newRows.slice(0,previous.length),previous);
   for(const [i,n] of newRows.entries()){const d=dirs[Math.floor(i/2)],frame=surfaceFrame(surface.sculpt,[d[0]*(i%2?1:-1),d[1],d[2]],s,center);assert.deepEqual(n.position,frame.root);assert.deepEqual(n.axis,frame.normal);assert.equal(n.parent,'body');assert.equal(n.shape,'plate');assert.deepEqual(n.scale,[[2.1,.95,2.35],[1.85,.85,2.05],[1.55,.75,1.75]][Math.floor(i/2)].map(v=>v*Math.min(1,...s.map((x,k)=>x/scale[k]))));assert.ok(n.position.every(Number.isFinite)&&n.position[1]<center[1]);}
   previous=newRows;
  }
 }
 assert.equal(passiveLayout({...creatureMorphology(base).body,adaptivePanels:999},createBodySurface(base),scale,center).filter(d=>d.material==='adaptive').length,0);
});
test('amber tissue is opaque, nonemissive and ignores charge; fixtures do not simulate mitigation',()=>{
 const a=organicMaterialSpec('player','adaptive');assert.equal(a.params.color,0xc4a477);assert.equal(a.params.emissiveIntensity,0);
 assert.deepEqual(organicMaterialSpec('player','adaptive',{charge:1}),a);assert.deepEqual(organicMaterialSpec('player','adaptive',{charge:1,reduced:true},0xffffff),a);
 const list=adaptiveGalleryFixtures();assert.equal(list.length,4);assert.equal(new Set(list.map(f=>f.id)).size,4);
 for(const f of list){assert.ok(f.art&&f.mode==='idle');assert.equal(rows(f.progression).filter(d=>d.material==='adaptive').length,f.progression.adaptiveMembrane*2);assert.ok(!Object.hasOwn(f,'adaptation'));}
 const mixed=list.at(-1);assert.deepEqual(Object.keys(mixed.progression),['fortress','acidTrail','bioelectricHorn','chitinBlades','adaptiveMembrane','membrane','regeneration','serratedTissue']);assert.equal(mixed.chitinArt,true);
});

test('tapered adaptive rows keep positive conservative pair clearance across compact and expanded mixed torsos',()=>{
 const builds=[{}, {health:3,attack:3,membrane:3,regeneration:3,serratedTissue:3},
  {fortress:5,acidTrail:5,bioelectricHorn:5,membrane:3,regeneration:3,serratedTissue:3,attack:3},
  {toxicGlands:5,parasiteSeeds:5,acidTrail:5,bioelectricHorn:5,serratedTissue:3}];
 let checked=0;
 for(const build of builds)for(const x of [.8,1,1.18])for(const y of [.8,1,1.15])for(const z of [.8,1,1.2]){
  const s=scale.map((v,i)=>v*[x,y,z][i]);
  const get=r=>rows({...build,adaptiveMembrane:r},s).filter(d=>d.material==='adaptive');
  const panels=get(3);
  assert.deepEqual(get(1),panels.slice(0,2));assert.deepEqual(get(2),panels.slice(0,4));
  for(let i=0;i<panels.length;i++)for(let j=i+1;j<panels.length;j++){
   const a=panels[i],b=panels[j];
   // organPoint's plate is unit-sphere-contained; max scale is a
   // conservative bounding radius, not a gameplay or full-rig collision test.
   const gap=Math.hypot(...a.position.map((v,k)=>v-b.position[k]))-Math.max(...a.scale)-Math.max(...b.scale);
   assert.ok(gap>.5,a.id+' / '+b.id+' gap '+gap);checked++;
  }
 }
 assert.equal(checked,1620);
});
