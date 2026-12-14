// D presentation-only target accents. Not weapon trajectories or extra hits.
const point=p=>[p?.x,p?.y].every(Number.isFinite);
export function feelImpactReceipt(e){
 if(e?.kind!=='contact'||e.sourceId!==0||!Number.isSafeInteger(e.targetId)||e.targetId<=0||!Number.isSafeInteger(e.eventId)||e.eventId<=0||!Number.isSafeInteger(e.attackId)||e.attackId<=0||!['hit','fatal'].includes(e.result)||!Number.isFinite(e.hpDamage)||e.hpDamage<=0||!point(e.targetPosition)||!point(e.direction)||Math.abs(Math.hypot(e.direction.x,e.direction.y)-1)>1e-5)return null;
 const style=e.definitionId==='bladeCrossCut'&&e.windowId===0?'blade':e.definitionId==='clawRake'&&[0,1].includes(e.windowId)?'claw':null;
 return style?{style,eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,targetId:e.targetId,tick:e.tick,x:e.targetPosition.x,z:e.targetPosition.y,yaw:Math.atan2(e.direction.x,e.direction.y)}:null;
}
export function createFeelImpactAccents(THREE,scene,{reduced=false}={}){
 const root=new THREE.Group();root.name='g17-d-contact-accents';root.visible=false;scene.add(root);
 const bladeGeometry=new THREE.RingGeometry(3.3,4.1,20,1,-.55,1.1),clawGeometry=new THREE.BoxGeometry(.36,.22,3.6),slots=Array.from({length:8},()=>{
 const material=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}),group=new THREE.Group(),blade=new THREE.Mesh(bladeGeometry,material),claws=Array.from({length:3},(_,i)=>{const q=new THREE.Mesh(clawGeometry,material);q.position.x=(i-1)*1.25;q.rotation.y=.25;group.add(q);return q;});blade.rotation.x=-Math.PI/2;group.add(blade);root.add(group);group.visible=false;return {group,blade,claws,material};});
 let enabled=true,runId=null,tick=-1,cursor=0,accepted=0,rows=[],disposed=false;
 const clear=()=>{if(!rows.length)return;rows.length=0;root.visible=false;for(const x of slots)x.group.visible=false;};
 function reset(){runId=null;tick=-1;cursor=accepted=0;clear();}
 function setEnabled(on){enabled=!!on;if(!enabled)clear();}
 function update(s,events){if(disposed)throw Error('Impact accents disposed');if(s.runId!==runId){reset();runId=s.runId;}if(s.tick===tick){if(events.some(e=>e.runId!==runId||e.tick!==tick||e.eventId>cursor))throw Error('Impact replay gap');return;}if(s.tick!==tick+1)throw Error('Impact tick gap');
 let next=cursor;for(const e of events){if(e.runId!==runId||e.tick!==s.tick||e.eventId!==++next)throw Error('Impact receipt gap');}
 tick=s.tick;cursor=next;if(!enabled||s.status!=='running'){clear();return;}
 const hadRows=rows.length>0;while(rows.length&&tick-rows[0].tick>=9)rows.shift();
 for(const e of events){const q=feelImpactReceipt(e);if(q){rows.push(q);accepted++;if(rows.length>8)rows.shift();}}
 if(!hadRows&&!rows.length)return;root.visible=rows.length>0;
 slots.forEach((slot,i)=>{const q=rows[i];slot.group.visible=!!q;if(!q)return;const u=(tick-q.tick)/9;slot.group.position.set(q.x,2,q.z);slot.group.rotation.y=q.yaw;slot.group.scale.setScalar(reduced?1:1+u*.35);slot.blade.visible=q.style==='blade';for(const m of slot.claws)m.visible=q.style==='claw';slot.material.color.setHex(q.style==='blade'?0xd8eeff:0xffba9e);slot.material.opacity=(1-u)*(reduced?.23:.72);});
 }
 function dispose(){if(disposed)return;disposed=true;clear();root.removeFromParent();for(const s of slots)s.material.dispose();bladeGeometry.dispose();clawGeometry.dispose();root.clear();}
 return {reset,setEnabled,update,dispose,diagnostics:()=>({enabled,tick,cursor,accepted,active:rows.length,rows:rows.map(q=>({...q}))})};
}
