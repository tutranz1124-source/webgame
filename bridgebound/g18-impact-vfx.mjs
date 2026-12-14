// D: pooled target-local visual feedback; no weapon collision inference or gameplay writes.
import {feelImpactReceipt} from './g17-feel-impacts.mjs';
const CAP=8,PARTICLES=8,LIFE=12;
const finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
function classify(e){
 const edge=feelImpactReceipt(e);if(edge)return edge;
 if(e?.kind!=='contact'||!['hit','fatal'].includes(e.result)||!Number.isFinite(e.hpDamage)||e.hpDamage<=0||e.sourceId!==0||!Number.isSafeInteger(e.targetId)||e.targetId<=0||!Number.isSafeInteger(e.attackId)||e.attackId<=0||!finite(e.targetPosition)||!finite(e.direction)||Math.abs(Math.hypot(e.direction.x,e.direction.y)-1)>1e-5)return null;
 if(e.definitionId!=='gauntletStraight'||![0,1].includes(e.windowId))return null;
 return {style:'gauntlet',eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,targetId:e.targetId,tick:e.tick,x:e.targetPosition.x,z:e.targetPosition.y,yaw:Math.atan2(e.direction.x,e.direction.y)};
}
export function createReforgedImpacts(T,scene,{reduced=false,deferDraw=false}={}){
 const root=new T.Group();root.name='g18-d-receipt-vfx';root.visible=false;scene.add(root);
 const ringGeometry=new T.RingGeometry(2.5,3.2,24,1,-.9,1.8),sparkGeometry=new T.OctahedronGeometry(.48,0);
 const sparkMaterial=new T.MeshBasicMaterial({color:0xffffff,depthWrite:false});
 const sparks=new T.InstancedMesh(sparkGeometry,sparkMaterial,CAP*PARTICLES);sparks.frustumCulled=false;sparks.count=0;sparks.visible=false;sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(sparks);
 const slots=Array.from({length:CAP},()=>{const material=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});// A planar ring has no overlapping front/back surfaces: avoid the extra transparent pass.
  material.forceSinglePass=true;const ring=new T.Mesh(ringGeometry,material);ring.visible=false;root.add(ring);return {ring,material};});
 const temp=new T.Object3D(),color=new T.Color(),slotColors=new Array(CAP).fill(null);
 let runId=null,tick=-1,cursor=0,accepted=0,disposed=false,enabled=true,quality='standard',dirty=false;
 const rows=[];
 const styles={gauntlet:{color:0xffc079,spread:1.3},blade:{color:0xbfeaff,spread:.75},claw:{color:0xff9d9c,spread:1}};
 // Materialize the latest fully processed tick before the host submits its frame.
 function flush(){
  if(!dirty)return;
  dirty=false;root.visible=rows.length>0;
  let n=0,colorChanged=false;slots.forEach((slot,i)=>{const q=rows[i];slot.ring.visible=!!q;if(!q)return;
   const u=Math.max(0,Math.min(1,(tick-q.tick)/LIFE)),style=styles[q.style];
   slot.ring.position.set(q.x,2.6,q.z);slot.ring.rotation.set(-Math.PI/2,0,-q.yaw);
   slot.ring.scale.setScalar(reduced?1:1+u*.9);slot.material.color.setHex(style.color);slot.material.opacity=(1-u)*(reduced?.3:.82);
   if(reduced||quality==='light')return;
   const arc=Math.sin(u*Math.PI),fade=1-u,changed=slotColors[i]!==style.color;
   if(changed)color.setHex(style.color);
   for(let k=0;k<PARTICLES;k++){const angle=q.yaw+(k/(PARTICLES-1)-.5)*Math.PI*style.spread,reach=1.5+u*(4+k%3);temp.position.set(q.x+Math.sin(angle)*reach,2.8+arc*(1.8+k%3),q.z+Math.cos(angle)*reach);temp.rotation.set(u*2+k,angle,u);temp.scale.setScalar(Math.max(.001,fade*(.8+(k%3)*.35)));temp.updateMatrix();sparks.setMatrixAt(n,temp.matrix);if(changed){const firstColor=!sparks.instanceColor;sparks.setColorAt(n,color);if(firstColor)sparks.instanceColor.setUsage(T.DynamicDrawUsage);}n++;}
   if(changed){slotColors[i]=style.color;colorChanged=true;}
  });sparks.count=n;sparks.visible=n>0;
  // Fixed ticks can outnumber renders. Upload only the final active prefix, never idle buffers.
  if(n>0){const matrix=sparks.instanceMatrix;matrix.clearUpdateRanges();matrix.addUpdateRange(0,n*16);matrix.needsUpdate=true;
   // Constant style colors do not need an upload every frame. Preserve the
   // unsubmitted tail if a later flush shrinks the visible prefix.
   if(colorChanged){const attribute=sparks.instanceColor;let end=n*3;for(const range of attribute.updateRanges)end=Math.max(end,range.start+range.count);attribute.clearUpdateRanges();attribute.addUpdateRange(0,end);attribute.needsUpdate=true;}
  }
 }
 function invalidate(){dirty=true;if(!deferDraw)flush();}
 function clear(){if(rows.length){rows.length=0;invalidate();}}
 function reset(){runId=null;tick=-1;cursor=accepted=0;clear();}
 function setEnabled(on){enabled=!!on;if(!enabled)clear();}
 function setQuality(q){if(!['standard','light'].includes(q))throw RangeError('Unknown VFX quality');if(q===quality)return;quality=q;if(rows.length)invalidate();}
 function update(s,events){
  if(disposed)throw Error('VFX disposed');
  if(s.runId!==runId){reset();runId=s.runId;}
  if(s.tick===tick){if(events.some(e=>e.runId!==runId||e.tick!==tick||e.eventId>cursor))throw Error('VFX replay gap');return;}
  if(s.tick!==tick+1)throw Error('VFX tick gap');
  let next=cursor;
  for(const e of events){if(e.runId!==runId||e.tick!==s.tick||e.eventId!==++next)throw Error('VFX receipt gap');}
  cursor=next;tick=s.tick;
  if(!enabled||s.status!=='running'){clear();return;}
  const hadRows=rows.length>0;
  while(rows.length&&tick-rows[0].tick>=LIFE)rows.shift();
  for(const e of events){const q=classify(e);if(q){rows.push(q);accepted++;}}
  if(rows.length>CAP)rows.splice(0,rows.length-CAP);
  if(hadRows||rows.length)invalidate();
 }
 function dispose(){if(disposed)return;disposed=true;dirty=false;rows.length=0;root.removeFromParent();for(const slot of slots)slot.material.dispose();ringGeometry.dispose();sparkGeometry.dispose();sparkMaterial.dispose();sparks.dispose();root.clear();}
 return {reset,setEnabled,setQuality,update,flush,dispose,diagnostics:()=>({runId,tick,cursor,accepted,enabled,quality,active:rows.length,particles:reduced||quality==='light'?0:rows.length*PARTICLES,rows:rows.map(q=>({...q}))})};
}
