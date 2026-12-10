// Parasite Seeds: presentation only. Target coordinates and detonations are core-owned.
const CAP=4,RELEASE_CAP=16,RELEASE_TIME=.45;
const positiveId=n=>Number.isSafeInteger(n)&&n>0;
const point=r=>r&&positiveId(r.id)&&positiveId(r.targetId)&&[r.x,r.y,r.born].every(Number.isFinite)&&(r.generation===0||r.generation===1);
export function parasiteSeedsEnabled(params,g08,core){
 const p=core?.prototype;
 return !!g08&&params.get('practice')==='1'&&params.get('parasiteSeeds')==='1'&&typeof Object.getOwnPropertyDescriptor(p??{},'parasiteSeedSnapshots')?.get==='function'&&typeof p.drainParasiteCues==='function';
}
export function acceptedParasiteSeeds(rows,time){
 if(!Array.isArray(rows)||!Number.isFinite(time))return [];
 const ids=new Set(),targets=new Set(),out=[];
 for(const r of rows.slice(-CAP)){
  if(!point(r)||ids.has(r.id)||targets.has(r.targetId)||!Number.isFinite(r.detonatesAt)||r.detonatesAt<=time||r.born>time||r.detonatesAt<=r.born||!Number.isFinite(r.damage)||r.damage<=0)continue;
  ids.add(r.id);targets.add(r.targetId);out.push({id:r.id,targetId:r.targetId,x:r.x,y:r.y,born:r.born,detonatesAt:r.detonatesAt,damage:r.damage,generation:r.generation});
 }return out;
}
export function createParasiteReader(){
 let active=[],releases=[],seen=new Set(),lastTime=null;
 const clear=()=>{active=[];releases=[];seen.clear();lastTime=null;};
 return {clear,sample(sim){
  const time=sim.elapsed;if(!Number.isFinite(time)||sim.defeated||sim.runResult||sim.runPhase==='settlement'){clear();return;}
  if(lastTime!==null&&time<lastTime)clear();lastTime=time;
  active=acceptedParasiteSeeds(sim.parasiteSeedSnapshots,time);releases=releases.filter(r=>time-r.born<RELEASE_TIME);
  const cues=sim.drainParasiteCues();if(!Array.isArray(cues))return;
  for(const r of cues.slice(-128)){
   if(!point(r)||seen.has(r.id)||r.born>time||time-r.born>=RELEASE_TIME||!Number.isFinite(r.hpDamage)||r.hpDamage<0)continue;
   seen.add(r.id);if(seen.size>256)seen.delete(seen.values().next().value);
   releases.push({id:r.id,targetId:r.targetId,x:r.x,y:r.y,born:r.born,generation:r.generation,hpDamage:r.hpDamage});
  }releases=releases.slice(-RELEASE_CAP);
 },snapshot(){return {infections:active.map(r=>({...r})),releases:releases.map(r=>({...r}))};}};
}
export function createParasiteHost({THREE,scene,enabled}){
 const reader=createParasiteReader();let disposed=false;
 const geometry=enabled?new THREE.RingGeometry(.7,1,24):null;
 const materials=enabled?[0xc2b36b,0xa5d477,0xe3c780].map(color=>new THREE.MeshBasicMaterial({color,transparent:true,opacity:.85,depthWrite:false})):[],nodes=[];
 const create=n=>Array.from({length:n},()=>{const mesh=new THREE.Mesh(geometry,materials[0]);mesh.rotation.x=-Math.PI/2;mesh.visible=false;scene.add(mesh);nodes.push(mesh);return mesh;});
 const infections=enabled?create(CAP):[],releases=enabled?create(RELEASE_CAP):[];
 const hide=()=>{for(const n of nodes)n.visible=false;};
 return {sync(sim,reduced=false){
  if(!enabled||disposed)return;reader.sample(sim);hide();const s=reader.snapshot();
  for(const [i,r] of s.infections.entries()){const n=infections[i];n.position.set(r.x,.48,r.y);n.scale.set(12,12,1);n.material=materials[r.generation];n.visible=true;}
  // A small target-local accent, never a gameplay radius or damage indicator.
  for(const [i,r] of s.releases.entries()){const n=releases[i],age=Math.max(0,Math.min(1,(sim.elapsed-r.born)/RELEASE_TIME)),radius=reduced?18:14+age*10;n.position.set(r.x,.55,r.y);n.scale.set(radius,radius,1);n.material=materials[2];n.visible=!reduced||age<.5;}
 },snapshot:reader.snapshot,clear(){reader.clear();hide();},dispose(){if(disposed)return;disposed=true;reader.clear();for(const n of nodes)scene.remove(n);geometry?.dispose();for(const m of materials)m.dispose();}};
}
