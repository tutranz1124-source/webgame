// Toxic Glands: accepted pulse and target-bound status, never a damaging zone.
const CAP=12,PULSE_CAP=4,PULSE_TIME=.35;
const id=n=>Number.isSafeInteger(n)&&n>0;
export function toxicContract(stats,rules){
 if(typeof stats!=='function'||rules?.cap!==CAP||!Number.isInteger(rules.ticks)||rules.ticks<1||!Number.isFinite(rules.tickInterval)||rules.tickInterval<=0)return null;
 const ranks=[1,2,3,4,5].map(stats);
 if(ranks.some(s=>!Number.isFinite(s?.radius)||s.radius<=0||!Number.isFinite(s.damage)||s.damage<=0))return null;
 return Object.freeze({ranks:Object.freeze(ranks.map(({radius,damage})=>Object.freeze({radius,damage}))),ticks:rules.ticks});
}
export function toxicEnabled(params,g08,core,contract){
 const p=core?.prototype;
 return !!contract&&!!g08&&params.get('practice')==='1'&&params.get('toxicGlands')==='1'&&typeof Object.getOwnPropertyDescriptor(p??{},'toxicExposureSnapshots')?.get==='function'&&typeof p.drainToxicCues==='function';
}
export function acceptedToxicExposures(rows,time,contract){
 if(!Array.isArray(rows)||!Number.isFinite(time)||!contract)return [];
 const ids=new Set(),targets=new Set(),out=[];
 for(const r of rows.slice(0,CAP)){
  if(!r||!id(r.id)||!id(r.targetId)||ids.has(r.id)||targets.has(r.targetId)||![r.x,r.y,r.born,r.nextTick].every(Number.isFinite)||r.born>time||r.nextTick<=r.born||!Number.isInteger(r.ticksLeft)||r.ticksLeft<1||r.ticksLeft>contract.ticks||!contract.ranks.some(s=>s.damage===r.damage))continue;
  ids.add(r.id);targets.add(r.targetId);out.push({id:r.id,targetId:r.targetId,born:r.born,nextTick:r.nextTick,ticksLeft:r.ticksLeft,damage:r.damage,x:r.x,y:r.y});
 }return out;
}
export function createToxicReader(contract){
 let exposures=[],pulses=[],seen=new Set(),last=null;
 function clear(){exposures=[];pulses=[];seen.clear();last=null;}
 return {clear,sample(sim){
  const time=sim.elapsed;if(!Number.isFinite(time)||sim.defeated||sim.runResult||sim.runPhase==='settlement'){clear();return;}
  if(last!==null&&time<last)clear();last=time;
  exposures=acceptedToxicExposures(sim.toxicExposureSnapshots,time,contract);
  pulses=pulses.filter(r=>time-r.born<PULSE_TIME);
  const cues=sim.drainToxicCues();if(!Array.isArray(cues))return;
  for(const r of cues.slice(-128)){
   if(!r||!id(r.id)||seen.has(r.id)||![r.x,r.y,r.born].every(Number.isFinite)||r.born>time||time-r.born>=PULSE_TIME||!contract?.ranks.some(s=>s.radius===r.radius)||!Array.isArray(r.targetIds)||r.targetIds.length<1||r.targetIds.length>CAP||!r.targetIds.every(id)||new Set(r.targetIds).size!==r.targetIds.length)continue;
   seen.add(r.id);if(seen.size>256)seen.delete(seen.values().next().value);
   pulses.push({id:r.id,born:r.born,x:r.x,y:r.y,radius:r.radius,targetIds:[...r.targetIds]});
  }pulses=pulses.slice(-PULSE_CAP);
 },snapshot(){return {exposures:exposures.map(r=>({...r})),pulses:pulses.map(r=>({...r,targetIds:[...r.targetIds]}))};}};
}
export function createToxicHost({THREE,scene,enabled,contract}){
 const reader=createToxicReader(contract),nodes=[];let disposed=false;
 // Short translucent purple emission rings distinguish player poison from hostile warnings.
 const exposureGeo=enabled?new THREE.RingGeometry(.65,1,20):null,pulseGeo=enabled?new THREE.RingGeometry(.82,1,48):null;
 const exposureMat=enabled?new THREE.MeshBasicMaterial({color:0xd9a3ed,transparent:true,opacity:.8,depthWrite:false}):null,pulseMat=enabled?new THREE.MeshBasicMaterial({color:0xc19bdb,transparent:true,opacity:.22,depthWrite:false}):null;
 function pool(n,g,m){return Array.from({length:n},()=>{const o=new THREE.Mesh(g,m);o.rotation.x=-Math.PI/2;o.visible=false;scene.add(o);nodes.push(o);return o;});}
 const attached=enabled?pool(CAP,exposureGeo,exposureMat):[],emission=enabled?pool(PULSE_CAP,pulseGeo,pulseMat):[];
 const hide=()=>{for(const n of nodes)n.visible=false;};
 return {sync(sim,reduced=false){
  if(!enabled||disposed)return;reader.sample(sim);hide();const s=reader.snapshot();
  for(const [i,r] of s.exposures.entries()){const n=attached[i];n.position.set(r.x,.68,r.y);n.scale.set(10,10,1);n.visible=true;}
  for(const [i,r] of s.pulses.entries()){const n=emission[i],age=(sim.elapsed-r.born)/PULSE_TIME;
   n.position.set(r.x,.35,r.y);n.scale.set(r.radius,r.radius,1);n.visible=!reduced||age<.5;
  }
 },snapshot:reader.snapshot,clear(){reader.clear();hide();},dispose(){if(disposed)return;disposed=true;reader.clear();for(const n of nodes)scene.remove(n);for(const r of [exposureGeo,pulseGeo,exposureMat,pulseMat])r?.dispose();}};
}
