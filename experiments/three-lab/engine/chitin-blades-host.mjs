// Chitin Blades: render authoritative positions, never simulate contacts.
const CAP=4,FX_CAP=16,FX_TIME=.32;
const id=n=>Number.isSafeInteger(n)&&n>0;
export function chitinContract(stats,rules){
 if(typeof stats!=='function'||!Number.isFinite(rules?.contactRadius)||rules.contactRadius<=0)return null;
 const ranks=[1,2,3,4,5].map(rank=>stats(rank));
 if(ranks.some(r=>!Number.isInteger(r?.count)||r.count<1||r.count>CAP||!Number.isFinite(r.radius)||r.radius<=0))return null;
 return Object.freeze({ranks:Object.freeze(ranks.map(({count,radius})=>Object.freeze({count,radius}))),contactRadius:rules.contactRadius});
}
export function chitinEnabled(params,g08,core,contract){
 const p=core?.prototype;
 return !!contract&&!!g08&&params.get('practice')==='1'&&params.get('chitinBlades')==='1'&&typeof Object.getOwnPropertyDescriptor(p??{},'chitinBladeSnapshots')?.get==='function'&&typeof p.drainChitinCues==='function';
}
export function acceptedChitinBlades(rows,rank,contract){
 const spec=contract?.ranks[rank-1];
 if(!Number.isInteger(rank)||!spec||!Array.isArray(rows)||rows.length!==spec.count)return [];
 const ids=new Set(),out=[];
 for(const r of rows){
  if(!r||!id(r.id)||r.id>spec.count||ids.has(r.id)||![r.angle,r.x,r.y].every(Number.isFinite)||r.radius!==spec.radius||r.contactRadius!==contract.contactRadius)return [];
  ids.add(r.id);out.push({id:r.id,angle:r.angle,x:r.x,y:r.y,radius:r.radius,contactRadius:r.contactRadius});
 }
 return out.sort((a,b)=>a.id-b.id);
}
export function createChitinReader(contract){
 let blades=[],contacts=[],seen=new Set(),lastTime=null;
 function clear(){blades=[];contacts=[];seen.clear();lastTime=null;}
 return {clear,sample(sim,batch){
  const time=sim.elapsed;
  if(!Number.isFinite(time)||sim.defeated||sim.runResult||sim.runPhase==='settlement'){clear();return;}
  if(lastTime!==null&&time<lastTime)clear();lastTime=time;
  blades=acceptedChitinBlades(sim.chitinBladeSnapshots,sim.progression?.chitinBlades,contract);
  contacts=contacts.filter(r=>time-r.born<FX_TIME);
  const cues=batch===undefined?sim.drainChitinCues():batch;if(!Array.isArray(cues))return;
  for(const r of cues.slice(-128)){
   if(!r||!id(r.id)||seen.has(r.id)||!id(r.bladeId)||r.bladeId>CAP||!id(r.targetId)||![r.x,r.y,r.born,r.hpDamage].every(Number.isFinite)||r.hpDamage<0||r.born>time||time-r.born>=FX_TIME)continue;
   seen.add(r.id);if(seen.size>256)seen.delete(seen.values().next().value);
   contacts.push({id:r.id,bladeId:r.bladeId,targetId:r.targetId,born:r.born,x:r.x,y:r.y,hpDamage:r.hpDamage});
  }
  contacts=contacts.slice(-FX_CAP);
 },snapshot(){return {blades:blades.map(r=>({...r})),contacts:contacts.map(r=>({...r}))};}};
}
export function createChitinHost({THREE,scene,enabled,contract,artFactory=null,artTransform=null,skinTextures=null,heroFactory=null}){
 const reader=createChitinReader(contract),nodes=[];let disposed=false;
 // C owns the original crescent geometry/material; this host owns one bank lifetime.
 const art=enabled&&typeof artFactory==='function'&&typeof artTransform==='function'?artFactory(THREE,skinTextures):null;
 const hero=art&&typeof heroFactory==='function'?heroFactory(THREE,skinTextures):null;
 let heroRank=0,heroTier=0,heroStep=0,heroPeak=0,heroTriangles=0;
 const bladeGeo=art?.geometry??(enabled?new THREE.ConeGeometry(9,32,4):null),contactGeo=enabled?new THREE.RingGeometry(.72,1,20):null;
 const bladeMat=art?.material??(enabled?new THREE.MeshStandardMaterial({color:0xe4d7aa,roughness:.52,metalness:0}):null);
 const borrowed=skinTextures?.materialParams();
 const contactMat=enabled?new THREE.MeshBasicMaterial({color:0xf5ce8a,transparent:true,opacity:.8,depthWrite:false}):null;
 function pool(n,g,m){return Array.from({length:n},()=>{const o=new THREE.Mesh(g,m);o.visible=false;scene.add(o);nodes.push(o);return o;});}
 const bladeNodes=enabled?pool(CAP,bladeGeo,bladeMat):[],contactNodes=enabled?pool(FX_CAP,contactGeo,contactMat):[];
 const hide=()=>{for(const n of nodes)n.visible=false;};
 return {sync(sim,reduced=false,batch){
  if(!enabled||disposed)return;
  reader.sample(sim,batch);hide();const s=reader.snapshot();heroRank=s.blades.length?sim.progression.chitinBlades:0;if(!heroRank){heroTier=heroStep=heroTriangles=0;}
  // Tangent is derived from the accepted angle, never advanced by render time.
  for(const r of s.blades){const n=bladeNodes[r.id-1];if(art){const t=artTransform(r);n.position.set(...t.position);n.rotation.set(0,t.yaw,0);n.scale.set(t.scale,t.scale,t.scale);}else{n.position.set(r.x,15,r.y);n.rotation.set(Math.PI/2,-r.angle,0,'YXZ');}n.visible=true;}
  for(const [i,r] of s.contacts.entries()){const n=contactNodes[i],age=(sim.elapsed-r.born)/FX_TIME,radius=reduced?12:10+age*8;n.position.set(r.x,.56,r.y);n.rotation.set(-Math.PI/2,0,0);n.scale.set(radius,radius,1);n.visible=!reduced||age<.5;}
 },applyHeroSurface(cue,{reduced=false,quiet=false}={}){
  if(!hero||disposed||!heroRank)return;
  const a=hero.get(heroRank,cue,{reduced,quiet});
  // The reader already applied authoritative world transforms; only replace borrowed art.
  for(const n of bladeNodes)if(n.visible){n.geometry=a.geometry;n.material=a.material;}
  heroTier=a.tier;heroStep=a.step;heroPeak=Math.max(heroPeak,heroStep);heroTriangles=(a.geometry.index?.count??0)/3;
 },heroSnapshot(){return {enabled:!!hero&&!disposed,rank:heroRank,tier:heroTier,step:heroStep,peak:heroPeak,triangles:heroTriangles,geometries:hero?.geometryCount??0,materials:hero?.materialCount??0};},
 // Diagnostic-only readback of actual visible premium meshes (not the base art bank).
 bladeReview(project){
  if(disposed||!enabled||typeof project!=='function')return [];
  return bladeNodes.flatMap((n,i)=>n.visible?[{id:i+1,mapped:!!(borrowed&&n.material.map===borrowed.map&&n.material.normalMap===borrowed.normalMap&&n.material.roughnessMap===borrowed.roughnessMap),triangles:(n.geometry.index?.count??0)/3,bounds:project(n)}]:[]);
 },
 snapshot:reader.snapshot,artSnapshot(){return {mode:!enabled||disposed?'off':art?'crescent':'fallback',mapped:!!(art&&!disposed&&borrowed&&bladeMat.map===borrowed.map&&bladeMat.normalMap===borrowed.normalMap&&bladeMat.roughnessMap===borrowed.roughnessMap),sharedGeometry:!!(enabled&&!disposed&&bladeNodes.every(n=>n.geometry===bladeGeo)),sharedMaterial:!!(enabled&&!disposed&&bladeNodes.every(n=>n.material===bladeMat)),visibleBlades:disposed?0:bladeNodes.filter(n=>n.visible).length};},clear(){reader.clear();hide();heroRank=heroTier=heroStep=heroPeak=heroTriangles=0;},dispose(){if(disposed)return;disposed=true;reader.clear();for(const n of nodes)scene.remove(n);hero?.dispose();if(art)art.dispose();else{bladeGeo?.dispose();bladeMat?.dispose();}contactGeo?.dispose();contactMat?.dispose();}};
}
