// D cosmetic punctuation for actual Stoneback positive contact; B14 excludes slam.
export function createStonebackImpact(THREE,scene,{reduced=false}={}){
 const root=new THREE.Group();root.name='d-stoneback-impact';root.visible=false;scene.add(root);
 const geometry=new THREE.RingGeometry(.82,1,32),slots=Array.from({length:8},()=>{
  const material=new THREE.MeshBasicMaterial({color:0xe89b66,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  const mesh=new THREE.Mesh(geometry,material);mesh.rotation.x=-Math.PI/2;mesh.visible=false;root.add(mesh);return mesh;
 });
 const rows=[];
 let runId=null,cursor=0,tick=-1,accepted=0,visible=0,disposed=false;
 function reset(){runId=null;cursor=0;tick=-1;rows.length=0;accepted=visible=0;root.visible=false;for(const m of slots)m.visible=false;}
 function update(s,events){
  if(disposed)throw Error('Heavy impact disposed');
  if(s.runId!==runId){reset();runId=s.runId;}
  if(s.tick<tick||s.tick>tick+1)throw Error('Heavy impact tick gap');
  for(const e of events){
   if(e.eventId<=cursor)continue;
   if(e.runId!==runId||e.tick!==s.tick||e.eventId!==cursor+1||s.tick===tick)throw Error('Heavy impact receipt gap');
   cursor=e.eventId;
   if(e.kind!=='contact'||e.definitionId!=='stonebackSlam'||e.sourceId<=0||e.targetId!==0||!['hit','fatal'].includes(e.result)||e.hpDamage<=0)continue;
   if(![e.targetPosition.x,e.targetPosition.y,e.hpDamage,e.mitigatedDamage].every(Number.isFinite))throw Error('Invalid slam receipt');
   accepted++;rows.push({eventId:e.eventId,tick:e.tick,x:e.targetPosition.x,z:e.targetPosition.y,defended:e.mitigatedDamage>0,hpDamage:e.hpDamage});
  }
  tick=s.tick;
  if(s.status!=='running')rows.length=0;
  else{
   while(rows.length&&tick-rows[0].tick>=12)rows.shift();
   if(rows.length>slots.length)rows.splice(0,rows.length-slots.length);
  }
  root.visible=rows.length>0;
  for(let i=rows.length;i<visible;i++)slots[i].visible=false;
  for(let i=0;i<rows.length;i++){
   const m=slots[i],r=rows[i],u=(tick-r.tick)/12;m.visible=true;
   m.position.set(r.x,1.5,r.z);m.scale.setScalar(5+(reduced?2:6)*u);m.material.color.setHex(r.defended?0xc5c9ae:0xe89b66);m.material.opacity=(1-u)*(reduced?.30:.64);
  }
  visible=rows.length;
 }
 function dispose(){if(disposed)return;reset();disposed=true;root.removeFromParent();geometry.dispose();for(const m of slots)m.material.dispose();}
 return {reset,update,dispose,diagnostics:()=>({cursor,accepted,active:rows.length,rows:rows.map(r=>({...r}))})};
}
