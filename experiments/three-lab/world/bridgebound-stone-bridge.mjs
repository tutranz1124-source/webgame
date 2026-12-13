// G15C04: stone bridge art, not a battlefield or ingress simulator.
// Input is A's authoritative bounds and BRIDGEBOUND_ANCHORS.
// Gameplay x/y => world x/z. Deck surface y=0. No generated spawn slots.
const PALETTE=Object.freeze({deck:0x55555a,paving:0x727171,wall:0x42464c,ledge:0x87837b,support:0x343940});
const finite=Number.isFinite;
export function bridgeboundStoneLayout(bounds,anchors,{quality='high',holdProfile='classic'}={}){
 const {minX,maxX,minZ,maxZ}=bounds??{},w=maxX-minX,d=maxZ-minZ;
 if(![minX,maxX,minZ,maxZ,w,d].every(finite)||w<64||d<64||w>1000||d>1000||Math.max(...[minX,maxX,minZ,maxZ].map(Math.abs))>100000)throw RangeError('Invalid bridge bounds');
 if(!['classic','stonebackSplit'].includes(holdProfile)||!['high','low'].includes(quality)||!Array.isArray(anchors)||anchors.length<1||anchors.length>12)throw RangeError('Invalid bridge art options');
 const ids=new Set(),entries=anchors.map(a=>{
  const sign=a?.side==='north'?-1:a?.side==='south'?1:0;
  const x=a?.landing?.x,z=a?.landing?.y,edge=sign<0?minZ:maxZ;
  if(!Number.isSafeInteger(a?.index)||a.index<0||ids.has(a.index)||!sign||![x,z,a.edgeZ].every(finite)||a.edgeZ!==edge||x<=minX+14||x>=maxX-14||z<=minZ||z>=maxZ||(z-edge)*sign>=0)throw RangeError('Invalid authoritative ingress anchor');
  ids.add(a.index);
  // Fixed art-only handhold ledges below the walkable plane. The animation
  // owner may use these coordinates, never infer admission from them.
  return Object.freeze({index:a.index,side:a.side,x,edgeZ:edge,landing:Object.freeze({x,y:z}),outward:sign,lip:Object.freeze([x,-2,edge]),grips:Object.freeze([-11,-24,-37].map(y=>Object.freeze([x,y,edge+sign*1.5])))});
 });
 for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++)if(entries[i].side===entries[j].side&&Math.abs(entries[i].x-entries[j].x)<28)throw RangeError('Overlapping ingress art anchors');
 const groups={deck:[],paving:[],wall:[],ledge:[],support:[]};
 const add=(part,x,y,z,sx,sy,sz)=>groups[part].push(Object.freeze({x,y,z,sx,sy,sz}));
 const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
 // One contiguous full-sized substrate. Pavement is inset, coplanar top.
 add('deck',cx,-3,cz,w,4,d);
 const nx=Math.ceil(w/(quality==='high'?28:56)),nz=Math.ceil(d/(quality==='high'?23:46)),dx=w/nx,dz=d/nz;
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)add('paving',minX+(i+.5)*dx,-.5,minZ+(j+.5)*dz,dx-.65,1,dz-.65);
 // Recessed seam base fills gaps just below the walkable plane, not holes.
 add('deck',cx,-.51,cz,w,1,d);
 // Recessed wall, horizontal courses and underside ribs. No rail across
 // any entry or protruding mesh at/above deck height outside the bounds.
 for(const sign of [-1,1]){
  const edge=sign<0?minZ:maxZ;
  add('wall',cx,-24,edge-sign*4,w,40,8);
  for(const y of [-8,-21,-34])add('wall',cx,y,edge-sign*1.5,w,2,3);
  for(const e of entries.filter(a=>a.outward===sign)){
   if(holdProfile==='stonebackSplit'){
    // Paired outboard holds leave a central channel for the brow and torso.
    // Same heights/depth, art-only; classic remains the shipped default.
    for(const [x,y,z] of e.grips)for(const s of [-1,1])add('ledge',x+s*12,y-1,z,7,2,3);
    for(const s of [-1,1])add('ledge',e.x+s*12,-3,edge+sign*1.5,8,2,3);
   }else{
    for(const [x,y,z] of e.grips)add('ledge',x,y-1,z,24,2,3);
    add('ledge',e.x,-3,edge+sign*1.5,26,2,3);
   }
  }
 }
 // Segmented underside arch silhouette: piers and corbelled steps, all
 // underneath deck; no claim of structural engineering or collision.
 const spans=quality==='high'?4:3,span=w/spans;
 for(let i=0;i<=spans;i++){
  const x=minX+i*span,px=Math.max(minX+6,Math.min(maxX-6,x));
  add('support',px,-66,cz,12,48,d*.72);
  for(let k=0;k<3;k++)add('support',px,-43+k*6,cz,Math.min(span*.82,18+k*13),8,d*.78);
 }
 for(const k of Object.keys(groups))Object.freeze(groups[k]);
 return Object.freeze({bounds:Object.freeze({minX,maxX,minZ,maxZ}),entries:Object.freeze(entries),groups:Object.freeze(groups),quality,drawBudget:5,instanceCount:Object.values(groups).reduce((n,a)=>n+a.length,0)});
}
export function createBridgeboundStoneBridge(THREE,scene,bounds,anchors,options={}){
 const layout=bridgeboundStoneLayout(bounds,anchors,options),group=new THREE.Group(),owned=[],matrix=new THREE.Object3D();
 let disposed=false;group.name='bridgebound-stone-bridge';
 const own=x=>(owned.push(x),x);
 function dispose(){if(disposed)return;disposed=true;group.removeFromParent();const errors=[];for(const r of owned.reverse())try{r.dispose();}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'Stone bridge cleanup failed');}
 try{
  const geometry=own(new THREE.BoxGeometry(1,1,1));
  for(const [part,rows] of Object.entries(layout.groups)){
   if(!rows.length)continue;
   const mat=own(new THREE.MeshStandardMaterial({color:PALETTE[part],roughness:.92,metalness:0}));
   const mesh=own(new THREE.InstancedMesh(geometry,mat,rows.length));mesh.name='bridgebound-'+part;
   for(let i=0;i<rows.length;i++){
    const a=rows[i];matrix.position.set(a.x,a.y,a.z);matrix.scale.set(a.sx,a.sy,a.sz);matrix.updateMatrix();mesh.setMatrixAt(i,matrix.matrix);
    if(part==='paving'){const shade=.87+((i*17)%11)/100;mesh.setColorAt(i,new THREE.Color(shade,shade,shade));}
   }
   mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);
  }
  scene.add(group);return {group,layout,dispose};
 }catch(e){try{dispose();}catch(err){throw new AggregateError([e,err],'Stone bridge creation failed');}throw e;}
}
