import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';import {feelFirstCamera,visibleDeckArea,measureHeroProjection} from './g17-feel-camera.mjs';import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';import {createFeelImpactAccents,feelImpactReceipt} from './g17-feel-impacts.mjs';import {contactSound,synthCombatSound} from './combat-audio.mjs';
const fallback={minX:330,maxX:870,minZ:460,maxZ:740};
test('camera exact +14 percent at desktop and portrait, no same-tick drift',()=>{const s={runId:'g17-camera',tick:0,bounds:fallback,player:{position:{x:600,y:600}},creatures:[]};for(const aspect of [1.8,.9]){const base=feelFirstCamera(null,s,aspect,fallback,'reference'),wide=feelFirstCamera(base,s,aspect,fallback,'default');assert.equal(wide.distance,base.distance*1.14);assert.deepEqual(wide.target,base.target);assert.deepEqual(feelFirstCamera(wide,s,aspect,fallback,'default'),wide);assert.equal(feelFirstCamera(wide,s,aspect,fallback,'reference').distance,base.distance);const moved={...s,tick:1,player:{position:{x:599,y:600}}};assert.deepEqual(feelFirstCamera(wide,moved,aspect,fallback,'default').baseline,feelFirstCamera(base,moved,aspect,fallback,'reference').baseline);}});
for(const weaponId of ['warGauntlets','dualBlades','claws'])test('actual hero projection and receipt-only feedback '+weaponId,()=>{const scene=new THREE.Scene(),h=createThreeStarterReview(THREE,scene,{weaponId,runId:'g17-feel-'+weaponId,continuousCrawler:true}),fx=createFeelImpactAccents(THREE,scene);let hits=0,accents=0;try{fx.update(h.snapshot(),[]);for(let i=0;i<2400;i++){const ev=h.step({autoEngage:true,...earnedStarterIntent(h.snapshot())});fx.update(h.snapshot(),ev);for(const e of ev){if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0){hits++;const q=feelImpactReceipt(e);if(q){accents++;assert.ok(contactSound(e,{feelFirst:true}));}}}}assert.ok(hits>0);assert.equal(fx.diagnostics().accepted,accents);assert.equal(fx.diagnostics().cursor,h.diagnostics().report.cursor);assert.equal(accents>0,weaponId!=='warGauntlets');const rows=[];for(const aspect of [1.8,.9]){const cam=new THREE.PerspectiveCamera(40,aspect,1,3000);let prior=null;for(const mode of ['reference','default']){const f=feelFirstCamera(prior,h.snapshot(),aspect,fallback,mode);prior=f;cam.position.set(...f.position);cam.lookAt(...f.target);cam.updateMatrixWorld(true);const hero=h.measureHero(cam,800*aspect,800),area=visibleDeckArea(THREE,cam,h.snapshot().bounds);assert.ok(hero?.inside&&hero.heightPx>0&&area>0);rows.push({aspect,mode,hero,area,distance:f.distance});}const [a,b]=rows.slice(-2);assert.ok(b.hero.heightPx/a.hero.heightPx>.84&&b.hero.heightPx/a.hero.heightPx<.92);assert.ok(b.area>=a.area-1e-7);}console.log('G17_D_FRAMING '+JSON.stringify({weaponId,tick:h.snapshot().tick,hits,accents,rows}));}finally{fx.dispose();h.dispose();}assert.equal(scene.children.length,0);});
test('new original SFX distinct and bounded, legacy unchanged',()=>{const e={kind:'contact',sourceId:0,targetId:1,result:'hit',hpDamage:14,windowId:0,definitionId:'bladeCrossCut'};assert.equal(contactSound(e),null);assert.equal(contactSound(e,{feelFirst:true}),'bladeSlash');assert.equal(contactSound({...e,definitionId:'clawRake',windowId:1},{feelFirst:true}),'clawFollowup');assert.equal(contactSound({...e,result:'miss'},{feelFirst:true}),null);const kinds=['punch','bladeSlash','clawRake','clawFollowup','heavyThud'],samples=kinds.map(k=>synthCombatSound(k,24000));for(const s of samples){assert.equal(s[0],0);assert.equal(s.at(-1),0);assert.ok(s.every(x=>Number.isFinite(x)&&Math.abs(x)<=.5));}assert.notDeepEqual(samples[0],samples[1]);assert.notDeepEqual(samples[1],samples[2]);});

test('paused hero projection measures posed skin vertices rather than bind geometry',()=>{
 const root=new THREE.Group(),geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
 geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute([0,0,0,0,0,0,0,0,1,0,0,0],4));
 geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4));
 const material=new THREE.MeshBasicMaterial(),mesh=new THREE.SkinnedMesh(geometry,material);
 const a=new THREE.Bone(),b=new THREE.Bone();a.add(b);mesh.add(a);root.add(mesh);
 root.updateMatrixWorld(true);const skeleton=new THREE.Skeleton([a,b]);mesh.bind(skeleton);
 const camera=new THREE.OrthographicCamera(-4,4,4,-4,.1,100);camera.position.z=10;
 try{
  const before=measureHeroProjection(THREE,root,camera,800,800);
  assert.equal(before.vertices,3);assert.ok(Math.abs(before.heightPx-100)<1e-8);
  b.position.y=2;const after=measureHeroProjection(THREE,root,camera,800,800);
  assert.ok(Math.abs(after.heightPx-300)<1e-8);assert.equal(after.widthPx,before.widthPx);
  root.scale.setScalar(.95);const scaled=measureHeroProjection(THREE,root,camera,800,800);
  assert.ok(Math.abs(scaled.heightPx-285)<1e-8);
  mesh.visible=false;assert.equal(measureHeroProjection(THREE,root,camera,800,800),null);
 }finally{skeleton.dispose();geometry.dispose();material.dispose();}
});

test('fallback accents preserve bounded receipt order, expiry and fail-closed idle lifecycle',()=>{
 const scene=new THREE.Scene(),fx=createFeelImpactAccents(THREE,scene),root=scene.getObjectByName('g17-d-contact-accents');
 const s=tick=>({runId:'accents',tick,status:'running'}),e=(tick,eventId)=>({runId:'accents',tick,eventId,kind:'contact',result:'hit',hpDamage:1,sourceId:0,targetId:eventId,attackId:eventId,windowId:0,definitionId:'bladeCrossCut',targetPosition:{x:2,y:3},direction:{x:1,y:0}});
 try{fx.update(s(0),[]);assert.equal(root.visible,false);assert.throws(()=>fx.update(s(1),[e(1,1),e(1,3)]),/gap/);assert.equal(fx.diagnostics().cursor,0);assert.equal(root.visible,false);
 const events=Array.from({length:10},(_,i)=>e(1,i+1));fx.update(s(1),events);assert.equal(root.visible,true);assert.equal(fx.diagnostics().accepted,10);assert.deepEqual(fx.diagnostics().rows.map(q=>q.eventId),[3,4,5,6,7,8,9,10]);fx.update(s(1),events);assert.equal(fx.diagnostics().accepted,10);
 for(let tick=2;tick<=10;tick++)fx.update(s(tick),[]);assert.equal(root.visible,false);assert.ok(root.children.every(o=>!o.visible));fx.setEnabled(false);fx.update(s(11),[e(11,11)]);assert.equal(fx.diagnostics().cursor,11);assert.equal(fx.diagnostics().accepted,10);fx.reset();assert.equal(fx.diagnostics().cursor,0);
 }finally{fx.dispose();}assert.equal(scene.children.length,0);
});
