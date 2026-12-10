import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureMorphology,morphologyDelta,VISUAL_RANK_CAPS} from './morphology.mjs';
import {createBodySurface} from './asymmetry.mjs';
import {passiveLayout} from './passive-visuals.mjs';
import {serratedGalleryFixtures} from './gallery-catalog.mjs';
import {anatomyProfile} from '../anatomy.mjs';
import {surfaceFrame} from './appendage-art.mjs';
const scale=anatomyProfile('player').core,center=[0,24,0];
const rows=p=>passiveLayout(creatureMorphology(p).body,createBodySurface(p),scale,center).filter(d=>d.id.startsWith('serrated-'));
test('Serrated Tissue is rank1–3 body-only art, not an additional weapon, organ or body multiplier',()=>{
 const base={slappy:3},old=creatureMorphology(base);assert.equal(VISUAL_RANK_CAPS.serratedTissue,3);assert.equal(rows(base).length,0);
 for(let rank=1;rank<=3;rank++){
  const plan=creatureMorphology({...base,serratedTissue:rank});assert.equal(plan.body.serratedRidges,rank);assert.deepEqual(plan.organs,old.organs);assert.deepEqual(plan.appendages,old.appendages);
  const {serratedRidges,...body}=plan.body;assert.deepEqual(body,old.body);assert.deepEqual(morphologyDelta(old,plan),{added:[],removed:[],changed:[],bodyChanged:true});
  const a=createBodySurface(base),b=createBodySurface({...base,serratedTissue:rank});
  for(let i=0;i<=24;i++){const y=i/12-1,x=Math.sqrt(1-y*y);assert.deepEqual(a.sculpt(x,y,0,'player'),b.sculpt(x,y,0,'player'));}
 }
 for(const bad of [-1,4,1.5,'1',NaN,null])assert.throws(()=>creatureMorphology({serratedTissue:bad}));
});
test('paired serrated tissue stays rooted, finite, rank-stable and separate from existing passive IDs',()=>{
 const base={slappy:3,membrane:3,regeneration:3,attack:3,health:3,speed:3};let previous=[];
 for(let rank=1;rank<=3;rank++){
  const p={...base,serratedTissue:rank},surface=createBodySurface(p),plan=creatureMorphology(p);
  const all=passiveLayout(plan.body,surface,scale,center),newRows=all.filter(d=>d.id.startsWith('serrated-'));
  assert.equal(newRows.length,2*rank);assert.equal(new Set(all.map(d=>d.id)).size,all.length);assert.deepEqual(newRows.slice(0,previous.length),previous);
  assert.deepEqual(all.filter(d=>!d.id.startsWith('serrated-')),passiveLayout(creatureMorphology(base).body,createBodySurface(base),scale,center));
  const dirs=[[.96,-.46,.36],[1,-.43,-.04],[.92,-.42,-.44]];
  for(let i=0;i<newRows.length;i++){
   const r=newRows[i],d=dirs[Math.floor(i/2)],frame=surfaceFrame(surface.sculpt,[d[0]*(i%2?1:-1),d[1],d[2]],scale,center);
   assert.deepEqual(r.position,frame.root);assert.deepEqual(r.axis,frame.normal);assert.equal(r.shape,'spur');assert.equal(r.material,'ivory');assert.equal(r.parent,'body');assert.ok(r.scale.every(v=>v>0&&v<=2));assert.ok(r.position.every(Number.isFinite));
  }previous=newRows;
 }
 assert.equal(passiveLayout({...creatureMorphology(base).body,serratedRidges:999},createBodySurface(base),scale,center).filter(d=>d.id.startsWith('serrated-')).length,0);
});
test('art fixtures use legal passive ranks and retain four-slot direct mix without synthetic bleed',()=>{
 const list=serratedGalleryFixtures();assert.equal(list.length,4);assert.equal(new Set(list.map(f=>f.id)).size,4);
 for(const f of list){assert.equal(f.mode,'idle');assert.ok(f.art);assert.ok(f.progression.slappy||f.progression.chitinBlades);assert.equal(rows(f.progression).length,f.progression.serratedTissue*2);assert.ok(!Object.hasOwn(f,'bleed'));}assert.equal(Object.keys(list.at(-1).progression).length,5);
});
