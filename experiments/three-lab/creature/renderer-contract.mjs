// B57-B59: renderer integration seam. The core owns species, combat, and warning timing.
const variants=Object.freeze(Object.fromEntries(Object.entries({
 normal:['enemy','enemy','enemy'],charger:['biter','biter','biter'],shooter:['intern','intern','intern'],
 elite:['reject','reject','reject'],exploder:['enemy','enemy','exploder'],
 'splitter-parent':['gloopParent','enemy','gloopParent'],'splitter-child':['gloopChild','enemy','gloopChild'],
 blunder:['professor','reject','reject'],overseer:['overseer','reject','reject']
}).map(([species,[visualKind,gaitKind,personalityKind]])=>[species,Object.freeze({species,visualKind,poolKey:visualKind,gaitKind,personalityKind})])));
export function creatureRenderIdentity(species){
 // Accept the result of A's speciesOf, not a second competing gameplay classifier.
 return typeof species==='string'&&Object.hasOwn(variants,species)?variants[species]:variants.normal;
}
export function indexWarningSnapshots(snapshots){
 const index=new Map(),ambiguous=new Set();
 for(const w of Array.isArray(snapshots)?snapshots:[]){
  if(!w||!Number.isSafeInteger(w.id)||w.id<0||ambiguous.has(w.id))continue;
  if(index.has(w.id)){index.delete(w.id);ambiguous.add(w.id);}else index.set(w.id,w);
 }
 return index;
}
export function normalizeCreatureWarning(actor,w){
 if(!w||!['spawn','circle','lane'].includes(w.kind)||!Number.isFinite(w.radius)||w.radius<=0)return null;
 // Explicit coordinates must be complete. Never move a locked warning back to its actor.
 if(w.attackKind==='inspection'&&w.kind!=='lane'||['reactor','exploder'].includes(w.attackKind)&&w.kind!=='circle')return null;
 const explicit=w.x!==undefined||w.z!==undefined;
 if(!explicit&&['reactor','inspection','exploder'].includes(w.attackKind))return null;
 const x=explicit?w.x:actor?.x,z=explicit?w.z:actor?.y;
 if(![x,z].every(Number.isFinite))return null;
 const out={kind:w.kind==='spawn'?'circle':w.kind,style:w.kind==='spawn'?'spawn':'attack',x,z,radius:w.radius,progress:Math.max(0,Math.min(1,Number.isFinite(w.progress)?w.progress:0))};
 if(w.attackKind!==undefined)out.attackKind=w.attackKind;
 if(w.kind!=='lane')return out;
 const locked=w.endX!==undefined||w.endZ!==undefined;
 let endX,endZ;
 if(locked){endX=w.endX;endZ=w.endZ;}
 else{
  if(w.attackKind==='inspection'||!Number.isFinite(w.length)||w.length<0||!Number.isFinite(w.heading))return null;
  endX=x+Math.sin(w.heading)*w.length;endZ=z+Math.cos(w.heading)*w.length;
 }
 if(![endX,endZ].every(Number.isFinite))return null;
 const dx=endX-x,dz=endZ-z,length=Math.hypot(dx,dz);
 if(!Number.isFinite(length))return null;
 return {...out,endX,endZ,length,heading:length>0?Math.atan2(dx,dz):0};
}
export function runCreatureCleanup(tasks,label){
 const errors=[];
 for(const task of tasks)try{task();}catch(error){errors.push(error);}
 if(errors.length)throw new AggregateError(errors,label);
}
export function createPresentationLifecycle(actor,rigs=[]){
 if(!actor||!Array.isArray(rigs)||rigs.some(r=>!r||typeof r.reset!=='function'||typeof r.dispose!=='function'))throw new TypeError('Invalid presentation lifecycle');
 const owned=[...new Set(rigs)];let disposed=false;
 const clear=()=>{
  actor.gait=null;actor.feet=null;actor.presentationState=null;actor.enemyTransitionState=null;
  actor.detailGrowthState=null;actor.detailLevel='high';
  if(actor.warning?.root)actor.warning.root.visible=false;
 };
 return {reset(){
  if(disposed)return false;
  runCreatureCleanup([clear,...owned.map(r=>()=>r.reset())],'Creature presentation reset failed');
  return true;
 },dispose(){
  if(disposed)return false;disposed=true;
  runCreatureCleanup([clear,...owned.slice().reverse().map(r=>()=>r.dispose())],'Creature presentation disposal failed');
  return true;
 },get disposed(){return disposed;}};
}
