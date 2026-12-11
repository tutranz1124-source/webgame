// Bioelectric Horn: visualize accepted straight corridor and target receipts only.
const CAST_CAP=4,TARGET_CAP=3,CAST_TIME=.24;
const id=n=>Number.isSafeInteger(n)&&n>0;
export function hornContract(stats,rules){
 if(typeof stats!=='function'||rules?.maxTargets!==TARGET_CAP)return null;
 const ranks=[1,2,3,4,5].map(stats);
 if(ranks.some(s=>!Number.isFinite(s?.length)||s.length<=0||!Number.isFinite(s.halfWidth)||s.halfWidth<=0))return null;
 return Object.freeze(ranks.map(({length,halfWidth})=>Object.freeze({length,halfWidth})));
}
export function hornEnabled(params,g08,core,contract){
 const p=core?.prototype;
 return !!contract&&!!g08&&params.get('practice')==='1'&&params.get('bioelectricHorn')==='1'&&typeof p?.drainHornCues==='function'&&typeof Object.getOwnPropertyDescriptor(p??{},'bioelectricHornStats')?.get==='function';
}
export function acceptedHornCue(r,time,contract){
 if(!r||!id(r.id)||!Number.isFinite(time)||![r.born,r.x,r.y,r.angle].every(Number.isFinite)||r.born>time||time-r.born>=CAST_TIME||!contract?.some(s=>s.length===r.length&&s.halfWidth===r.halfWidth)||!Array.isArray(r.targets)||r.targets.length<1||r.targets.length>TARGET_CAP)return null;
 const ids=new Set(),targets=[];
 for(const t of r.targets){
  if(!t||!id(t.id)||ids.has(t.id)||![t.x,t.y,t.hpDamage].every(Number.isFinite)||t.hpDamage<0)return null;
  ids.add(t.id);targets.push({id:t.id,x:t.x,y:t.y,hpDamage:t.hpDamage});
 }
 return {id:r.id,born:r.born,x:r.x,y:r.y,angle:r.angle,length:r.length,halfWidth:r.halfWidth,targets};
}
export function hornBeamTransform(r){
 return {x:r.x+Math.cos(r.angle)*r.length/2,z:r.y+Math.sin(r.angle)*r.length/2,yaw:-r.angle,length:r.length,width:2*r.halfWidth};
}
export function createHornReader(contract){
 let casts=[],seen=new Set(),last=null;
 function clear(){casts=[];seen.clear();last=null;}
 return {clear,sample(sim,batch){
  const time=sim.elapsed;
  if(!Number.isFinite(time)||sim.defeated||sim.runResult||sim.runPhase==='settlement'){clear();return;}
  if(last!==null&&time<last)clear();last=time;
  casts=casts.filter(r=>time-r.born<CAST_TIME);
  const cues=batch===undefined?sim.drainHornCues():batch;if(!Array.isArray(cues))return;
  for(const r of cues.slice(-128)){
   const a=acceptedHornCue(r,time,contract);if(!a||seen.has(a.id))continue;
   seen.add(a.id);if(seen.size>256)seen.delete(seen.values().next().value);casts.push(a);
  }
  casts=casts.slice(-CAST_CAP);
 },snapshot(){return casts.map(r=>({...r,targets:r.targets.map(t=>({...t}))}));}};
}
export function createHornHost({THREE,scene,enabled,contract}){
 const reader=createHornReader(contract),nodes=[];let disposed=false;
 // A full-width faint corridor and a bright straight core; no target chaining.
 const box=enabled?new THREE.BoxGeometry(1,1,1):null,ring=enabled?new THREE.RingGeometry(.7,1,20):null;
 const footprintMat=enabled?new THREE.MeshBasicMaterial({color:0x7fc9ed,transparent:true,opacity:.19,depthWrite:false}):null;
 const beamMat=enabled?new THREE.MeshBasicMaterial({color:0xb7f5ff,transparent:true,opacity:.9,depthWrite:false}):null;
 const targetMat=enabled?new THREE.MeshBasicMaterial({color:0xe1faff,transparent:true,opacity:.8,depthWrite:false}):null;
 function pool(n,g,m){return Array.from({length:n},()=>{const o=new THREE.Mesh(g,m);o.visible=false;scene.add(o);nodes.push(o);return o;});}
 const footprints=enabled?pool(CAST_CAP,box,footprintMat):[],beams=enabled?pool(CAST_CAP,box,beamMat):[],targets=enabled?pool(CAST_CAP*TARGET_CAP,ring,targetMat):[];
 const hide=()=>{for(const n of nodes)n.visible=false;};
 return {sync(sim,reduced=false,batch){
  if(!enabled||disposed)return;reader.sample(sim,batch);hide();
  for(const [i,r] of reader.snapshot().entries()){
   const t=hornBeamTransform(r),age=(sim.elapsed-r.born)/CAST_TIME,visible=!reduced||age<.5;
   const f=footprints[i],b=beams[i];
   f.position.set(t.x,.42,t.z);f.rotation.set(0,t.yaw,0);f.scale.set(t.length,.12,t.width);f.visible=visible;
   b.position.set(t.x,10,t.z);b.rotation.set(0,t.yaw,0);b.scale.set(t.length,2,reduced?3:Math.max(2,6-4*age));b.visible=visible;
   for(const [j,hit] of r.targets.entries()){const n=targets[i*TARGET_CAP+j];n.position.set(hit.x,.75,hit.y);n.rotation.set(-Math.PI/2,0,0);n.scale.set(11,11,1);n.visible=visible;}
  }
 },snapshot:reader.snapshot,clear(){reader.clear();hide();},dispose(){if(disposed)return;disposed=true;reader.clear();for(const n of nodes)scene.remove(n);for(const r of [box,ring,footprintMat,beamMat,targetMat])r?.dispose();}};
}
