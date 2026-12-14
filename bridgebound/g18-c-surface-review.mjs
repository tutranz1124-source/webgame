import * as THREE from 'three';
import {createReforgedCrossing,indexCrossingSurface} from './world-pins/g18-reforged-crossing.mjs';
import {createThreeStarterReview} from './g16-three-starter.mjs';
const check=(ok,message)=>{if(!ok)throw Error(message);};
const bits=a=>new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length);
const surface=w=>w.base.group.getObjectByName('grand-crossing-surface').geometry;
window.g18SurfaceReview=()=>{
 const host=createThreeStarterReview(THREE,new THREE.Scene(),{weaponId:'warGauntlets',profile:'g17OpenCrossing',runId:'g18-c-surface',seed:0});
 const snap=host.snapshot(),renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,540);
 const camera=new THREE.PerspectiveCamera(40,960/540,1,3000);
 function scene(){const s=new THREE.Scene();s.background=new THREE.Color(0x1b232d);s.fog=new THREE.FogExp2(0x1b232d,.0017);s.add(new THREE.HemisphereLight(0xd5eaff,0x514039,2.1));const l=new THREE.DirectionalLight(0xffe4c4,2.6);l.position.set(100,180,60);s.add(l);return s;}
 const results=[];
 try{
  for(const quality of ['low','medium','high']){
   const a=scene(),b=scene(),control=createReforgedCrossing(a,snap.bounds,snap.g16.anchors,{quality,indexSurface:false}),candidate=createReforgedCrossing(b,snap.bounds,snap.g16.anchors,{quality});
   try{
    const x=surface(control),y=surface(candidate),stats=candidate.diagnostics().surfacePacking;
    check(!x.index&&y.index&&stats.indexed&&stats.after<stats.before,'packing absent '+quality+' '+JSON.stringify(stats));
    check(stats.verticesAfter*3===stats.verticesBefore*2,'corner count');
    check(JSON.stringify(control.layout)===JSON.stringify(candidate.layout),'layout changed');
    check(y.index.count===x.attributes.position.count,'triangle count');
    for(const [name,p] of Object.entries(x.attributes)){
     const q=y.getAttribute(name),u=bits(p),v=bits(q);check(q.itemSize===p.itemSize&&q.normalized===p.normalized,'attribute schema');
     for(let i=0;i<y.index.count;i++)for(let k=0;k<p.itemSize;k++){
      const before=u[i*p.itemSize+k],after=v[y.index.getX(i)*p.itemSize+k];
      check(before===after||(name==='normal'&&(before&0x7fffffff)===0&&(after&0x7fffffff)===0),'triangle attribute '+name);
     }
    }
    let frames=0;
    for(const [pos,target] of [[[0,260,320],[0,0,0]],[[190,110,170],[90,0,10]],[[-210,80,-155],[-90,0,-30]]]){
     camera.position.set(...pos);camera.lookAt(...target);camera.updateMatrixWorld(true);
     renderer.render(a,camera);const png=renderer.domElement.toDataURL(),calls=renderer.info.render.calls,tri=renderer.info.render.triangles;
     check(calls>0&&tri>0,'no render');
     renderer.render(b,camera);check(png===renderer.domElement.toDataURL()&&calls===renderer.info.render.calls&&tri===renderer.info.render.triangles,'render mismatch '+quality);frames++;
    }
    let disposed=0;y.addEventListener('dispose',()=>disposed++);candidate.dispose();candidate.dispose();check(disposed===1,'geometry disposal');
    results.push({quality,...stats,frames,pixelExact:true});
   }finally{control.dispose();candidate.dispose();}
  }
  const malformed=new THREE.BufferGeometry();const p=new THREE.Float32BufferAttribute([0,0,0,0,0,1,1,0,1,2,0,0,1,0,1,1,0,0],3);malformed.setAttribute('position',p);
  check(!indexCrossingSurface(malformed).indexed&&malformed.getAttribute('position')===p&&!malformed.index,'fail-closed topology');malformed.dispose();
  return {webgl2:renderer.capabilities.isWebGL2,results};
 }finally{host.dispose();renderer.dispose();}
};