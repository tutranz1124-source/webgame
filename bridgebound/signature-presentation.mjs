// D presentation-only, consumes B11 validated actual release envelopes.
import {advanceBridgeboundSignatures,sampleBridgeboundSignatures} from './owner-pins/three-lab/creature/animation/bridgebound-signatures.mjs';
export function createSignaturePresentation(THREE,scene,{reduced=false}={}){
 const root=new THREE.Group();root.name='bridgebound-signatures';root.visible=false;
 const resources=[],own=x=>(resources.push(x),x);
 const ring=own(new THREE.RingGeometry(.90,1,48)),shard=own(new THREE.OctahedronGeometry(1));
 const slots=[];let state=null,readiness=null,releases=0,targets=0,charges=0,disposed=false;
 for(let i=0;i<8;i++){
  const material=own(new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));
  const mesh=new THREE.Mesh(ring,material);mesh.rotation.x=-Math.PI/2;root.add(mesh);mesh.visible=false;
  const hits=Array.from({length:3},()=>{const m=new THREE.Mesh(shard,material);root.add(m);m.visible=false;return m;});
  slots.push({mesh,material,hits});
 }
 scene.add(root);
 function clear(){if(!root.visible)return;for(const x of slots){x.mesh.visible=false;for(const h of x.hits)h.visible=false;}root.visible=false;}
 function reset(){clear();state=null;readiness=null;releases=targets=charges=0;}
 function update(s,events=[]){
  if(disposed)return;
  if(!s){reset();return;}
  if(state&&state.runId!==s.runId)reset();
  const n=advanceBridgeboundSignatures(state,s,events);
  if(!n||n.gap)throw Error('Invalid signature receipt stream');
  state=n.state;readiness=n.readiness;
  releases+=n.released.length;charges+=n.charged.length;targets+=n.released.reduce((v,r)=>v+r.targets.length,0);
  clear();
  const sample=sampleBridgeboundSignatures(state,{runId:s.runId,tick:s.tick,reduced});
  root.visible=sample.releases.length>0;
  sample.releases.forEach((r,i)=>{
   const x=slots[i],fire=r.style==='heatBurst';
   x.material.color.setHex(fire?0xff963e:0xc6d2a2);x.material.opacity=r.weight*.85;
   x.mesh.position.set(r.center.x,fire?2+r.lift:1.5,r.center.y);
   x.mesh.scale.setScalar(Math.max(1,r.visualRadius));x.mesh.visible=true;
   r.targets.forEach((h,j)=>{
    const m=x.hits[j];m.position.set(h.position.x,fire?12+r.lift:5+r.lift,h.position.y);
    m.scale.setScalar(Math.max(.2,r.victimWeight*(h.fatal?4:3)));m.visible=true;
   });
  });
  return n.released;
 }
 function diagnostics(){return {cursor:state?.cursor??0,readiness,releases,charges,targets,active:slots.filter(x=>x.mesh.visible).length,instances:slots.reduce((n,x)=>n+Number(x.mesh.visible)+x.hits.filter(m=>m.visible).length,0)};}
 function dispose(){if(disposed)return;reset();disposed=true;root.removeFromParent();root.clear();for(const r of resources)r.dispose();}
 return {update,reset,diagnostics,dispose};
}
