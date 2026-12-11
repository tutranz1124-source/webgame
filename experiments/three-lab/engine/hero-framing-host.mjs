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
// Opt-in separate from the original close framing pilot for matched review.
export function heroDangerEnabled(params,heroFraming){
 return heroFraming===true&&params.get('heroDanger')==='1';
}
// Presentation envelope, not collision detection. Use the accepted current shot
// trajectory and remaining lifetime; no extrapolation beyond its lifetime.
export function incomingShot(shot,position){
 if(![shot.x,shot.y,shot.vx,shot.vy,shot.life,position.x,position.y].every(Number.isFinite)||shot.life<=0)return false;
 const dx=position.x-shot.x,dy=position.y-shot.y,v2=shot.vx**2+shot.vy**2;
 if(v2<=0||dx*dx+dy*dy>340**2)return false;
 const t=(dx*shot.vx+dy*shot.vy)/v2;
 if(t<0)return false;
 const travel=Math.min(t,shot.life,1.6);
 return Math.hypot(dx-shot.vx*travel,dy-shot.vy*travel)<=40;
}
export function heroDangerContext(sim){
 const {x,y}=sim.position,elapsed=sim.elapsed;
 const kinds=new Set();let incoming=0;
 if(sim.defeated||sim.runResult)return {active:false,kinds:[],incoming};
 for(const e of sim.enemies){
  if(!(e.hp>0)||(e.emergesAt??0)>elapsed||Math.hypot(e.x-x,e.y-y)>340)continue;
  if(['windup','charge'].includes(e.charger?.phase))kinds.add('charger');
  if(e.shooter?.phase==='windup')kinds.add('shooter');
  if(e.elite?.phase==='windup')kinds.add('elite');
  if(e.exploder?.phase==='windup')kinds.add('exploder');
  if(e.variant==='toxic'&&e.variantState?.phase==='windup')kinds.add('toxic');
 }
 for(const z of sim.controlZones??[]){
  if(z.endsAt>elapsed&&Math.hypot(z.x-x,z.y-y)<=z.radius+100)kinds.add('controller');
 }
 for(const shot of sim.hostileShots??[])if(incomingShot(shot,sim.position))incoming++;
 if(incoming)kinds.add('projectile');
 return {active:kinds.size>0,kinds:[...kinds].sort(),incoming};
}
export function heroFramingTarget(base,width,height,{nearby=0,boss=false,danger=false}={}){
 if(base.mode!=='hero')return base;
 const portrait=clamp((1-width/Math.max(1,height))/.55,0,1);
 const pressure=boss||danger?1:clamp((nearby-8)/16,0,1);
 const close=.43+.18*portrait,wide=danger?1+.12*portrait:boss?1:Math.max(base.distance,.78+.17*portrait);
 return {...base,distance:close+(wide-close)*pressure,targetY:24-7*portrait-(boss||danger?12:6)*pressure};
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
