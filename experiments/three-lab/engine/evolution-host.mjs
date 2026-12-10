import {validInterception} from './interception-effects.mjs';
// Independent A2/A3 receipt channel, presentation only.
const caps={tendril:{'':3,'long-tendril':2,'forked-tendril':5},bone:{'':36,'dense-spikes':36,'expanding-spikes':36}};
const finite=(...a)=>a.every(Number.isFinite);
export function validEvolutionReceipt(e,t){
 if(!e||!validInterception(e)||!Number.isSafeInteger(e.id)||e.id<1||!finite(e.born,e.x,e.y,t)||e.born<0||e.born>t+1e-7)return false;
 if(e.weapon==='membrane')return e.phase==='absorb'&&finite(e.absorbed)&&e.absorbed>0;
 if(typeof e.weapon!=='string'||!Object.hasOwn(caps,e.weapon)||e.phase!=='release'||!finite(e.angle,e.radius,e.halfAngle)||e.radius<=0||e.halfAngle<=0||e.halfAngle>Math.PI)return false;
 const limit=caps[e.weapon][e.specialization??''];
 return Number.isInteger(limit)&&Array.isArray(e.targets)&&e.targets.length<=limit&&(e.targets.length>0||!!e.intercepted)&&e.targets.every(p=>p&&Number.isSafeInteger(p.id)&&finite(p.x,p.y,p.hpDamage)&&p.hpDamage>=0)&&new Set(e.targets.map(p=>p.id)).size===e.targets.length;
}
export function createEvolutionHost(){
 let watermark=0,receipts=[],active=[],invalid=0;
 return {sample(sim){
  receipts=[];const t=sim.elapsed;if(!Number.isFinite(t))return receipts;
  const seen=new Set();let next=watermark;
  const batch=typeof sim.drainEvolutionCues==='function'?sim.drainEvolutionCues():[];
  for(const e of Array.isArray(batch)?batch:[]){
   if(!validEvolutionReceipt(e,t)){invalid++;continue;}
   if(e.id<=watermark||seen.has(e.id))continue;
   seen.add(e.id);next=Math.max(next,e.id);receipts.push(e);
   if(e.phase==='release')active.push(e);
  }
  watermark=next;active=sim.runResult?[]:active.filter(e=>t>=e.born&&t-e.born<(e.weapon==='tendril'?.28:.38)).slice(-24);
  return receipts;
 },response(sim){return {receipts,shield:sim.membraneShield,maxShield:sim.maxMembraneShield};},releases(){return active.slice();},reset(){watermark=invalid=0;receipts=[];active=[];},diagnostics(){return {watermark,invalid,active:active.length};}};
}
export const MAX_RELEASES=24;
export const SEGMENTS=32;
export function releaseOutline(e,out){
 const a=e.angle-e.halfAngle,step=e.halfAngle*2/SEGMENTS;
 for(let i=0;i<SEGMENTS;i++){
  const u=a+i*step,v=u+step;
  out.push(e.x+Math.cos(u)*e.radius,.85,e.y+Math.sin(u)*e.radius,e.x+Math.cos(v)*e.radius,.85,e.y+Math.sin(v)*e.radius);
 }
 if(e.halfAngle<Math.PI)for(const angle of [a,a+2*e.halfAngle])out.push(e.x,.85,e.y,e.x+Math.cos(angle)*e.radius,.85,e.y+Math.sin(angle)*e.radius);
 return out;
}
export function createEvolutionEffects({THREE,scene}){
 const batches=['tendril','bone'].map((weapon,i)=>{
  const geometry=new THREE.BufferGeometry(),positions=new Float32Array(MAX_RELEASES*(SEGMENTS+2)*6),attribute=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',attribute);geometry.setDrawRange(0,0);
  const material=new THREE.LineBasicMaterial({color:i?0xe4ddc2:0xc1a4e3,transparent:true,opacity:.85,depthWrite:false});
  const mesh=new THREE.LineSegments(geometry,material);mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);
  return {weapon,geometry,positions,attribute,material,mesh,rows:[]};
 });
 let disposed=false;
 const clear=()=>{for(const b of batches){b.mesh.visible=false;b.geometry.setDrawRange(0,0);}};
 return {sync(releases,reduced=false){
  if(disposed)return 0;clear();if(reduced)return 0;let count=0;
  for(const b of batches){b.rows.length=0;for(const e of releases.filter(e=>e.weapon===b.weapon).slice(-MAX_RELEASES)){releaseOutline(e,b.rows);count++;}
   if(b.rows.length){b.positions.set(b.rows);b.attribute.needsUpdate=true;b.geometry.setDrawRange(0,b.rows.length/3);b.mesh.visible=true;}}return count;
 },clear,dispose(){if(disposed)return;disposed=true;clear();for(const b of batches){scene.remove(b.mesh);b.geometry.dispose();b.material.dispose();}}};
}
