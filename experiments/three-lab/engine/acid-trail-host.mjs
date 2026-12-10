// Acid Trail presentation consumes immutable core pool snapshots; never owns damage or lifetime.
export const MAX_ACID_POOLS=4;
export function acidTrailEnabled(params,g08,core){
 return !!g08&&params.get('practice')==='1'&&params.get('acidTrail')==='1'&&typeof Object.getOwnPropertyDescriptor(core?.prototype??{},'acidTrailPools')?.get==='function';
}
export function acceptedAcidPools(rows,time){
 if(!Array.isArray(rows)||!Number.isFinite(time))return [];
 const seen=new Set(),accepted=[];
 for(const p of rows.slice(-MAX_ACID_POOLS)){
  if(!p||!Number.isSafeInteger(p.id)||p.id<=0||seen.has(p.id)||![p.x,p.y,p.born,p.expiresAt,p.radius,p.damage].every(Number.isFinite)||p.born>time||p.expiresAt<=time||p.expiresAt<=p.born||p.radius<=0||p.radius>256||p.damage<=0)continue;
  seen.add(p.id);accepted.push({id:p.id,x:p.x,y:p.y,born:p.born,expiresAt:p.expiresAt,radius:p.radius,damage:p.damage});
 }
 return accepted;
}
export function createAcidTrailHost({THREE,scene,enabled}){
 let disposed=false,accepted=[];
 const geometry=enabled?new THREE.CircleGeometry(1,32):null,ring=enabled?new THREE.RingGeometry(.93,1,32):null;
 const fill=enabled?new THREE.MeshBasicMaterial({color:0x739c49,transparent:true,opacity:.23,depthWrite:false}):null,edge=enabled?new THREE.MeshBasicMaterial({color:0xa1d67c,transparent:true,opacity:.8,depthWrite:false}):null;
 const nodes=enabled?Array.from({length:MAX_ACID_POOLS},()=>{const root=new THREE.Group(),a=new THREE.Mesh(geometry,fill),b=new THREE.Mesh(ring,edge);for(const m of [a,b]){m.rotation.x=-Math.PI/2;root.add(m);}b.position.y=.015;root.visible=false;scene.add(root);return root;}):[];
 const clear=()=>{accepted=[];for(const n of nodes)n.visible=false;};
 return {sync(sim){clear();if(disposed||!enabled||sim.runResult||sim.defeated||sim.runPhase==='settlement')return 0;
  accepted=acceptedAcidPools(sim.acidTrailPools,sim.elapsed);
  for(const [i,p] of accepted.entries()){const n=nodes[i];n.position.set(p.x,.22,p.y);n.scale.set(p.radius,1,p.radius);n.visible=true;}return accepted.length;
 },snapshot(){return accepted.map(p=>({...p}));},clear,dispose(){if(disposed)return;disposed=true;clear();for(const n of nodes)scene.remove(n);for(const r of [geometry,ring,fill,edge])r?.dispose();}};
}
