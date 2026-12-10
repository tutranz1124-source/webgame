// Adaptive Membrane: learned source is status only; actual prevention receipts drive accents.
const FX_CAP=8,FX_TIME=.28;
const id=n=>Number.isSafeInteger(n)&&n>0;
export function adaptiveContract(rules,sources){
 if(rules?.maxRank!==3||!Number.isFinite(rules.window)||rules.window<=0||!Array.isArray(sources))return null;
 const known=sources.filter(s=>typeof s==='string'&&s!=='unknown');
 if(!known.length||new Set(known).size!==known.length)return null;
 return Object.freeze({window:rules.window,sources:Object.freeze(known)});
}
export function adaptiveEnabled(params,g08,core,contract){
 const p=core?.prototype;
 return !!contract&&!!g08&&params.get('practice')==='1'&&params.get('adaptiveMembrane')==='1'&&typeof Object.getOwnPropertyDescriptor(p??{},'adaptiveMembraneSnapshot')?.get==='function'&&typeof p.drainAdaptiveCues==='function';
}
export function acceptedAdaptation(row,time,contract){
 if(!row||!contract?.sources.includes(row.source)||![time,row.at,row.expiresAt].every(Number.isFinite)||row.at<0||row.at>time||row.expiresAt!==row.at+contract.window||time>row.expiresAt)return null;
 return {source:row.source,at:row.at,expiresAt:row.expiresAt};
}
export function createAdaptiveReader(contract){
 let learned=null,receipts=[],seen=new Set(),last=null;
 function clear(){learned=null;receipts=[];seen.clear();last=null;}
 return {clear,sample(sim){
  const time=sim.elapsed;if(!Number.isFinite(time)||sim.defeated||sim.runResult||sim.runPhase==='settlement'){clear();return;}
  if(last!==null&&time<last)clear();last=time;
  learned=acceptedAdaptation(sim.adaptiveMembraneSnapshot,time,contract);
  receipts=receipts.filter(r=>time-r.born<FX_TIME);
  const cues=sim.drainAdaptiveCues();if(!Array.isArray(cues))return;
  for(const r of cues.slice(-128)){
   if(!r||!id(r.id)||seen.has(r.id)||!contract?.sources.includes(r.source)||![r.x,r.y,r.born,r.prevented].every(Number.isFinite)||r.born<0||r.born>time||time-r.born>=FX_TIME||r.prevented<=0)continue;
   seen.add(r.id);if(seen.size>256)seen.delete(seen.values().next().value);
   receipts.push({id:r.id,born:r.born,x:r.x,y:r.y,source:r.source,prevented:r.prevented});
  }receipts=receipts.slice(-FX_CAP);
 },snapshot(){return {learned:learned?{...learned}:null,receipts:receipts.map(r=>({...r}))};}};
}
export function createAdaptiveHost({THREE,scene,enabled,contract}){
 const reader=createAdaptiveReader(contract),nodes=[];let disposed=false;
 // Small body-local green-blue chevrons on the ground, not a shield dome/hit area.
 const geometry=enabled?new THREE.RingGeometry(.78,1,6,1,0,Math.PI/3):null;
 const material=enabled?new THREE.MeshBasicMaterial({color:0x89e2c4,transparent:true,opacity:.85,depthWrite:false}):null;
 const pool=enabled?Array.from({length:FX_CAP},()=>{const o=new THREE.Mesh(geometry,material);o.visible=false;scene.add(o);nodes.push(o);return o;}):[];
 const hide=()=>{for(const n of nodes)n.visible=false;};
 return {sync(sim,reduced=false){
  if(!enabled||disposed)return;reader.sample(sim);hide();
  for(const [i,r] of reader.snapshot().receipts.entries()){
   const n=pool[i],age=(sim.elapsed-r.born)/FX_TIME,size=reduced?24:24+age*9;
   n.position.set(r.x,.94,r.y);n.rotation.set(-Math.PI/2,0,0);n.scale.set(size,size,1);n.visible=!reduced||age<.5;
  }
 },snapshot:reader.snapshot,clear(){reader.clear();hide();},dispose(){if(disposed)return;disposed=true;reader.clear();for(const n of nodes)scene.remove(n);geometry?.dispose();material?.dispose();}};
}
