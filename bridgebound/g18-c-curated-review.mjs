import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {decorateReforgedKnight} from '../experiments/three-lab/creature/g18-reforged-knight-art.mjs';
const check=(v,m)=>{if(!v)throw Error(m);};
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
const load=async name=>new GLTFLoader().loadAsync(new URL('./g18-local-assets/'+name,import.meta.url).href);
window.g18CuratedReview=async()=>{
 const source=await load('Knight.glb'),curated=await load('Knight.curated.glb');
 const expected=await (await fetch(new URL('./g18-local-assets/curated-manifest.json',import.meta.url))).json();
 check(source.animations.length===76&&curated.animations.length===16,'clip counts');
 check(equal(curated.animations.map(c=>c.name),expected.retainedClips),'clip order');
 let tracks=0,samples=0;
 for(const c of curated.animations){
  const old=source.animations.find(x=>x.name===c.name);
  check(old&&old.duration===c.duration&&old.tracks.length===c.tracks.length,'clip structure '+c.name);
  c.tracks.forEach((t,i)=>{const o=old.tracks[i];check(t.name===o.name&&t.ValueTypeName===o.ValueTypeName&&t.getInterpolation()===o.getInterpolation()&&equal(t.times,o.times)&&equal(t.values,o.values),'decoded track '+c.name+' '+t.name);tracks++;});
 }
 const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(640,360);document.body.append(renderer.domElement);
 const camera=new THREE.PerspectiveCamera(40,640/360,.1,100);camera.position.set(3,2.6,4);camera.lookAt(0,.8,0);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x19202b);scene.add(new THREE.HemisphereLight(0xd6eaff,0x574239,2));const light=new THREE.DirectionalLight(0xffe7ce,2.4);light.position.set(3,4,2);scene.add(light);
 const geom=new THREE.BoxGeometry(.6,1.6,.6),mat=new THREE.MeshBasicMaterial(),fallback=new THREE.Mesh(geom,mat);fallback.position.y=.8;
 const rows=[];
 try{
  for(const weaponId of ['warGauntlets','dualBlades','claws']){
   const a=clone(source.scene),b=clone(curated.scene),aa=decorateReforgedKnight(a,fallback,weaponId),bb=decorateReforgedKnight(b,fallback,weaponId);
   const ma=new THREE.AnimationMixer(a),mb=new THREE.AnimationMixer(b);
   try{
    const bones=root=>{const x=[];root.traverse(o=>{if(o.isBone)x.push(o);});return x;};
    const ba=bones(a),bc=bones(b);check(ba.length===bc.length&&ba.length>=41&&equal(ba.map(x=>x.name),bc.map(x=>x.name)),'bone inventory');
    for(const c of curated.animations){
     const x=ma.clipAction(source.animations.find(q=>q.name===c.name)),y=mb.clipAction(c);x.reset().play();y.reset().play();
     for(const u of [0,.27,.63,.91]){
      ma.setTime(c.duration*u);mb.setTime(c.duration*u);a.updateMatrixWorld(true);b.updateMatrixWorld(true);
      for(let i=0;i<ba.length;i++)check(equal(ba[i].matrix.elements,bc[i].matrix.elements),'pose mismatch '+c.name+' '+i);
      scene.add(a);renderer.render(scene,camera);check(renderer.info.render.calls>0,'no render');const before=renderer.domElement.toDataURL();const tri=renderer.info.render.triangles,calls=renderer.info.render.calls;a.removeFromParent();
      scene.add(b);renderer.render(scene,camera);check(tri===renderer.info.render.triangles&&calls===renderer.info.render.calls&&before===renderer.domElement.toDataURL(),'pixel/triangle mismatch '+weaponId+' '+c.name+' '+u);b.removeFromParent();samples++;
     }
     x.stop();y.stop();
    }
    rows.push({weaponId,clips:curated.animations.length,frames:curated.animations.length*4,bones:ba.length});
   }finally{a.removeFromParent();b.removeFromParent();ma.stopAllAction();mb.stopAllAction();ma.uncacheRoot(a);mb.uncacheRoot(b);aa.dispose();bb.dispose();for(const root of [a,b])root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose();});}
  }
 }finally{renderer.dispose();geom.dispose();mat.dispose();for(const asset of [source,curated]){const owned=new Set();asset.scene.traverse(o=>{if(o.geometry)owned.add(o.geometry);if(o.skeleton)owned.add(o.skeleton);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){owned.add(m);for(const v of Object.values(m))if(v?.isTexture)owned.add(v);}});for(const o of owned)o.dispose();}}
 return {webgl2:renderer.capabilities.isWebGL2,tracks,samples,rows,pixelExact:true};
};
