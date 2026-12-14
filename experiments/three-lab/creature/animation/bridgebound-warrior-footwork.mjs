// World-space bounded foot recovery for the optional warrior locomotion profile.
// The planted foot is never dragged. The swinging foot has a finite per-tick budget.
import {footWorld,stepFeet} from '../../ik.mjs';
export const WARRIOR_FOOT_STEP=6;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function stepWarriorFeet(previous,input){
 const {x,z,heading,scale,t,count,speed=0,reduced=false,world=Infinity,stance=null,biped}=input;
 // Only the supported biped contract is eligible; reduced mode stays legacy.
 if(count!==2||!biped||reduced)return stepFeet(previous,input);
 const key=biped.halfWidth+':'+biped.forward;
 const brace=clamp(stance?.brace??0,0,1),weight=clamp(stance?.weightShift??0,-.65,.65);
 const desired=(i,dx=0,dz=0)=>footWorld(x+dx,z+dz,heading,scale,(i?-1:1)*(biped.halfWidth+speed*.35+1.5*brace)+weight,biped.forward,world);
 const rest=reason=>({...stepFeet(null,input),footwork:true,resetReason:reason});
 if(!previous?.footwork||previous.bipedKey!==key||previous.scale!==scale||previous.reduced)return rest('initial');
 const dt=t-previous.t,dx=x-previous.x,dz=z-previous.z;
 if(dt<0||dt>1/60+1e-8||Math.hypot(dx,dz)>2.5+1e-6)return rest('discontinuity');
 if(dt===0)return previous;
 const feet=previous.feet.map(f=>({...f,step:f.step?{...f.step}:null}));
 let group=previous.group;
 // Landing was emitted with a step marker. Clear it before scheduling the next foot.
 if(group!==null&&feet[group].step?.landed){feet[group].step=null;feet[group].y=0;group=null;}
 if(group===null){
  const errors=feet.map((f,i)=>distance(f,desired(i)));
  const next=errors[1]>errors[0]?1:0;
  if(errors[next]>scale*(3.5+speed*.3-.75*brace)){
   group=next;feet[next].step={age:0,landed:false};
  }
 }
 if(group!==null){
  const f=feet[group],step=f.step;
  // Two ticks of measured root velocity, with a capped lead. No predicted gameplay.
  const lead=Math.hypot(dx,dz)*2,limit=scale*4,ratio=lead>limit?limit/lead:1;
  const target=desired(group,dx*2*ratio,dz*2*ratio);
  const d=distance(f,target),budget=WARRIOR_FOOT_STEP*scale;
  const u=d>budget?budget/d:1;
  f.x+=(target.x-f.x)*u;f.z+=(target.z-f.z)*u;
  step.age++;step.landed=d<=budget+1e-9;
  f.y=step.landed?0:scale*(2.6+speed*.35)*Math.min(1,step.age/2)*(1-.25*brace);
 }
 return {t,x,z,heading,scale,group,feet,reduced:false,bipedKey:key,footwork:true,resetReason:null};
}
