// Cosmetic electrical filaments inside the accepted straight corridor.
// Never connect targets, infer damage, or drain core receipts a second time.
export const ARC_CAP=4*3*12;
const LIFE=.24,TAU=Math.PI*2;
export function arcBudget(mode,reduced=false){return reduced||mode==='minimal'?0:mode==='enhanced'?3:1;}
export function sampleHornArcs(casts,time,count,out=[]){
 out.length=0;
 if(!Array.isArray(casts)||!Number.isFinite(time)||!Number.isInteger(count)||count<=0)return out;
 for(const r of casts.slice(-4)){
  if(!r||!Number.isSafeInteger(r.id)||r.id<=0||![r.born,r.x,r.y,r.angle,r.length,r.halfWidth].every(Number.isFinite)||r.length<=0||r.halfWidth<=0)continue;
  const age=(time-r.born)/LIFE;if(age<0||age>=1)continue;
  const c=Math.cos(r.angle),s=Math.sin(r.angle),fade=1-age;
  for(let j=0;j<Math.min(3,count);j++){
   let prev=null;
   for(let i=0;i<=12;i++){
    const u=i/12,phase=(r.id%997)*.71+j*TAU/3+i*2.17+age*9;
    const lateral=r.halfWidth*.72*Math.sin(Math.PI*u)*Math.sin(phase)*fade;
    const point=[r.x+c*r.length*u-s*lateral,10+4*Math.sin(Math.PI*u)*Math.cos(phase),r.y+s*r.length*u+c*lateral];
    if(prev)out.push({a:prev,b:point,brightness:fade*(j===0?1:.65)});
    prev=point;
   }
  }
 }
 return out;
}
export function createHornArcs({THREE,scene,enabled}){
 if(!enabled)return {sync(){return 0;},clear(){},dispose(){},snapshot(){return {enabled:false,segments:0};}};
 const geometry=new THREE.BufferGeometry(),position=new Float32Array(ARC_CAP*6),color=new Float32Array(ARC_CAP*6),rows=[];
 geometry.setAttribute('position',new THREE.BufferAttribute(position,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('color',new THREE.BufferAttribute(color,3).setUsage(THREE.DynamicDrawUsage));
 const material=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending});
 const mesh=new THREE.LineSegments(geometry,material);mesh.frustumCulled=false;scene.add(mesh);
 let disposed=false,count=0;
 function clear(){count=0;rows.length=0;mesh.visible=false;geometry.setDrawRange(0,0);}
 clear();
 return {sync(casts,time,mode,reduced=false){
  if(disposed)return 0;
  sampleHornArcs(casts,time,arcBudget(mode,reduced),rows);count=rows.length;
  for(let i=0;i<count;i++){const r=rows[i];position.set(r.a,i*6);position.set(r.b,i*6+3);const v=r.brightness;for(let j=0;j<2;j++){const k=i*6+j*3;color[k]=.32*v;color[k+1]=.83*v;color[k+2]=v;}}
  geometry.setDrawRange(0,count*2);mesh.visible=count>0;
  if(count){geometry.attributes.position.needsUpdate=true;geometry.attributes.color.needsUpdate=true;}
  return count;
 },clear,snapshot(){return {enabled:!disposed,segments:count};},dispose(){if(disposed)return;disposed=true;clear();scene.remove(mesh);geometry.dispose();material.dispose();}};
}
