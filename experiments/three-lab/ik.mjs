// Render-only planted feet and analytic two-link IK. World X/Z is the arena plane.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const mix=(a,b,u)=>a+(b-a)*u;
export function footWorld(x,z,heading,scale,lx,lz,world=Infinity){
 const c=Math.cos(heading),s=Math.sin(heading);
 return {x:clamp(x+scale*(c*lx+s*lz),0,world),z:clamp(z+scale*(-s*lx+c*lz),0,world)};
}
export function footLocal(foot,x,z,heading,scale){
 const dx=(foot.x-x)/scale,dz=(foot.z-z)/scale,c=Math.cos(heading),s=Math.sin(heading);
 return [c*dx-s*dz,foot.y/scale,s*dx+c*dz];
}
// A diagonal pair/tripod steps together; the other group remains planted.
// State is advanced by simulation time, never wall-clock time.
export function stepFeet(previous,{x,z,heading,scale,t,count,speed=0,reduced=false,world=Infinity,stance=null,biped=null,quadrupedCompact=false,quadrupedContinuous=false}){
 // Optional authored combat stance. Only future foot placements change;
 // a planted contact is never dragged to the new ideal position.
 const brace=clamp(Number.isFinite(stance?.brace)?stance.brace:0,0,1);
 const weight=clamp(Number.isFinite(stance?.weightShift)?stance.weightShift:0,-.65,.65);
 // G14 explicit two-leg footprint; preserve quadruped/tripod defaults.
 if(biped!==null&&(count!==2||!Number.isFinite(biped.halfWidth)||biped.halfWidth<4||biped.halfWidth>12||!Number.isFinite(biped.forward)||Math.abs(biped.forward)>4))throw new RangeError('Invalid biped footprint');
 if(typeof quadrupedCompact!=='boolean'||quadrupedCompact&&(count!==4||biped!==null))throw new RangeError('Invalid compact quadruped footprint');
 if(typeof quadrupedContinuous!=='boolean'||quadrupedContinuous&&!quadrupedCompact)throw new RangeError('Continuous gait requires compact quadruped');
 const bipedKey=biped?`${biped.halfWidth}:${biped.forward}`:undefined;
 const localX=side=>biped?side*(biped.halfWidth+speed*.35+1.5*brace)+weight:side*((quadrupedContinuous?12:quadrupedCompact?14:16)+speed*(quadrupedContinuous?.45:quadrupedCompact?.7:1.5)+2*brace)+2*weight;
 const localZ=row=>biped?biped.forward:5-row*8;
 const desired=Array.from({length:count},(_,i)=>{
  const side=i%2?-1:1,row=Math.floor(i/2);
  return footWorld(x,z,heading,scale,localX(side),localZ(row),world);
 });
 const rest=()=>({t,x,z,heading,scale,group:null,feet:desired.map(p=>({...p,y:0,step:null})),reduced,...(biped?{bipedKey}:{}),...(quadrupedCompact?{quadrupedCompact:true}:{}) ,...(quadrupedContinuous?{quadrupedContinuous:true}:{})});
 if(reduced||!previous||previous.feet.length!==count||previous.bipedKey!==bipedKey||Boolean(previous.quadrupedCompact)!==quadrupedCompact||Boolean(previous.quadrupedContinuous)!==quadrupedContinuous||t<previous.t||previous.reduced)return rest();
 const feet=previous.feet.map(f=>({...f,step:f.step?{...f.step}:null}));
 const error=(f,p)=>Math.hypot(f.x-p.x,f.z-p.z);
 // Explicitly replant on a teleport or unreasonably large pose discontinuity.
 if(quadrupedContinuous?Math.hypot(x-previous.x,z-previous.z)>scale*28:feet.some((f,i)=>error(f,desired[i])>scale*(biped?18:28)))return rest();
 let group=previous.group;
 for(const f of feet)if(f.step){
  const s=f.step,u=clamp((t-s.t)/s.duration,0,1),v=u*u*(3-2*u);
  f.x=mix(s.x,s.tx,v);f.z=mix(s.z,s.tz,v);f.y=Math.sin(Math.PI*u)*(s.lift??scale*(3+speed*.65));
  if(u>=1){f.y=0;f.step=null;}
 }
 if(group!==null&&!feet.some(f=>f.step))group=null;
 if(group===null&&t>previous.t){
  const scores=[0,0];
  for(let i=0;i<count;i++){const g=(i%2+Math.floor(i/2))%2;scores[g]=Math.max(scores[g],error(feet[i],desired[i]));}
  const next=scores[1]>scores[0]?1:0;
  if(scores[next]>scale*(biped?3.5+speed*.3-.75*brace:(quadrupedContinuous?2.4:quadrupedCompact?3.6:5.5)+speed*(quadrupedContinuous?.2:quadrupedCompact?.35:.6)-1.25*brace)){
   group=next;
   const dt=t-previous.t,velocityX=(x-previous.x)/dt,velocityZ=(z-previous.z)/dt,velocity=Math.hypot(velocityX,velocityZ);
   const turn=Math.atan2(Math.sin(heading-previous.heading),Math.cos(heading-previous.heading))/dt;
   const anchorSpeed=velocity+Math.abs(turn)*scale*(biped?biped.halfWidth+4+speed*.35+1.5*brace:(quadrupedCompact?18:20)+speed*(quadrupedCompact?.7:1.5)+2*brace);
   const duration=clamp(scale*10/Math.max(1,anchorSpeed),.045,Math.max(quadrupedCompact?.07:.09,(quadrupedContinuous?.085:quadrupedCompact?.12:.16)-speed*.015));
   // Lead the landing by at most eight local units; stance feet do not move.
   const leadTime=Math.min(duration*(quadrupedContinuous?.45:.65),scale*(biped?4:quadrupedCompact?4:8)/Math.max(1,velocity));
   for(let i=0;i<count;i++)if((i%2+Math.floor(i/2))%2===group){
    const f=feet[i],side=i%2?-1:1,row=Math.floor(i/2);
    const p=footWorld(x+velocityX*leadTime,z+velocityZ*leadTime,heading+clamp(turn*leadTime,-.25,.25),scale,localX(side),localZ(row),world);
    // Lock swing height at lift-off; rank/stance changes cannot jump a paused foot.
    f.step={x:f.x,z:f.z,tx:p.x,tz:p.z,t,duration,lift:scale*(3+speed*.65)*(1-.30*brace)};
   }
  }
 }
 return {t,x,z,heading,scale,group,feet,reduced:false,...(biped?{bipedKey}:{}),...(quadrupedCompact?{quadrupedCompact:true}:{}) ,...(quadrupedContinuous?{quadrupedContinuous:true}:{})};
}
// Analytic IK with an outward pole. Preserve exact reachable foot targets;
// limited elastic extension is cosmetic, then clamp unreachable targets.
export function solveTwoLink(hip,target,pole,upper=15,lower=16,maxStretch=1.3){
 // Scalar hot path: retain the same analytic construction and robust hypot.
 // Only the returned knee/foot vectors allocate; no shared mutable scratch.
 const ox=target[0]-hip[0],oy=target[1]-hip[1],oz=target[2]-hip[2];
 const distance=Math.hypot(ox,oy,oz);
 const dx=distance>1e-8?ox/distance:0,dy=distance>1e-8?oy/distance:-1,dz=distance>1e-8?oz/distance:0;
 const stretch=clamp(distance/Math.max(1e-6,upper+lower-.01),1,maxStretch);
 const a=upper*stretch,b=lower*stretch,d=clamp(distance,Math.abs(a-b)+.001,a+b-.001);
 const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
 let projection=pole[0]*dx+pole[1]*dy+pole[2]*dz;
 let px=pole[0]-dx*projection,py=pole[1]-dy*projection,pz=pole[2]-dz*projection;
 let norm=Math.hypot(px,py,pz);
 if(norm<1e-8){
  const ax=Math.abs(dx)<.8?1:0,az=ax?0:1;
  projection=ax*dx+az*dz;
  px=ax-dx*projection;py=-dy*projection;pz=az-dz*projection;
  norm=Math.hypot(px,py,pz);
 }
 const nx=norm>1e-8?px/norm:1,ny=norm>1e-8?py/norm:0,nz=norm>1e-8?pz/norm:0;
 return {knee:[hip[0]+dx*along+nx*height,hip[1]+dy*along+ny*height,hip[2]+dz*along+nz*height],foot:[hip[0]+dx*d,hip[1]+dy*d,hip[2]+dz*d],stretch,clamped:Math.abs(d-distance)>1e-5};
}
