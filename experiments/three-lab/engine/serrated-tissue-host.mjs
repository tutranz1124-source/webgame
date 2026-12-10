// Serrated Tissue: passive status and accepted tick receipts, no cast or damage authority.
const CAP=12,FX_CAP=16,FX_TIME=.22;
const id=n=>Number.isSafeInteger(n)&&n>0;
export function bleedContract(damage,rules){
 if(typeof damage!=='function'||rules?.cap!==CAP||rules.maxRank!==3||!Number.isInteger(rules.ticks)||rules.ticks<1)return null;
 const damages=[1,2,3].map(damage);
 if(damages.some(n=>!Number.isFinite(n)||n<=0))return null;
 return Object.freeze({damages:Object.freeze(damages),ticks:rules.ticks});
}
export function bleedEnabled(params,g08,core,contract){
 const p=core?.prototype;
 return !!contract&&!!g08&&params.get('practice')==='1'&&params.get('serratedTissue')==='1'&&typeof Object.getOwnPropertyDescriptor(p??{},'bleedExposureSnapshots')?.get==='function'&&typeof p.drainBleedCues==='function';
}
export function acceptedBleeds(rows,contract){
 if(!Array.isArray(rows)||!contract)return [];
 const ids=new Set(),targets=new Set(),out=[];
 for(const r of rows.slice(0,CAP)){
  if(!r||!id(r.id)||!id(r.targetId)||ids.has(r.id)||targets.has(r.targetId)||![r.x,r.y,r.nextTick].every(Number.isFinite)||r.nextTick<0||!Number.isInteger(r.remaining)||r.remaining<1||r.remaining>contract.ticks||!contract.damages.includes(r.damage))continue;
  ids.add(r.id);targets.add(r.targetId);out.push({id:r.id,targetId:r.targetId,nextTick:r.nextTick,remaining:r.remaining,damage:r.damage,x:r.x,y:r.y});
 }return out;
}
export function createBleedReader(contract){
 let exposures=[],ticks=[],seen=new Set(),last=null;
 function clear(){exposures=[];ticks=[];seen.clear();last=null;}
 return {clear,sample(sim){
  const time=sim.elapsed;if(!Number.isFinite(time)||sim.defeated||sim.runResult||sim.runPhase==='settlement'){clear();return;}
  if(last!==null&&time<last)clear();last=time;
  exposures=acceptedBleeds(sim.bleedExposureSnapshots,contract);
  ticks=ticks.filter(r=>time-r.born<FX_TIME);
  const cues=sim.drainBleedCues();if(!Array.isArray(cues))return;
  for(const r of cues.slice(-128)){
   if(!r||!id(r.id)||seen.has(r.id)||!id(r.exposureId)||!id(r.targetId)||![r.x,r.y,r.born,r.hpDamage].every(Number.isFinite)||r.hpDamage<0||r.born>time||time-r.born>=FX_TIME)continue;
   seen.add(r.id);if(seen.size>256)seen.delete(seen.values().next().value);
   ticks.push({id:r.id,exposureId:r.exposureId,targetId:r.targetId,born:r.born,x:r.x,y:r.y,hpDamage:r.hpDamage});
  }ticks=ticks.slice(-FX_CAP);
 },snapshot(){return {exposures:exposures.map(r=>({...r})),ticks:ticks.map(r=>({...r}))};}};
}
export function createBleedHost({THREE,scene,enabled,contract}){
 const reader=createBleedReader(contract),nodes=[];let disposed=false;
 // Amber-red diamond status, distinct from purple poison; tick accents only on actual HP damage.
 const statusGeo=enabled?new THREE.RingGeometry(.65,1,4):null,tickGeo=enabled?new THREE.RingGeometry(.58,1,8):null;
 const statusMat=enabled?new THREE.MeshBasicMaterial({color:0xe4a06b,transparent:true,opacity:.75,depthWrite:false}):null,tickMat=enabled?new THREE.MeshBasicMaterial({color:0xffc38b,transparent:true,opacity:.85,depthWrite:false}):null;
 function pool(n,g,m){return Array.from({length:n},()=>{const o=new THREE.Mesh(g,m);o.visible=false;o.rotation.x=-Math.PI/2;scene.add(o);nodes.push(o);return o;});}
 const statuses=enabled?pool(CAP,statusGeo,statusMat):[],accents=enabled?pool(FX_CAP,tickGeo,tickMat):[];
 const hide=()=>{for(const n of nodes)n.visible=false;};
 return {sync(sim,reduced=false){
  if(!enabled||disposed)return;reader.sample(sim);hide();const s=reader.snapshot();
  for(const [i,r] of s.exposures.entries()){const n=statuses[i];n.position.set(r.x,.84,r.y);n.scale.set(13,13,1);n.visible=true;}
  for(const [i,r] of s.ticks.entries()){const n=accents[i],age=(sim.elapsed-r.born)/FX_TIME,size=reduced?15:15+age*8;n.position.set(r.x,.88,r.y);n.scale.set(size,size,1);n.visible=r.hpDamage>0&&(!reduced||age<.5);}
 },snapshot:reader.snapshot,clear(){reader.clear();hide();},dispose(){if(disposed)return;disposed=true;reader.clear();for(const n of nodes)scene.remove(n);for(const r of [statusGeo,tickGeo,statusMat,tickMat])r?.dispose();}};
}
