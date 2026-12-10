// A3.5 once-drained defensive receipts, never reconstructed from a retained pose.
export function validInterception(e){
 if(e?.intercepted===undefined)return true;
 const p=e.intercepted;
 return e.phase==='release'&&['kinetic','tendril','bone'].includes(e.weapon)&&!!p&&Number.isSafeInteger(p.projectileId)&&p.projectileId>=0&&Number.isFinite(p.x)&&Number.isFinite(p.y);
}
export function directorEnabled(params,g08,core,ids){
 return !!(g08&&params.get('practice')==='1'&&params.get('director')==='1'&&typeof Object.getOwnPropertyDescriptor(core.prototype,'playerAttackSnapshots')?.get==='function'&&Array.isArray(ids)&&['neural','kinetic','fortress','tendril','bone'].every(id=>ids.includes(id)));
}
export function createInterceptionEffects({THREE,scene}){
 const cap=24,segments=4,positions=new Float32Array(cap*segments*6),geometry=new THREE.BufferGeometry(),attribute=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage);
 geometry.setAttribute('position',attribute);geometry.setDrawRange(0,0);
 const material=new THREE.LineBasicMaterial({color:0xf5dba1,transparent:true,opacity:.85,depthWrite:false});
 const mesh=new THREE.LineSegments(geometry,material);mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
 let active=[],marks=new Map(),total=0,last=null,peak=0,disposed=false;
 function clear(){active=[];mesh.visible=false;geometry.setDrawRange(0,0);}
 return {sync(fusion,evolution,time,{reduced=false,terminal=false}={}){
  if(disposed)return 0;
  for(const [channel,receipts] of [['fusion',fusion],['evolution',evolution]]){
   const previous=marks.get(channel)??0;let next=previous;
   for(const e of receipts){
    if(!Number.isSafeInteger(e?.id)||e.id<=next||!validInterception(e)||!e.intercepted||!Number.isFinite(e.born)||e.born>time||e.born<0)continue;
    next=e.id;total++;last={...e.intercepted,weapon:e.weapon};
    if(!reduced&&!terminal)active.push({born:e.born,...last});
   }
   marks.set(channel,next);
  }
  if(reduced||terminal){clear();return 0;}
  active=active.filter(e=>time>=e.born&&time-e.born<.24).slice(-cap);
  let offset=0;
  for(const e of active){const u=(time-e.born)/.24,r=3+u*6;
   for(let i=0;i<segments;i++){const angle=i*Math.PI/2,dx=Math.cos(angle),dz=Math.sin(angle);positions.set([e.x+dx*r*.35,12,e.y+dz*r*.35,e.x+dx*r,12+3*(1-u),e.y+dz*r],offset);offset+=6;}
  }
  geometry.setDrawRange(0,offset/3);mesh.visible=offset>0;if(offset)attribute.needsUpdate=true;peak=Math.max(peak,active.length);return active.length;
 },snapshot(){return {total,last:last&&{...last},peak};},clear,reset(){clear();marks.clear();total=peak=0;last=null;},dispose(){if(disposed)return;disposed=true;clear();scene.remove(mesh);geometry.dispose();material.dispose();}};
}
