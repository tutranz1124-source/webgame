// Original procedural environment dressing. All props are non-collidable.
// Stage/seed/quality are supplied by D. Unknown stage IDs fall back to laboratory.
const THEMES=Object.freeze({
 laboratory:Object.freeze({floor:0x40534e,rail:0x5b7468,accent:0xb4c89d,prop:0x78998c,fog:0x273e38,ambient:0xe4f8df,key:0xffe5bc,rim:0x83c9c2}),
 containment:Object.freeze({floor:0x3d424a,rail:0x6b7585,accent:0xe2b25c,prop:0x596477,fog:0x29303d,ambient:0xcbd9ef,key:0xffd19c,rim:0x85a9e3}),
 'goo-drain':Object.freeze({floor:0x364840,rail:0x527c6c,accent:0xa5c957,prop:0x5e9680,fog:0x24392f,ambient:0xd6eec1,key:0xffe1a0,rim:0x8ad3aa}),
 'fungal-funhouse':Object.freeze({floor:0x4a414e,rail:0x806b84,accent:0xe6b17d,prop:0xb281a4,fog:0x392c42,ambient:0xe9d2eb,key:0xffdeaa,rim:0xb8a3ee})
});
export const ART_THEME_IDS=Object.freeze(Object.keys(THEMES));
export function biomeTheme(stage){return Object.hasOwn(THEMES,stage)?THEMES[stage]:THEMES.laboratory;}
function rng(seed){let x=(Number.isSafeInteger(seed)?seed:0)>>>0;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
export function biomeLayout(stage,world,{seed=8,quality='high',depth='baseline'}={}){
 if(!Number.isFinite(world)||world<200)throw new RangeError('Invalid arena size');
 const theme=ART_THEME_IDS.includes(stage)?stage:'laboratory',random=rng(seed),count=quality==='low'?6:12;
 const layered=depth==='layered';
 const groups={rail:[],accent:[],prop:[],cap:[]};
 const add=(key,x,y,z,sx,sy,sz,ry=0)=>groups[key].push({x,y,z,sx,sy,sz,ry});
 // Tall silhouettes are strictly outside playable square. Flat warning-safe floor
 // markings stay in perimeter band and below existing telegraph plane.
 for(let side=0;side<4;side++){
  const horizontal=side%2===0,sign=side<2?-1:1,edge=sign<0?-42:world+42;
  for(let i=0;i<count;i++){
   const p=(i+.5)*world/count,jitter=(random()-.5)*Math.min(14,world/count*.2),h=18+random()*18;
   // Alternate near/far prop silhouettes, without increasing prop count.
   const far=layered&&i%2===1,outer=edge+(far?sign*34:0);
   const x=horizontal?p+jitter:outer,z=horizontal?outer:p+jitter,ry=horizontal?0:Math.PI/2;
   const height=far?h+14:h;
   if(theme==='fungal-funhouse'){add('prop',x,height*.5,z,9,height,9,ry);add('cap',x,height+6,z,27,12,27,ry);}
   else if(theme==='goo-drain'){add('prop',x,height*.5,z,18,height,18,ry);add('cap',x,height+3,z,22,6,22,ry);}
   else {const sx=layered&&theme==='containment'?14:20;add('prop',x,height*.5,z,sx,height,14,ry);add('cap',x,height+2,z,sx+3,4,17,ry);}
   const inner=sign<0?14:world-14;
   const mark=layered?Math.min(26,world/count*.65):26;
   add('accent',horizontal?p:inner,.16,horizontal?inner:p,horizontal?mark:3,.08,horizontal?3:mark);
  }
  add('rail',horizontal?world/2:edge,3,horizontal?edge:world/2,horizontal?world:5,6,horizontal?5:world);
  if(layered){
   // Two rear structural layers, both entirely outside playable X/Z bounds.
   // Broad low plinth plus narrower rear beam; no new material/geometry batch.
   const plinth=edge+sign*26,beam=edge+sign*52;
   add('rail',horizontal?world/2:plinth,2,horizontal?plinth:world/2,horizontal?world:48,4,horizontal?48:world);
   add('rail',horizontal?world/2:beam,16,horizontal?beam:world/2,horizontal?world:6,12,horizontal?6:world);
   const rim=sign<0?7:world-7;
   add('accent',horizontal?world/2:rim,.145,horizontal?rim:world/2,horizontal?world-28:1.5,.04,horizontal?1.5:world-28);
  }
 }
 return {theme,groups,...(layered?{depth:'layered'}:{})};
}
export function createBiomeDressing(THREE,scene,stage,world,options={}){
 const layout=biomeLayout(stage,world,options),theme=biomeTheme(layout.theme),group=new THREE.Group(),owned=[],transform=new THREE.Object3D();
 let disposed=false;
 const own=x=>{owned.push(x);return x;};
 function dispose(){if(disposed)return;disposed=true;scene.remove(group);const errors=[];for(const item of owned.reverse())try{item.dispose();}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'Biome cleanup failed');}
 try{
  const geometries={rail:own(new THREE.BoxGeometry(1,1,1)),accent:own(new THREE.BoxGeometry(1,1,1)),prop:own(layout.theme==='goo-drain'||layout.theme==='fungal-funhouse'?new THREE.CylinderGeometry(.5,.5,1,8):new THREE.BoxGeometry(1,1,1)),cap:own(layout.theme==='fungal-funhouse'?new THREE.SphereGeometry(.5,10,6):new THREE.BoxGeometry(1,1,1))};
  for(const key of Object.keys(layout.groups)){
   const list=layout.groups[key],material=own(new THREE.MeshStandardMaterial({color:theme[key==='cap'?'accent':key],roughness:.88})),mesh=own(new THREE.InstancedMesh(geometries[key],material,list.length));
   // Muted floor paint is decorative, not a second hazard language.
   if(layout.depth==='layered'&&key==='accent')material.color.multiplyScalar(.58);
   for(let i=0;i<list.length;i++){const p=list[i];transform.position.set(p.x,p.y,p.z);transform.scale.set(p.sx,p.sy,p.sz);transform.rotation.set(0,p.ry,0);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);}
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  scene.add(group);
  return {group,theme,layout,drawBudget:4,dispose};
 }catch(e){try{dispose();}catch(cleanup){throw new AggregateError([e,cleanup],'Biome creation failed');}throw e;}
}
