// G14C20: focused containment battlefield, original render-only geometry.
// A owns actual play bounds; D owns camera, floor replacement and activation.
// X/Z = gameplay x/y, deck top y=0. No colliders, spawn positions or hazard semantics.
export const FOCUSED_FIELD_THEMES=Object.freeze({
 containment:Object.freeze({deck:0x303a46,frame:0x202a36,trim:0x536579}),
 biolab:Object.freeze({deck:0x30433f,frame:0x202f2d,trim:0x536d66})
});
const finite=Number.isFinite;
export function focusedFieldLayout(bounds,{theme='containment',quality='high'}={}){
 const {minX,maxX,minZ,maxZ}=bounds??{},w=maxX-minX,d=maxZ-minZ;
 if(![minX,maxX,minZ,maxZ,w,d].every(finite)||Math.max(...[minX,maxX,minZ,maxZ].map(Math.abs))>100000||w<64||d<64||w>4000||d>4000)throw RangeError('Invalid focused field bounds');
 if(!['high','low'].includes(quality))throw RangeError('Invalid focused field quality');
 const id=Object.hasOwn(FOCUSED_FIELD_THEMES,theme)?theme:'containment',x=(minX+maxX)/2,z=(minZ+maxZ)/2;
 const groups={deck:[],frame:[],trim:[]};
 const add=(key,x,y,z,sx,sy,sz)=>groups[key].push(Object.freeze({x,y,z,sx,sy,sz}));
 // Seamless dark playing surface, no in-field grid or competing hazard paint.
 add('deck',x,-2,z,w,4,d);
 // Entire structure outside actual playable footprint. Low silhouette avoids camera occlusion.
 for(const sign of [-1,1]){
  const side=x+sign*(w/2+5),end=z+sign*(d/2+5);
  add('frame',side,-2.5,z,10,5,d+20);
  add('frame',x,-2.5,end,w,5,10);
  add('trim',side,.18,z,2,.36,d);
  add('trim',x,.18,end,w,.36,2);
 }
 // Recessed mechanical support ribs below the deck, outside the combat area.
 const ribCount=quality==='low'?3:6;
 for(let i=0;i<ribCount;i++){
  const t=(i+.5)/ribCount;
  if(w>=d){const px=minX+t*w;for(const s of [-1,1])add('frame',px,-7,z+s*(d/2+8),Math.min(10,w/ribCount*.55),10,8);}
  else{const pz=minZ+t*d;for(const s of [-1,1])add('frame',x+s*(w/2+8),-7,pz,8,10,Math.min(10,d/ribCount*.55));}
 }
 for(const k of Object.keys(groups))Object.freeze(groups[k]);
 return Object.freeze({bounds:Object.freeze({minX,maxX,minZ,maxZ}),theme:id,quality,axis:w>=d?'x':'z',aspect:Math.max(w,d)/Math.min(w,d),groups:Object.freeze(groups),drawBudget:3,instanceCount:Object.values(groups).reduce((n,a)=>n+a.length,0)});
}
export function createFocusedBattlefield(THREE,scene,bounds,options={}){
 const layout=focusedFieldLayout(bounds,options),colors=FOCUSED_FIELD_THEMES[layout.theme],group=new THREE.Group(),owned=[],transform=new THREE.Object3D();let disposed=false;
 group.name='focused-containment-field';
 const own=x=>(owned.push(x),x);
 function dispose(){if(disposed)return;disposed=true;scene.remove(group);const errors=[];for(const x of owned.reverse())try{x.dispose();}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'Focused battlefield cleanup failed');}
 try{
  const box=own(new THREE.BoxGeometry(1,1,1));
  for(const key of Object.keys(layout.groups)){
   const rows=layout.groups[key],mat=own(new THREE.MeshStandardMaterial({color:colors[key],roughness:key==='deck'?.87:.72,metalness:key==='deck'?.08:.25})),mesh=own(new THREE.InstancedMesh(box,mat,rows.length));
   mesh.name='focused-field-'+key;
   for(let i=0;i<rows.length;i++){const p=rows[i];transform.position.set(p.x,p.y,p.z);transform.scale.set(p.sx,p.sy,p.sz);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);}
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  scene.add(group);return {group,layout,drawBudget:layout.drawBudget,dispose};
 }catch(error){try{dispose();}catch(cleanup){throw new AggregateError([error,cleanup],'Focused battlefield creation failed');}throw error;}
}
