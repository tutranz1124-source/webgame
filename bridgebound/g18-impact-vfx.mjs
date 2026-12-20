// D: pooled target-local visual feedback; no weapon collision inference or gameplay writes.
import {feelImpactReceipt} from './g17-feel-impacts.mjs';
import {evolvedContactVariant} from './g20-combat-cues.mjs';
import {recordIdleContact} from './g45-idle-telemetry.mjs';
const CAP=8,PARTICLES=8,LIFE=12;
const BURST_STYLES=new Set(['ultimate','timedCounter','bossBreak','chainFinisher','titanStrike','crosswind','bloodHunt','titanBrawler','flameMonk','counterGuardian','bladeDancer','stormAssassin','bloodSwordsman','apexPredator','venomReaper','shadowBeast']);
const finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
function classify(e,variant){
 const edge=feelImpactReceipt(e);if(edge)return edge;
 if(e?.kind!=='contact'||!['hit','fatal'].includes(e.result)||!Number.isFinite(e.hpDamage)||e.hpDamage<=0||e.sourceId!==0||!Number.isSafeInteger(e.targetId)||e.targetId<=0||!Number.isSafeInteger(e.attackId)||e.attackId<=0||!finite(e.targetPosition)||!finite(e.direction)||Math.abs(Math.hypot(e.direction.x,e.direction.y)-1)>1e-5)return null;
 if(!variant&&(e.definitionId!=='gauntletStraight'||![0,1].includes(e.windowId)))return null;
 return {style:variant??'gauntlet',eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,targetId:e.targetId,tick:e.tick,x:e.targetPosition.x,z:e.targetPosition.y,yaw:Math.atan2(e.direction.x,e.direction.y)};
}
export function createReforgedImpacts(T,scene,{reduced=false,deferDraw=false}={}){
 const root=new T.Group();root.name='g18-d-receipt-vfx';root.visible=false;scene.add(root);
 const ringGeometry=new T.RingGeometry(2.5,3.2,24,1,-.9,1.8),shockGeometry=new T.RingGeometry(3.0,4.2,32),sparkGeometry=new T.OctahedronGeometry(.48,0);
 const sparkMaterial=new T.MeshBasicMaterial({color:0xffffff,depthWrite:false});
 const sparks=new T.InstancedMesh(sparkGeometry,sparkMaterial,CAP*PARTICLES);sparks.frustumCulled=false;sparks.count=0;sparks.visible=false;sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(sparks);
 const slots=Array.from({length:CAP},()=>{
  const material=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  // A planar ring has no overlapping front/back surfaces: avoid the extra transparent pass.
  material.forceSinglePass=true;const ring=new T.Mesh(ringGeometry,material);ring.visible=false;root.add(ring);
  const shockMaterial=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  shockMaterial.forceSinglePass=true;const shock=new T.Mesh(shockGeometry,shockMaterial);shock.visible=false;root.add(shock);
  return {ring,material,shock,shockMaterial};
 });
 const temp=new T.Object3D(),color=new T.Color();
 let runId=null,tick=-1,cursor=0,accepted=0,disposed=false,enabled=true,quality='standard',dirty=false;
 const rows=[];
 const styles={
  gauntlet:{color:0xffc079,spread:1.3},blade:{color:0xbfeaff,spread:.75},claw:{color:0xff9d9c,spread:1},
  bladeEcho:{color:0x83fff4,spread:.48,extent:1.35,reverse:true},
  gauntletFollowup:{color:0xff9a45,spread:1.55,extent:1.22},counter:{color:0xffe19d,spread:1.8,extent:1.4},
  clawInterrupt:{color:0xffe5bd,spread:1.5,extent:1.15},clawBleed:{color:0xe25470,spread:.65,extent:1.1},
  momentum:{color:0xffb544,spread:1.9,extent:1.6},bladeDance:{color:0x74e8ff,spread:1.8,extent:1.45},
  predatorFrenzy:{color:0xff526b,spread:1.1,extent:1.45},emberFusion:{color:0xff783c,spread:1.2,extent:1.2},
  ultimate:{color:0xffefab,spread:3,extent:2.6},
  timedCounter:{color:0xfff0a6,spread:2.2,extent:2.0},bossBreak:{color:0x8effd4,spread:2.6,extent:2.25},chainFinisher:{color:0xffa654,spread:2.0,extent:1.8},
  titanStrike:{color:0xffd56c,spread:2,extent:1.85},crosswind:{color:0xa4f5ff,spread:1.8,extent:1.6,reverse:true},bloodHunt:{color:0xc653e6,spread:1.2,extent:1.6},
  titanBrawler:{color:0xffdf91,spread:2.4,extent:2.1},flameMonk:{color:0xff6327,spread:2.1,extent:1.85},counterGuardian:{color:0xe9c974,spread:1.4,extent:1.7},
  bladeDancer:{color:0x9de9ff,spread:2.2,extent:1.9,reverse:true},stormAssassin:{color:0x7eacff,spread:1.6,extent:1.9},bloodSwordsman:{color:0xe44567,spread:1.7,extent:1.75,reverse:true},
  apexPredator:{color:0xff9a48,spread:1.4,extent:1.95},venomReaper:{color:0x92e868,spread:1.4,extent:1.7},shadowBeast:{color:0xad82f1,spread:1.1,extent:1.85},
 };
 // Materialize the latest fully processed tick before the host submits its frame.
 function flush(){
  if(!dirty)return;
  dirty=false;root.visible=rows.length>0;
  let n=0;slots.forEach((slot,i)=>{const q=rows[i];slot.ring.visible=!!q;if(!q){slot.shock.visible=false;return;}
   const u=Math.max(0,Math.min(1,(tick-q.tick)/LIFE)),style=styles[q.style];
   const facing=style.reverse?q.yaw+Math.PI:q.yaw,extent=style.extent??1;
   slot.ring.position.set(q.x,2.6,q.z);slot.ring.rotation.set(-Math.PI/2,0,-facing);
   slot.ring.scale.setScalar(reduced?1:extent*(1+u*.9));slot.material.color.setHex(style.color);slot.material.opacity=(1-u)*(reduced?.3:.82);
   const burst=!!q.burst&&!reduced&&quality!=='light';
   slot.shock.visible=burst;
   if(burst){
    slot.shock.position.set(q.x,.65,q.z);slot.shock.rotation.set(-Math.PI/2,0,0);
    slot.shock.scale.setScalar(extent*(.85+u*2.2));
    slot.shockMaterial.color.setHex(style.color);slot.shockMaterial.opacity=(1-u)*(1-u)*.65;
   }
   if(reduced||quality==='light')return;
   const arc=Math.sin(u*Math.PI),fade=1-u;color.setHex(style.color);
   for(let k=0;k<PARTICLES;k++){const angle=facing+(k/(PARTICLES-1)-.5)*Math.PI*style.spread,reach=1.5+u*(4+k%3);temp.position.set(q.x+Math.sin(angle)*reach,2.8+arc*(1.8+k%3),q.z+Math.cos(angle)*reach);temp.rotation.set(u*2+k,angle,u);temp.scale.setScalar(Math.max(.001,fade*(.8+(k%3)*.35)*extent));temp.updateMatrix();sparks.setMatrixAt(n,temp.matrix);const firstColor=!sparks.instanceColor;sparks.setColorAt(n,color);if(firstColor)sparks.instanceColor.setUsage(T.DynamicDrawUsage);n++;}
  });sparks.count=n;sparks.visible=n>0;
  // Fixed ticks can outnumber renders. Upload only the final active prefix, never idle buffers.
  if(n>0){for(const [attribute,stride] of [[sparks.instanceMatrix,16],[sparks.instanceColor,3]]){attribute.clearUpdateRanges();attribute.addUpdateRange(0,n*stride);attribute.needsUpdate=true;}}
 }
 function invalidate(){dirty=true;if(!deferDraw)flush();}
 function clear(){if(rows.length){rows.length=0;invalidate();}}
 function reset(){runId=null;tick=-1;cursor=accepted=0;clear();}
 function setEnabled(on){enabled=!!on;if(!enabled)clear();}
 function setQuality(q){if(!['standard','light'].includes(q))throw RangeError('Unknown VFX quality');if(q===quality)return;quality=q;if(rows.length)invalidate();}
 function update(s,events){
  if(disposed)throw Error('VFX disposed');
  if(s.runId!==runId){reset();runId=s.runId;if(s.checkpointRestored&&events.length===0)tick=s.tick-1;}
  if(s.tick===tick){if(events.some(e=>e.runId!==runId||e.tick!==tick||e.eventId>cursor))throw Error('VFX replay gap');return;}
  if(s.tick!==tick+1)throw Error('VFX tick gap');
  let next=cursor;
  for(const e of events){if(e.runId!==runId||e.tick!==s.tick||e.eventId!==++next)throw Error('VFX receipt gap');}
  cursor=next;tick=s.tick;
  recordIdleContact(s,events);
  if(!enabled||s.status!=='running'){clear();return;}
  const hadRows=rows.length>0;
  while(rows.length&&tick-rows[0].tick>=LIFE)rows.shift();
  for(const e of events){
   const variant=evolvedContactVariant(s,e,events),q=classify(e,variant);
   if(q){if(variant)q.style=variant;if(e.result==='fatal'||BURST_STYLES.has(q.style))q.burst=true;rows.push(q);accepted++;}
  }
  if(rows.length>CAP)rows.splice(0,rows.length-CAP);
  if(hadRows||rows.length)invalidate();
 }
 function dispose(){if(disposed)return;disposed=true;dirty=false;rows.length=0;root.removeFromParent();for(const slot of slots){slot.material.dispose();slot.shockMaterial.dispose();}ringGeometry.dispose();shockGeometry.dispose();sparkGeometry.dispose();sparkMaterial.dispose();sparks.dispose();root.clear();}
 return {reset,setEnabled,setQuality,update,flush,dispose,diagnostics:()=>({runId,tick,cursor,accepted,enabled,quality,active:rows.length,particles:reduced||quality==='light'?0:rows.length*PARTICLES,rows:rows.map(q=>({...q}))})};
}
