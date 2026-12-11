// Practice-only framing study. No simulation coordinates, scale or targeting writes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function heroFramingEnabled(params,g08,heroCamera){
 return !!g08&&!!heroCamera&&params.get('practice')==='1'&&params.get('heroFraming')==='1';
}
export function heroThreatContext(sim){
 const {x,y}=sim.position;let nearby=0,boss=!!sim.bossWarning;
 for(const e of sim.enemies){if(!(e.hp>0))continue;if(e.boss)boss=true;if((e.x-x)**2+(e.y-y)**2<=300**2)nearby++;}
 return {nearby,boss};
}
export function heroFramingTarget(base,width,height,{nearby=0,boss=false}={}){
 if(base.mode!=='hero')return base;
 const portrait=clamp((1-width/Math.max(1,height))/.55,0,1);
 const pressure=boss?1:clamp((nearby-8)/16,0,1);
 const close=.43+.18*portrait,wide=boss?1:Math.max(base.distance,.78+.17*portrait);
 return {...base,distance:close+(wide-close)*pressure,targetY:24-7*portrait-(boss?12:6)*pressure};
}
export function sampleHeroFraming(previous,target,dt,reduced=false){
 if(!previous||previous.mode!==target.mode||reduced||target.distance>=previous.distance)return {...target};
 const k=1-Math.exp(-4*clamp(Number.isFinite(dt)?dt:0,0,.25));
 return {...target,distance:previous.distance+(target.distance-previous.distance)*k,
  targetY:previous.targetY+(target.targetY-previous.targetY)*k};
}
// Diagnostic only: projected mesh vertices, not an occlusion/pixel segmentation claim.
// Excludes explicitly identified decals; CSS pixel coordinates, independent of DPR.
export function projectedHeroBounds(THREE,actor,camera,width,height){
 if(!(width>0&&height>0))return null;
 actor.root.updateWorldMatrix(true,true);camera.updateMatrixWorld(true);
 const p=new THREE.Vector3();let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,vertices=0;
 actor.root.traverseVisible(o=>{
  if(!o.isMesh||o===actor.shadow||o===actor.mark)return;
  const a=o.geometry?.attributes?.position;if(!a)return;
  for(let i=0;i<a.count;i++){
   p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).project(camera);
   if(![p.x,p.y,p.z].every(Number.isFinite)||p.z< -1||p.z>1)continue;
   const x=(p.x+1)*width/2,y=(1-p.y)*height/2;
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);vertices++;
  }
 });
 if(!vertices)return null;
 return {left,right,top,bottom,width:right-left,height:bottom-top,heightFraction:(bottom-top)/height,vertices,
  clipped:left<0||top<0||right>width||bottom>height};
}
