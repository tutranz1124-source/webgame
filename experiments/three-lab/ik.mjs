// Render-only planted feet and analytic two-link IK. World X/Z is the arena plane.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const length=a=>Math.hypot(...a);
const add=(a,b,s=1)=>a.map((v,i)=>v+b[i]*s);
const unit=(a,fallback)=>{const n=length(a);return n>1e-8?a.map(v=>v/n):fallback.slice();};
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
export function stepFeet(previous,{x,z,heading,scale,t,count,speed=0,reduced=false,world=Infinity,stance=null}){
 // Optional authored combat stance. Only future foot placements change;
 // a planted contact is never dragged to the new ideal position.
 const brace=clamp(Number.isFinite(stance?.brace)?stance.brace:0,0,1);
 const weight=clamp(Number.isFinite(stance?.weightShift)?stance.weightShift:0,-.65,.65);
 const localX=side=>side*(16+speed*1.5+2*brace)+2*weight;
 const desired=Array.from({length:count},(_,i)=>{
  const side=i%2?-1:1,row=Math.floor(i/2);
  return footWorld(x,z,heading,scale,localX(side),5-row*8,world);
 });
 const rest=()=>({t,x,z,heading,scale,group:null,feet:desired.map(p=>({...p,y:0,step:null})),reduced});
 if(reduced||!previous||previous.feet.length!==count||t<previous.t||previous.reduced)return rest();
 const feet=previous.feet.map(f=>({...f,step:f.step?{...f.step}:null}));
 const error=(f,p)=>Math.hypot(f.x-p.x,f.z-p.z);
 // Explicitly replant on a teleport or unreasonably large pose discontinuity.
 if(feet.some((f,i)=>error(f,desired[i])>scale*28))return rest();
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
  if(scores[next]>scale*(5.5+speed*.6-1.25*brace)){
   group=next;
   const dt=t-previous.t,velocityX=(x-previous.x)/dt,velocityZ=(z-previous.z)/dt,velocity=Math.hypot(velocityX,velocityZ);
   const turn=Math.atan2(Math.sin(heading-previous.heading),Math.cos(heading-previous.heading))/dt;
   const anchorSpeed=velocity+Math.abs(turn)*scale*(20+speed*1.5+2*brace);
   const duration=clamp(scale*10/Math.max(1,anchorSpeed),.045,Math.max(.09,.16-speed*.015));
   // Lead the landing by at most eight local units; stance feet do not move.
   const leadTime=Math.min(duration*.65,scale*8/Math.max(1,velocity));
   for(let i=0;i<count;i++)if((i%2+Math.floor(i/2))%2===group){
    const f=feet[i],side=i%2?-1:1,row=Math.floor(i/2);
    const p=footWorld(x+velocityX*leadTime,z+velocityZ*leadTime,heading+clamp(turn*leadTime,-.25,.25),scale,localX(side),5-row*8,world);
    // Lock swing height at lift-off; rank/stance changes cannot jump a paused foot.
    f.step={x:f.x,z:f.z,tx:p.x,tz:p.z,t,duration,lift:scale*(3+speed*.65)*(1-.30*brace)};
   }
  }
 }
 return {t,x,z,heading,scale,group,feet,reduced:false};
}
// Analytic IK with an outward pole. Preserve exact reachable foot targets;
// limited elastic extension is cosmetic, then clamp unreachable targets.
export function solveTwoLink(hip,target,pole,upper=15,lower=16,maxStretch=1.3){
 const offset=sub(target,hip),distance=length(offset),dir=unit(offset,[0,-1,0]);
 const stretch=clamp(distance/Math.max(1e-6,upper+lower-.01),1,maxStretch);
 const a=upper*stretch,b=lower*stretch,d=clamp(distance,Math.abs(a-b)+.001,a+b-.001);
 const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
 let perpendicular=add(pole,dir,-dot(pole,dir));
 if(length(perpendicular)<1e-8){const axis=Math.abs(dir[0])<.8?[1,0,0]:[0,0,1];perpendicular=add(axis,dir,-dot(axis,dir));}
 const knee=add(add(hip,dir,along),unit(perpendicular,[1,0,0]),height);
 return {knee,foot:add(hip,dir,d),stretch,clamped:Math.abs(d-distance)>1e-5};
}
