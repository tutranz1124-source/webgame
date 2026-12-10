// Only accepted core boss warnings are rendered. No timing, hit or damage synthesis.
const STYLES=Object.freeze({slam:0xf1ac72,reactor:0xe77c9c,inspection:0xe5cd78});
const HP=Object.freeze({slam:420,reactor:200,inspection:100});
export function bossPracticeConfig(params,g08,core,enemyDirector){
 const enabled=!!(g08&&enemyDirector&&params.get('practice')==='1'&&params.get('advancedBoss')==='1'&&params.get('benchmark')!=='1'&&typeof Object.getOwnPropertyDescriptor(core?.prototype??{},'advancedBossEnabled')?.get==='function');
 const requested=params.get('bossFixture');
 return {enabled,fixture:enabled&&Object.hasOwn(HP,requested)?requested:null};
}
export function seedBossFixture(sim,pattern,newBoss,newElite){
 if(!Object.hasOwn(HP,pattern)||!sim.advancedBossEnabled)return false;
 sim.progression.spit=0;sim.spawnTimer=1000;
 sim.enemies.push({id:90002,x:sim.position.x+60,y:sim.position.y,hp:HP[pattern],elite:newElite(),boss:newBoss()});
 return true;
}
export function bossTelegraphSpec(w,{reduced=false}={}){
 if(!w||!Object.hasOwn(STYLES,w.kind)||!Number.isSafeInteger(w.id)||w.id<0||![w.x,w.y,w.radius,w.progress].every(Number.isFinite)||w.radius<=0||w.progress<0||w.progress>1)return null;
 if(w.kind==='inspection'&&![w.endX,w.endY].every(Number.isFinite))return null;
 const {id,kind,x,y,radius,progress}=w;
 return {id,kind,x,y,radius,progress,...(kind==='inspection'?{endX:w.endX,endY:w.endY}:{}),color:STYLES[kind],opacity:reduced?.32:.24+.18*progress,outlineOpacity:reduced?.9:.75+.2*progress};
}
// Convex circle / finite capsule, including rounded ends. Exact core center/radius;
// polygons only approximate the visible edge. At most 66 boundary vertices.
export function writeBossFootprint(spec,positions){
 const {x,y,radius:r}=spec;let dx=(spec.endX??x)-x,dy=(spec.endY??y)-y,len=Math.hypot(dx,dy),n=0;
 positions.set([x+dx/2,.65,y+dy/2],0);
 const point=(cx,cy,a)=>{positions.set([cx+r*Math.cos(a),.65,cy+r*Math.sin(a)],(++n)*3);};
 if(spec.kind!=='inspection'||len===0){for(let i=0;i<64;i++)point(x,y,i*Math.PI/32);}
 else{const h=Math.atan2(dy,dx);for(let i=0;i<=32;i++)point(spec.endX,spec.endY,h-Math.PI/2+i*Math.PI/32);for(let i=0;i<=32;i++)point(x,y,h+Math.PI/2+i*Math.PI/32);}
 return n;
}
export function createBossTelegraph(THREE,scene){
 const positions=new Float32Array(67*3),attr=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage),fillGeo=new THREE.BufferGeometry(),edgeGeo=new THREE.BufferGeometry();
 fillGeo.setAttribute('position',attr);edgeGeo.setAttribute('position',attr);
 const indices=new Uint16Array(66*3);fillGeo.setIndex(new THREE.BufferAttribute(indices,1).setUsage(THREE.DynamicDrawUsage));
 const fillMat=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide}),edgeMat=new THREE.LineBasicMaterial({transparent:true,depthWrite:false});
 const fill=new THREE.Mesh(fillGeo,fillMat),edge=new THREE.LineLoop(edgeGeo,edgeMat);fill.frustumCulled=edge.frustumCulled=false;fill.renderOrder=2;edge.renderOrder=3;scene.add(fill,edge);
 let disposed=false,last=null;
 const clear=()=>{last=null;fill.visible=edge.visible=false;};
 clear();
 return {sync(w,options){
  if(disposed)return null;
  const spec=bossTelegraphSpec(w,options);if(!spec){clear();return null;}
  const n=writeBossFootprint(spec,positions);
  for(let i=0;i<n;i++)indices.set([0,i+1,(i+1)%n+1],i*3);
  attr.needsUpdate=true;fillGeo.index.needsUpdate=true;fillGeo.setDrawRange(0,n*3);edgeGeo.setDrawRange(1,n);
  fillMat.color.setHex(spec.color);edgeMat.color.setHex(spec.color);fillMat.opacity=spec.opacity;edgeMat.opacity=spec.outlineOpacity;
  fill.visible=edge.visible=true;last={...spec,vertices:n};return last;
 },clear,snapshot:()=>last&&{...last},dispose(){if(disposed)return;disposed=true;clear();scene.remove(fill,edge);fillGeo.dispose();edgeGeo.dispose();fillMat.dispose();edgeMat.dispose();}};
}
