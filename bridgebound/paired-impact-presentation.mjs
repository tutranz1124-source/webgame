// D-owned render accents for the exact B14 paired receipt contract.
// No extra pose/recoil, hitstop, camera shift, damage, collision or audio.
import {advanceBridgeboundImpactPairs,sampleBridgeboundImpactPairs} from './owner-pins/three-lab/creature/animation/bridgebound-impact-pairs.mjs';
import {g16DefenseReceipt} from './g16-defense-receipt.mjs';
import {elementalContactCue} from '../experiments/three-lab/creature/bridgebound-elemental-impacts.mjs';
export function createPairedImpactPresentation(THREE,scene,{reduced=false}={}){
 const root=new THREE.Group();root.name='bridgebound-paired-impacts';
 const owned=[],own=r=>(owned.push(r),r);
 const streak=own(new THREE.OctahedronGeometry(1)),ring=own(new THREE.RingGeometry(.84,1,32));
 const slots=[],palette={punch:0xffd49b,followup:0xffebbe,bite:0xe48a75,guard:0xbfd2e4,ward:0xc8c8a0,guardWard:0xb7c5b1};
 let state=null,disposed=false,accepted=0,signatureSuppressed=0,elementalTargets=0,g16Accepted=0,rows=[];
 const suppressed=new Map(),elemental=new Map(),counts={};
 for(let i=0;i<16;i++){
  const make=geometry=>{
   const m=own(new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));
   const mesh=new THREE.Mesh(geometry,m);mesh.visible=false;root.add(mesh);return mesh;
  };
  const source=make(streak),target=make(ring);target.rotation.x=-Math.PI/2;
  slots.push({source,target});
 }
 scene.add(root);
 function clear(){for(const x of slots){x.source.visible=false;x.target.visible=false;}rows=[];}
 function reset(){clear();state=null;accepted=signatureSuppressed=elementalTargets=g16Accepted=0;suppressed.clear();elemental.clear();for(const k of Object.keys(counts))delete counts[k];}
 function update(s,events=[],releases=[]){
  if(disposed)return;
  if(!s){reset();return;}
  if(state?.runId!==s.runId)reset();
  // B14 accepts only running/defeat. Victory is an explicit host terminal
  // boundary, not a fake defeat or a new combat pair. Keep the receipt cursor.
  if(s.status==='victory'){
   if(s.mode!=='bridgebound'||s.version!==1||s.finale?.state!=='cleared'||!state||state.runId!==s.runId||s.tick!==state.tick+1||!Array.isArray(events))throw Error('Invalid paired impact victory boundary');
   let cursor=state.cursor;for(const e of events)if(e.runId!==s.runId||e.tick!==s.tick||e.eventId!==++cursor)throw Error('Invalid paired impact victory receipt');
   const victories=events.filter(e=>e.kind==='victory'),v=victories[0],cause=events.find(e=>e.eventId===v?.causeEventId);
   if(victories.length!==1||v.actorId!==s.finale.actorId||!cause||cause.eventId>=v.eventId||cause.result!=='fatal'||cause.targetHp!==0||!(cause.hpDamage>0)||(cause.targetId??cause.actorId)!==v.actorId)throw Error('Invalid paired impact victory join');
   state={runId:s.runId,tick:s.tick,cursor,pairs:[]};suppressed.clear();elemental.clear();clear();return;
  }
  if(!state&&s.checkpointRestored===true&&s.tick>0&&s.status==='running'&&s.creatures.length===0&&events.length===0)state={runId:s.runId,tick:s.tick-1,cursor:0,pairs:[]};
  const n=advanceBridgeboundImpactPairs(state,s,events);
  if(!n||n.gap)throw Error('Invalid paired impact receipt stream');
  // B14 omits valid G16 mitigation contacts. Supplement only the
  // crawler source streak; the existing G16 cue owns the victim ring.
  const active=new Set(s.creatures.filter(a=>a.state==='active'&&a.hp>0).map(a=>a.id));
  const extras=[];
  for(const e of events){
   const q=g16DefenseReceipt(e);
   if(!q||e.definitionId!=='crawlerBite'||e.windowId!==0||e.hand!==null||e.element!==null||n.accepted.some(a=>a.eventId===e.eventId)||e.eventId<=(state?.cursor??0))continue;
   extras.push({eventId:e.eventId,tick:e.tick,attackId:e.attackId,windowId:e.windowId,hand:e.hand,sourceId:e.sourceId,targetId:0,style:q.guard&&q.earth?'guardWard':q.earth?'ward':q.guard?'guard':'bite',victimMode:'terminal',element:null,sourcePosition:{...e.sourcePosition},targetPosition:{...e.targetPosition},direction:{...e.direction},hpDamage:e.hpDamage,guardMitigation:q.guard,earthMitigation:q.earth,fatal:e.result==='fatal',g16Defense:true,sourceLive:active.has(e.sourceId),targetLive:false});
  }
  g16Accepted+=extras.length;
  if(s.status==='running')n.state.pairs=[...n.state.pairs,...extras.filter(q=>q.sourceLive)].sort((a,b)=>a.eventId-b.eventId).slice(-16);
  state=n.state;
  const origins=new Set(releases.map(r=>r.originEventId));
  const byId=new Map(events.map(e=>[e.eventId,e]));
  for(const p of n.accepted){
   accepted++;counts[p.style]=(counts[p.style]??0)+1;
   if(origins.has(p.eventId)){suppressed.set(p.eventId,s.tick);signatureSuppressed++;}
   else if(elementalContactCue(byId.get(p.eventId))){elemental.set(p.eventId,s.tick);elementalTargets++;}
  }
  for(const map of [suppressed,elemental])for(const [id,tick] of map)if(s.tick-tick>=12)map.delete(id);
  clear();
  for(const q of sampleBridgeboundImpactPairs(state,{runId:s.runId,tick:s.tick,reduced})){
   if(suppressed.has(q.eventId))continue; // B11 owns the entire signature release accent.
   const source=q.sourceWeight>0,target=!q.g16Defense&&q.victimWeight>0&&!elemental.has(q.eventId);
   if(!source&&!target)continue;
   const slot=slots[rows.length],color=palette[q.style];
   // Source streak is an approximate presentation anchor between the two
   // authoritative centers, NOT a measured wrist/teeth contact socket.
   if(source){
    const m=slot.source,u=.40;
    m.position.set(q.sourcePosition.x+(q.targetPosition.x-q.sourcePosition.x)*u,q.sourceId===0?17:10,q.sourcePosition.y+(q.targetPosition.y-q.sourcePosition.y)*u);
    m.rotation.set(0,Math.atan2(q.direction.x,q.direction.y),0);
    m.scale.set(.85,1.1,(q.style==='followup'?7:5)*(reduced?.6:1)*(1-.45*q.age/8));
    m.material.color.setHex(color);m.material.opacity=q.sourceWeight*.85;m.visible=true;
   }
   if(target){
    const m=slot.target;const radius=(q.victimMode==='defended'?5:7)+(reduced?1:3)*q.age/12;
    m.position.set(q.targetPosition.x,1.8,q.targetPosition.y);m.scale.setScalar(radius);
    m.material.color.setHex(color);m.material.opacity=q.victimWeight*.8;m.visible=true;
   }
   rows.push({eventId:q.eventId,sourceId:q.sourceId,targetId:q.targetId,style:q.style,victimMode:q.g16Defense?'defended':q.victimMode,g16Defense:!!q.g16Defense,source,target,age:q.age});
  }
 }
 function diagnostics(){return {cursor:state?.cursor??0,accepted,signatureSuppressed,elementalTargets,g16Accepted,counts:{...counts},active:rows.length,instances:rows.reduce((n,r)=>n+Number(r.source)+Number(r.target),0),rows:rows.map(r=>({...r}))};}
 function dispose(){if(disposed)return;reset();disposed=true;root.removeFromParent();root.clear();for(const r of owned.reverse())r.dispose();}
 return {update,reset,diagnostics,dispose};
}
