// Acid Trail presentation consumes immutable core pool snapshots; never owns damage or lifetime.
export const MAX_ACID_POOLS=4;
export function acidTrailEnabled(params,g08,core){
 return !!g08&&params.get('practice')==='1'&&params.get('acidTrail')==='1'&&typeof Object.getOwnPropertyDescriptor(core?.prototype??{},'acidTrailPools')?.get==='function';
}
// Read the rank footprint contract once from the actual core module. Pools retain
// their deposit rank, so validate against every legal pair, not current rank.
export function acidPoolContract(stats){
 if(typeof stats!=='function')return null;
 const pairs=[];for(let rank=1;rank<=5;rank++){const s=stats(rank);if(!s||!Number.isFinite(s.radius)||s.radius<=0||!Number.isFinite(s.damage)||s.damage<=0)return null;pairs.push(Object.freeze({radius:s.radius,damage:s.damage}));}
 return Object.freeze(pairs);
}
export function acceptedAcidPools(rows,time,contract=null){
 if(!Array.isArray(rows)||!Number.isFinite(time))return [];
 const seen=new Set(),accepted=[];
 for(const p of rows.slice(-MAX_ACID_POOLS)){
  if(!p||!Number.isSafeInteger(p.id)||p.id<=0||seen.has(p.id)||![p.x,p.y,p.born,p.expiresAt,p.radius,p.damage].every(Number.isFinite)||p.born>time||p.expiresAt<=time||p.expiresAt<=p.born||p.radius<=0||p.damage<=0||(contract?!contract.some(s=>s.radius===p.radius&&s.damage===p.damage):p.radius>256))continue;
  seen.add(p.id);accepted.push({id:p.id,x:p.x,y:p.y,born:p.born,expiresAt:p.expiresAt,radius:p.radius,damage:p.damage});
 }
 return accepted;
}
export function createAcidTrailHost({THREE,scene,enabled,contract=null,artFactory=null}){
 let disposed=false,accepted=[];
 const geometry=enabled?new THREE.CircleGeometry(1,32):null,ring=enabled?new THREE.RingGeometry(.93,1,32):null;
 const fill=enabled?new THREE.MeshBasicMaterial({color:0x739c49,transparent:true,opacity:.23,depthWrite:false}):null,edge=enabled?new THREE.MeshBasicMaterial({color:0xa1d67c,transparent:true,opacity:.8,depthWrite:false}):null;
 // The optional C bank owns a single cosmetic map shared by all fill meshes.
 const art=enabled&&typeof artFactory==='function'?artFactory(THREE):null;
 if(art){fill.map=art.map;fill.needsUpdate=true;}
 const nodes=enabled?Array.from({length:MAX_ACID_POOLS},()=>{const root=new THREE.Group(),a=new THREE.Mesh(geometry,fill),b=new THREE.Mesh(ring,edge);for(const m of [a,b]){m.rotation.x=-Math.PI/2;root.add(m);}b.position.y=.015;root.visible=false;scene.add(root);return root;}):[];
 const clear=()=>{accepted=[];for(const n of nodes)n.visible=false;};
 return {sync(sim){clear();if(disposed||!enabled||sim.runResult||sim.defeated||sim.runPhase==='settlement')return 0;
  accepted=acceptedAcidPools(sim.acidTrailPools,sim.elapsed,contract);
  for(const [i,p] of accepted.entries()){const n=nodes[i];n.position.set(p.x,.22,p.y);n.scale.set(p.radius,1,p.radius);n.visible=true;}return accepted.length;
 },snapshot(){return accepted.map(p=>({...p}));},artSnapshot(){return {mapped:!!(art&&!disposed&&fill.map===art.map),textureCount:disposed?0:art?.textureCount??0,baseLevelBytes:disposed?0:art?.baseLevelBytes??0};},clear,dispose(){if(disposed)return;disposed=true;clear();for(const n of nodes)scene.remove(n);for(const r of [geometry,ring,fill,edge])r?.dispose();art?.dispose();}};
}
