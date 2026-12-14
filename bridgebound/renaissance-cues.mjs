import {g16DefenseReceipt} from './g16-defense-receipt.mjs';
// D-only presentation. No timer rewards, stat mutation, inferred heal or block.
const ids=['vitality','fury','fortitude'];
export function createRenaissanceCueStream({capacity=8}={}){
 if(!Number.isInteger(capacity)||capacity<1||capacity>16)throw RangeError('Invalid cue capacity');
 const rows=[],incoming=[];
 let runId=null,tick=-1,cursor=0,accepted=0,evicted=0;
 function reset(){runId=null;tick=-1;cursor=accepted=evicted=0;rows.length=incoming.length=0;}
 function update(s,events){
  if(s.runId!==runId){reset();runId=s.runId;}
  if(s.tick===tick){if(events.some(e=>e.runId!==runId||e.eventId>cursor))throw Error('Cue replay gap');return;}
  if(s.tick!==tick+1)throw Error('Cue tick gap');
  let next=cursor;for(const e of events)if(e.runId!==runId||e.tick!==s.tick||e.eventId!==++next)throw Error('Cue receipt gap');
  incoming.length=0;
  if(s.status!=='running'){tick=s.tick;cursor=next;rows.length=0;return;}
  for(const e of events){
   let cue;
   if(e.kind==='blessingChosen'&&ids.includes(e.choice)){
    if(e.choice==='vitality'&&!(e.actualHeal>0))continue;
    if(e.choice!=='vitality'&&(e.buff?.id!==e.choice||e.buff.startTick!==s.tick||!(e.buff.endTick>s.tick)))continue;
    cue={kind:e.choice,eventId:e.eventId,amount:e.choice==='vitality'?e.actualHeal:null};
   }else{
    const q=g16DefenseReceipt(e);if(!q)continue;
    cue={kind:'mitigation',...q};
   }
   cue.x??=s.player.position.x;cue.z??=s.player.position.y;
   cue.startTick=s.tick;cue.endTick=s.tick+(cue.kind==='mitigation'?12:30);
   incoming.push(cue);
  }
  tick=s.tick;cursor=next;
  for(let i=rows.length-1;i>=0;i--)if(rows[i].endTick<=tick)rows.splice(i,1);
  for(const cue of incoming){
   if(rows.length===capacity){rows.shift();evicted++;}
   rows.push(cue);accepted++;
  }
  incoming.length=0;
 }
 function visitActive(visit){
  for(let i=0;i<rows.length;i++){
   const r=rows[i];
   visit(i,r.kind,r.x,r.z,(tick-r.startTick)/(r.endTick-r.startTick));
  }
  return rows.length;
 }
 return {reset,update,visitActive,read:()=>({runId,tick,cursor,accepted,evicted,rows:rows.map(r=>({...r}))})};
}
export function createRenaissanceCues(THREE,scene,{reduced=false}={}){
 const stream=createRenaissanceCueStream(),root=new THREE.Group(),geometry=new THREE.RingGeometry(11,12,32),pool=[],colors={vitality:0x75d6a0,fury:0xe8a354,fortitude:0x76b4e9,mitigation:0xb9ccde};
 root.name='d-renaissance-receipt-cues';root.visible=false;scene.add(root);let disposed=false,visible=0;
 for(let i=0;i<8;i++){const material=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});const mesh=new THREE.Mesh(geometry,material);mesh.rotation.x=-Math.PI/2;mesh.visible=false;root.add(mesh);pool.push(mesh);}
 function drawCue(i,kind,x,z,age){const m=pool[i];m.visible=true;m.position.set(x,.18+i*.015,z);m.scale.setScalar(reduced?1:1+age*.35);m.material.color.setHex(colors[kind]);m.material.opacity=(reduced?.28:.62)*(1-age);}
 function apply(){const count=stream.visitActive(drawCue);for(let i=count;i<visible;i++)pool[i].visible=false;visible=count;root.visible=count>0;}
 return {update(s,e){if(disposed)throw Error('Cue disposed');stream.update(s,e);apply();},reset(){stream.reset();apply();},diagnostics:stream.read,dispose(){if(disposed)return;disposed=true;root.removeFromParent();for(const m of pool)m.material.dispose();geometry.dispose();root.clear();}};
}
