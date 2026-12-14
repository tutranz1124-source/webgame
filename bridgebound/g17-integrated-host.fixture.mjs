import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';
import {createG16Run} from './g16-diagnostic.mjs';
import {feelFirstCamera,visibleDeckArea} from './g17-feel-camera.mjs';

const profile='g17OpenCrossing';
for(const weaponId of ['warGauntlets','dualBlades','claws'])test('G17 actual integrated host and authoritative core parity '+weaponId,()=>{
 const scene=new THREE.Scene(),runId='g17-integrated-'+weaponId,opts={weaponId,profile,runId,seed:0};
 const host=createThreeStarterReview(THREE,scene,opts),control=createG16Run(opts);
 let hits=0,blessings=0,earned=0,incoming=0,firstPoint=null,bootFrames=0,minBootY=Infinity,bootOverhang=0;
 const root=scene.getObjectByName('bridgebound-warrior'),boots=[];root?.traverse(o=>{if(o.isMesh&&o.name==='g15-boot')boots.push(o);});assert.equal(boots.length,2);
 const vertex=new THREE.Vector3();
 try{
  const initial=host.snapshot(),bounds=initial.bounds;
  assert.deepEqual(initial,control.snapshot());
  assert.equal(bounds.maxX-bounds.minX,540);assert.equal(bounds.maxZ-bounds.minZ,280);
  assert.equal(host.diagnostics().visual.world.profile,'openCrossing');
  assert.equal(host.diagnostics().visual.world.area,151200);
  assert.equal(host.diagnostics().visual.world.anchors,6);
  host.pause('manual',true);assert.deepEqual(host.step({autoEngage:true}),[]);assert.equal(host.snapshot().tick,0);host.pause('manual',false);
  const moves=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}];
  for(let i=0;i<18000;i++){
   const before=host.snapshot(),movement=i<240?moves[Math.floor(i/60)]:undefined;
   const intent={autoEngage:i>=240,...(movement?{movement}:{}),...earnedStarterIntent(before)};
   const events=host.step(intent),expected=control.step(intent),after=host.snapshot();
   assert.deepEqual(events,expected);assert.deepEqual(after,control.snapshot());
   assert.equal(after.tick,i+1);assert.equal(after.status,'running');
   root.updateWorldMatrix(true,true);
   for(const boot of boots){const a=boot.geometry.attributes.position;for(let k=0;k<a.count;k++){vertex.fromBufferAttribute(a,k).applyMatrix4(boot.matrixWorld);minBootY=Math.min(minBootY,vertex.y);bootOverhang=Math.max(bootOverhang,bounds.minX-vertex.x,vertex.x-bounds.maxX,bounds.minZ-vertex.z,vertex.z-bounds.maxZ);}}
   bootFrames++;
   assert.ok(minBootY>=-1e-5&&bootOverhang<=1e-5,weaponId+' actual host boot envelope at '+after.tick+': '+minBootY+'/'+bootOverhang);
   hits+=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0).length;
   incoming+=events.filter(e=>e.kind==='contact'&&e.targetId===0&&e.hpDamage>0).length;
   blessings+=events.filter(e=>e.kind==='blessingChosen').length;
   earned+=events.filter(e=>['weaponSkillPurchased','skillPurchased'].includes(e.kind)).length;
   if(firstPoint===null&&(after.skills?.some(k=>k.available)||after.weaponSkills?.some(k=>k.available)))firstPoint=after.tick;
  }
  const s=host.snapshot(),d=host.diagnostics();
  assert.equal(s.tick,18000);assert.ok(s.xp>0&&hits>0);assert.equal(blessings,12);assert.equal(bootFrames,18000);
  assert.equal(d.visual.cursor,d.report.cursor);assert.equal(d.visual.crawlerGait.continuous,true);
  assert.ok(d.visual.warrior.frames>0&&d.visual.warrior.contactFrames>0);
  for(const aspect of [1.8,.9]){
   const cam=new THREE.PerspectiveCamera(40,aspect,1,3000);
   const a=feelFirstCamera(null,s,aspect,bounds,'reference'),b=feelFirstCamera(a,s,aspect,bounds,'default');
   assert.equal(b.distance,a.distance*1.14);assert.deepEqual(a.target,b.target);
   const measure=f=>{cam.position.set(...f.position);cam.lookAt(...f.target);cam.updateMatrixWorld(true);return {hero:host.measureHero(cam,aspect*800,800),area:visibleDeckArea(THREE,cam,bounds)}};
   const x=measure(a),y=measure(b);assert.ok(x.hero?.inside&&y.hero?.inside);assert.ok(y.area>=x.area-1e-7);
   const ratio=y.hero.heightPx/x.hero.heightPx;assert.ok(ratio>.84&&ratio<.92);
  }
  console.log('G17_D_INTEGRATED '+JSON.stringify({weaponId,tick:s.tick,hp:s.player.hp,xp:s.xp,hits,incoming,earned,firstPoint,blessings,bootFrames,minBootY,bootOverhang,world:d.visual.world,warrior:d.visual.warrior,crawler:d.visual.crawlerGait}));
 }finally{host.dispose();}
 assert.equal(scene.children.length,0);
});
