// G14C19: render the authoritative single active Spine projectile snapshot.
// Parent must use world gameplay X/Z coordinates (not the moving hero rig).
// Host owns run token, one packet drain, timing, pause, visibility and cleanup.
import {createStarterArtGeometry,returningSpineArtTransform} from './starter-weapon-art.mjs';
export function createReturningSpineArt({THREE,parent,height=12}){
 if(!THREE||!parent||typeof parent.add!=='function'||typeof parent.remove!=='function'||!Number.isFinite(height)||height<0)throw RangeError('Invalid Spine art host');
 const bank=new Map();let mesh=null,material=null,disposed=false,run=null,lastTime=-Infinity,terminalLatch=false;
 const hide=()=>{if(mesh)mesh.visible=false;};
 function reset(){hide();run=null;lastTime=-Infinity;terminalLatch=false;}
 function geometry(rank){
  if(bank.has(rank))return bank.get(rank);
  const g=createStarterArtGeometry(THREE,'returningSpine',rank);bank.set(rank,g);return g;
 }
 function apply(q){
  const g=geometry(q.rank);
  if(!mesh){
   const m=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.48,metalness:.12});
   try{const node=new THREE.Mesh(g,m);node.name='returning-spine-art';node.visible=false;parent.add(node);mesh=node;material=m;}
   catch(error){m.dispose();throw error;}
  }
  mesh.geometry=g;mesh.position.set(...q.position);mesh.rotation.set(0,q.yaw,0);mesh.scale.setScalar(q.scale);mesh.visible=true;
 }
 return {update({enabled=false,runId,time,snapshot=null,terminal=false}={}){
  if(disposed)throw Error('Spine art disposed');
  if(typeof runId!=='string'||!runId.trim()||!Number.isFinite(time)||time<0){hide();return {mode:'invalid-frame'};}
  if(run!==runId){reset();run=runId;}
  if(time<lastTime){terminalLatch=true;hide();return {mode:'clock-rollback'};}
  lastTime=time;terminalLatch=terminalLatch||terminal===true;
  if(terminalLatch||enabled!==true){hide();return {mode:terminalLatch?'terminal':'disabled'};}
  const q=returningSpineArtTransform(snapshot,{height});
  if(!q||snapshot.born>time){hide();return {mode:'inactive'};}
  apply(q);return {mode:'spine',id:q.id,attackId:q.attackId,rank:q.rank,returning:q.returning,position:q.position.slice(),yaw:q.yaw,scale:q.scale,triangles:mesh.geometry.index.count/3};
 },reset,
 dispose(){if(disposed)return;disposed=true;hide();if(mesh)parent.remove(mesh);for(const g of bank.values())g.dispose();bank.clear();material?.dispose();mesh=material=null;run=null;}
 };
}
