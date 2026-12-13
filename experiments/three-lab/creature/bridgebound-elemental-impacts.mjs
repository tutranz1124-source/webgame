// G15C10: bounded target-local elemental contact accents, not hitboxes.
// D owns authoritative event delivery, position and run lifecycle. No clock,
// damage, skill inference, synthetic contacts or secondary-damage replay.
const KINDS=Object.freeze(['fire','earth','ward']);
const LIMIT=8,PIECES=6,LIFE=Object.freeze({fire:12,earth:16,ward:12});
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const positive=n=>Number.isSafeInteger(n)&&n>0;
export function elementalContactCue(e){
 if(e?.kind!=='contact'||typeof e.runId!=='string'||!e.runId||!positive(e.eventId)||!positive(e.tick)||!positive(e.attackId)||
 !['hit','fatal'].includes(e.result)||!positive(e.hpDamage)||!point(e.targetPosition)||!point(e.direction)||Math.abs(Math.hypot(e.direction.x,e.direction.y)-1)>1e-5)return null;
 let kind;
 if(e.sourceId===0&&positive(e.targetId)&&e.definitionId==='gauntletStraight'&&['fire','earth'].includes(e.element))kind=e.element;
 else if(e.targetId===0&&positive(e.sourceId)&&e.definitionId==='crawlerBite'&&positive(e.earthMitigation))kind='ward';
 else return null;
 return Object.freeze({kind,runId:e.runId,eventId:e.eventId,attackId:e.attackId,tick:e.tick,targetId:e.targetId,
  x:e.targetPosition.x,z:e.targetPosition.y,dx:e.direction.x,dz:e.direction.y});
}
export function createBridgeboundElementalImpacts(THREE,scene){
 const root=new THREE.Group(),owned=[],batches=new Map(),transform=new THREE.Object3D();
 let runId=null,tick=-1,cursor=0,active=[],disposed=false;
 root.name='bridgebound-elemental-impacts';
 const own=r=>(owned.push(r),r);
 function clear(){active=[];for(const mesh of batches.values())mesh.count=0;}
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();clear();for(const r of owned.reverse())r.dispose();}
 try{
  for(const kind of KINDS){
   const geometry=own(kind==='fire'?new THREE.OctahedronGeometry(1):kind==='earth'?new THREE.BoxGeometry(1,1,1):new THREE.CylinderGeometry(1,1,.25,6));
   const material=own(new THREE.MeshStandardMaterial({color:kind==='fire'?0xe4a05b:kind==='earth'?0x918b73:0xb6b18a,roughness:kind==='fire'?.55:.87,metalness:kind==='fire'?.30:.08}));
   const mesh=own(new THREE.InstancedMesh(geometry,material,LIMIT*PIECES));mesh.name='elemental-impact-'+kind;mesh.count=0;mesh.frustumCulled=false;
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(mesh);batches.set(kind,mesh);
  }
  scene.add(root);
  function update(snapshot,events=[],{reduced=false}={}){
   if(disposed)throw Error('Elemental impacts disposed');
   if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||typeof snapshot.runId!=='string'||!snapshot.runId||!Number.isSafeInteger(snapshot.tick)||snapshot.tick<0||!Array.isArray(events))throw RangeError('Invalid impact frame');
   if(snapshot.runId!==runId){clear();runId=snapshot.runId;tick=-1;cursor=0;}
   if(snapshot.tick<tick)throw RangeError('Stale impact frame');
   tick=snapshot.tick;
   // D must deliver the ordered current-tick batch. Reject stale/future/cross-run
   // receipts. Equal tick replay is harmless; never fabricate missing events.
   for(const e of events){
    if(e?.runId!==runId||e.tick!==tick||!positive(e.eventId)||e.eventId<=cursor)continue;
    cursor=e.eventId;
    const cue=elementalContactCue(e);if(cue){active.push(cue);if(active.length>LIMIT)active.shift();}
   }
   active=active.filter(c=>tick-c.tick<LIFE[c.kind]).slice(-LIMIT);
   if(snapshot.status!=='running'){clear();return stats();}
   const counts={fire:0,earth:0,ward:0};
   for(const c of active){
    const age=tick-c.tick,u=age/LIFE[c.kind],pieces=reduced?3:PIECES;
    // Target-relative art anchors, not actual contact sockets or damage radius.
    // The receipt records gameplay X/Z only; height is a cosmetic choice.
    for(let i=0;i<pieces;i++){
     const angle=i*Math.PI*2/pieces+(c.eventId%7)*.13;
     const radius=(c.kind==='ward'?4.2:2.2)+(reduced?1:4)*u;
     const x=c.x+Math.cos(angle)*radius,z=c.z+Math.sin(angle)*radius;
     const y=c.kind==='fire'?12+3*Math.sin(Math.PI*u):c.kind==='ward'?17:2.8+3.5*Math.sin(Math.PI*u);
     const fade=Math.max(.12,1-u),size=(reduced?.72:1)*fade;
     transform.position.set(x,y,z);
     transform.rotation.set(c.kind==='ward'?Math.PI/2:.4+angle,angle,c.kind==='fire'?.7:angle*.4);
     if(c.kind==='fire')transform.scale.set(.9*size,2.4*size,.8*size);
     else if(c.kind==='earth')transform.scale.set(2.1*size,1.7*size,1.8*size);
     else{transform.position.x-=c.dx*4;transform.position.z-=c.dz*4;transform.scale.set(2.0*size,2.0*size,2.0*size);}
     transform.updateMatrix();batches.get(c.kind).setMatrixAt(counts[c.kind]++,transform.matrix);
    }
   }
   for(const [kind,mesh] of batches){mesh.count=counts[kind];mesh.instanceMatrix.needsUpdate=true;}
   return stats();
  }
  function stats(){return Object.freeze({runId,tick,cursor,active:active.length,instances:[...batches.values()].reduce((n,m)=>n+m.count,0),drawBudget:3});}
  return {root,update,stats,dispose};
 }catch(e){dispose();throw e;}
}
