import { GROUND_SHEAR, GROUND_Y } from './projection.ts';
import type { RigPart, RigMotion, RigExpression, RigSweep } from './player-rig.ts';
export type Facing='front'|'back'|'left'|'right';
const axes:ReadonlyArray<{key:Facing;x:number;y:number}>=[{key:'front',x:0,y:1},{key:'back',x:0,y:-1},{key:'left',x:-1,y:0},{key:'right',x:1,y:0}];
// Direction is presentation state, updated only on the active simulation clock.
export class FacingTracker {
  private last=-1;
  private facing:Facing='front';
  private pending:Facing='front';
  private since=0;
  private moving=false;
  reset():void {this.last=-1;this.facing='front';this.pending='front';this.moving=false;this.since=0;}
  sample(t:number,m:RigMotion,e:RigExpression):Facing {
    if(t<this.last)this.reset();
    if(t===this.last)return this.facing;
    this.last=t;
    this.moving=m.amount>(this.moving ? .16 : .28);
    const x=this.moving?m.dx:e.aiming?e.aimX:0,y=this.moving?m.dy:e.aiming?e.aimY:0;
    const px=x+GROUND_SHEAR*y,py=GROUND_Y*y,d=Math.hypot(px,py);
    if(d<.12){this.pending=this.facing;this.since=t;return this.facing;}
    const score=(a:{x:number;y:number})=>(a.x*px+a.y*py)/d;
    const current=axes.find(a=>a.key===this.facing)!;
    const next=axes.reduce((best,a)=>score(a)>score(best)?a:best, current);
    if(next.key===this.facing||score(next)-score(current)<.16){this.pending=this.facing;this.since=t;return this.facing;}
    if(next.key!==this.pending){this.pending=next.key;this.since=t;}
    else if(t-this.since>=.10)this.facing=next.key;
    return this.facing;
  }
}
// Convert direction vectors into billboard-local coordinates, including left reflection.
export function directionalInputs(t:number,m:RigMotion,e:RigExpression,sweep:RigSweep|null,facing:Facing,reduced:boolean){
  const flip=facing==='left'?-1:1;
  const dir=(x:number,y:number)=>{const px=x+GROUND_SHEAR*y,py=GROUND_Y*y,d=Math.hypot(px,py),mag=Math.hypot(x,y);return d>1e-9?{x:flip*px/d*mag,y:py/d*mag}:{x:0,y:0};};
  const motion=dir(m.dx,m.dy),aim=dir(e.aimX,e.aimY);
  let localSweep=sweep;
  if(sweep){const u=Math.max(0,Math.min(1,(t-sweep.born)/.18)),offset=reduced?0:(2*u*u*(3-2*u)-1)*Math.PI/3;
    const v=dir(Math.cos(sweep.angle+offset),Math.sin(sweep.angle+offset));localSweep={...sweep,angle:Math.atan2(v.y,v.x)-offset};}
  return {flip,motion:{...m,dx:motion.x,dy:motion.y},expression:{...e,aimX:aim.x,aimY:aim.y},sweep:localSweep};
}
// Re-anchor full-canvas art at its original anatomical pivot, then move it in local space.
function shiftPart(p:RigPart,px:number,py:number,dx:number,dy:number,sx=1,sy=1):RigPart {
  const x=((px-72)*(1-sx)+dx)*p.w/144,y=((py-72)*(1-sy)+dy)*p.h/144,c=Math.cos(p.rotation),s=Math.sin(p.rotation);
  return {...p,x:p.x+x*c-y*s,y:p.y+x*s+y*c,w:p.w*sx,h:p.h*sy};
}
export function directionalParts(parts:ReadonlyArray<RigPart>,facing:Facing,sweeping:boolean):RigPart[]{
  if(facing==='front')return [...parts];
  const rear=facing==='back',behind:RigPart[]=[],body:RigPart[]=[],near:RigPart[]=[],face:RigPart[]=[],organs:RigPart[]=[];
  for(const p of parts){const k=p.key;
    if(k==='torso'){body.push({...p,key:rear?'backTorso':'sideTorso'});continue;}
    if(k==='leftEye'||k==='leftPupil'||k==='rightEye'||k==='rightPupil'){
      if(!rear){const left=k.startsWith('left');face.push(shiftPart(p,left?50:103,left?40:32,left?30:3,left?1:2,left?.54:1.02,left?.66:1.04));}continue;
    }
    if(k==='mouth'||k==='mouthHurt'){if(!rear)face.push({...shiftPart(p,80,83,23,0,.77,.90),key:k==='mouth'?'sideMouth':'sideMouthHurt'});continue;}
    if(k==='leftArm'){behind.push(rear?p:shiftPart(p,40,88,28,-5,.85,.9));continue;}
    if(k==='rightArm'){(rear?behind:near).push(rear?p:shiftPart(p,91,93,-43,2,.9,.92));continue;}
    if(k==='leftLeg'||k==='rightLeg'||k==='springLeft'||k==='springRight'){
      const left=k==='leftLeg'||k==='springLeft';behind.push(rear?p:shiftPart(p,72,112,left?13:-13,left?-3:1,.94,1));continue;
    }
    if(k==='arm'&&sweeping){organs.push(p);continue;}
    const anterior=k.startsWith('belly')||['shockBase','shockLeft','shockRight','glandLeft','glandRight','unit'].includes(k);
    if(rear&&anterior){behind.push(p);continue;}
    if(!rear&&anterior){const adjusted=shiftPart(p,72,108,13,0,.86,1);(k==='glandLeft'?behind:organs).push(adjusted);continue;}
    organs.push(p);
  }
  return [...behind,...body,...near,...face,...organs];
}
