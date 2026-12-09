// Render-only rig. All coordinates use the original 144px Nib artwork.
export type RigMotion={phase:number;amount:number;dx:number;dy:number};
export type RigLayer={key:string;scale:number;y:number};
export type RigPart={key:string;x:number;y:number;w:number;h:number;rotation:number};
export type RigSweep={born:number;angle:number};
export class PlayerMotion {
  private last=-1;
  private x=0;
  private y=0;
  private value:RigMotion={phase:0,amount:0,dx:0,dy:0};
  sample(t:number,x:number,y:number):RigMotion {
    if(this.last<0||t<this.last){this.last=t;this.x=x;this.y=y;this.value={phase:0,amount:0,dx:0,dy:0};return this.value;}
    const dt=t-this.last;if(dt<=0)return this.value;
    const dx=x-this.x,dy=y-this.y,d=Math.hypot(dx,dy),k=1-Math.exp(-dt*12),target=Math.min(1,d/(dt*150));
    this.value={phase:(this.value.phase+d*.115)%(Math.PI*2),amount:this.value.amount+(target-this.value.amount)*k,dx:this.value.dx+((d>1e-6?dx/d:0)-this.value.dx)*k,dy:this.value.dy+((d>1e-6?dy/d:0)-this.value.dy)*k};
    this.last=t;this.x=x;this.y=y;return this.value;
  }
  reset():void {this.last=-1;}
}
export const RIG_KEYS=['torso','leftArm','rightArm','leftLeg','rightLeg','leftEye','rightEye','leftPupil','rightPupil','mouth'] as const;
export const ORGAN_KEYS=['bellyBase','bellyLeft','bellyRight','shockBase','shockLeft','shockRight','shockAntennaLeft','shockAntennaRight','coilLeft','coilRight','glandLeft','glandRight','springLeft','springRight'] as const;
export type RigActivity={bubble:number;shock:number;electric:number};
const quietActivity:RigActivity={bubble:0,shock:0,electric:0};
// Cosmetic pulses derived from actual recently launched projectiles and arc timestamps.
export function organActivity(time:number,bubbles:ReadonlyArray<{life:number;charge?:unknown}>,arc:{born:number}|null,life:number):RigActivity {
  const out={...quietActivity};
  for(const b of bubbles){const pulse=Math.max(0,Math.min(1,1-(life-b.life)/.28));const key=b.charge?'shock':'bubble';out[key]=Math.max(out[key],pulse);}
  if(arc)out.electric=Math.max(0,Math.min(1,1-(time-arc.born)/.18));
  return out;
}
export type RigExpression={charge:number;release:number;hurt:number;aimX:number;aimY:number;aiming:boolean;meleeCharge:number};
const quietExpression:RigExpression={charge:0,release:0,hurt:0,aimX:0,aimY:0,aiming:false,meleeCharge:0};
export const EXPRESSION_KEYS=['mouthHurt'] as const;
export function playerRig(t:number,m:RigMotion,recoil:number,sweep:RigSweep|null,reduced:boolean,layers:ReadonlyArray<RigLayer>,activity:RigActivity=quietActivity,expression:RigExpression=quietExpression):RigPart[] {
  const a=reduced?0:m.amount,phase=m.phase,breath=reduced?0:Math.sin(t*2.5),step=Math.sin(phase),counter=Math.cos(phase),r=reduced?0:Math.max(0,Math.min(1,recoil));
  const clamp=(v:number)=>Math.max(0,Math.min(1,v));
  const charge=reduced?0:clamp(expression.charge),release=reduced?0:clamp(expression.release)**2,hurt=reduced?0:clamp(expression.hurt)**2;
  const gx=reduced?0:Math.max(-1,Math.min(1,expression.aiming?expression.aimX:m.dx*a)),gy=reduced?0:Math.max(-1,Math.min(1,expression.aiming?expression.aimY:m.dy*a));
  const lean=reduced?0:m.dx*a*.12+gx*(charge*.045-release*.10),stretch=1+breath*.028+a*Math.abs(step)*.045-r*.06+charge*.07-release*.06-hurt*.12,wide=1-breath*.022-a*Math.abs(step)*.035+r*.11+charge*.09+release*.07+hurt*.13;
  const lift=reduced?0:a*Math.abs(step)*4+breath*.8-hurt*3;
  const out:RigPart[]=[];
  const scale=70/144,cs=Math.cos(lean),sn=Math.sin(lean);
  const put=(key:string,px:number,py:number,angle=0,sx=1,sy=1,ox=0,oy=0)=>{
    const qx=(px-72+ox)*scale*wide,qy=(py-72+oy)*scale*stretch,theta=lean+angle;
    const vx=(72-px)*scale*wide*sx,vy=(72-py)*scale*stretch*sy;
    out.push({key,x:qx*cs-qy*sn+vx*Math.cos(theta)-vy*Math.sin(theta),y:qx*sn+qy*cs+vx*Math.sin(theta)+vy*Math.cos(theta)-lift,w:70*wide*sx,h:70*stretch*sy,rotation:theta});
  };
  const wave=reduced?0:Math.sin(t*2.1)*.055,walk=a*step;
  for(const layer of layers){
    if(layer.key==='nib'){
      put('leftLeg',49,111,-walk*.40+wave,1,1+(reduced?0:.15),walk*9,reduced?0:4-a*Math.max(0,counter)*11);
      put('rightLeg',83,114,walk*.40-wave,1,1+(reduced?0:.15),-walk*9,reduced?0:4-a*Math.max(0,-counter)*11);
      put('leftArm',40,88,walk*.37+wave,1+(reduced?0:.12),1,-walk*3);
      put('rightArm',91,93,-walk*.37-wave,1+(reduced?0:.12),1,walk*3);
      put('torso',72,72);
      const cycle=t%4.8,blink=reduced?1:Math.min(1-.87*Math.max(0,1-Math.abs(cycle-4.65)/.13),1-hurt*.8);
      put('leftEye',50,40,0,1,blink);
      put('rightEye',103,32,0,1,blink);
      put('leftPupil',50,40,0,1,blink,gx*2.4,gy*1.4*blink);
      put('rightPupil',103,32,0,1,blink,gx*2.4,gy*1.4*blink);
      put(expression.hurt>.45?'mouthHurt':'mouth',80,83,0,1+breath*.025+r*.09+charge*.12+release*.12,1+breath*.045+r*.16-charge*.12+release*.28-hurt*.06);
      continue;
    }
    const s=layer.scale,y=layer.y*144;
    // Scale attachment anchors with rank so independently moving organs stay attached.
    const organ=(key:string,px:number,py:number,angle=0,sx=1,sy=1,ox=0,oy=0)=>put(key,px,py,angle,s*sx,s*sy,(px-72)*(s-1)+ox,(py-72)*(s-1)+y+oy);
    const ripple=(offset:number)=>reduced?0:Math.sin(t*4.3+offset)*.07+a*Math.sin(phase+offset)*.045;
    const pulse=(v:number)=>reduced?0:Math.max(0,Math.min(1,v));
    if(layer.key==='arm'){
      const u=sweep?Math.max(0,Math.min(1,(t-sweep.born)/.18)):0;
      const angle=sweep?sweep.angle+(reduced?0:(2*u*u*(3-2*u)-1)*Math.PI/3)-lean:wave-walk*.28-(reduced?0:clamp(expression.meleeCharge)*.32);
      const extension=sweep&&!reduced?Math.sin(Math.PI*u)*.38:0;
      // Rotate the shoulder around the torso only during an actual sweep; stretch around its root.
      const px=101,py=78,rx=(px-72)*s,ry=(py-72)*s;
      const ox=sweep?rx*Math.cos(angle)-ry*Math.sin(angle)-rx:0,oy=sweep?rx*Math.sin(angle)+ry*Math.cos(angle)-ry:0;
      organ('arm',px,py,angle,1+extension+ripple(0)*.5,1-extension*.25,ox,oy);
    }else if(layer.key==='belly'||layer.key==='shockbody'){
      const fused=layer.key==='shockbody',base=fused?'shock':'belly',p=pulse(fused?activity.shock:activity.bubble);
      if(fused){organ('shockAntennaLeft',43,94,ripple(0)*1.8-p*.10,1,1+p*.06);organ('shockAntennaRight',101,94,ripple(2.7)*1.8+p*.10,1,1+p*.06);}
      organ(base+'Base',72,108);
      for(let i=0;i<2;i++){const j=ripple(i*2.6),px=i?(fused?96:90):(fused?57:63);organ(base+(i?'Right':'Left'),px,109,j*.6,1+j+p*.11,1-j+p*.15,0,reduced?0:Math.sin(phase+i*2.6)*a*2);}
    }else if(layer.key==='coil'){
      const p=pulse(activity.electric);
      organ('coilLeft',37,56,ripple(0)*2-p*.15,1,1+p*.09);
      organ('coilRight',109,48,ripple(2.8)*2+p*.15,1,1+p*.09);
    }else if(layer.key==='gland'){
      const j=ripple(.8),k=ripple(3.4);
      organ('glandLeft',43,81,j,1+j*.5+r*.18+charge*.16,1-j*.4+r*.12+charge*.1);
      organ('glandRight',102,81,k,1+k*.5+r*.18+charge*.16,1-k*.4+r*.12+charge*.1);
    }else if(layer.key==='legs'){
      organ('springLeft',44,88,-walk*.24+wave,1,1+(reduced?0:a*counter*.16),0,reduced?0:-a*Math.max(0,counter)*5);
      organ('springRight',94,88,walk*.24-wave,1,1-(reduced?0:a*counter*.16),0,reduced?0:-a*Math.max(0,-counter)*5);
    }else if(layer.key==='unit'){const j=ripple(1)*.6;organ(layer.key,72,108,j*.4,1+j,1-j);}
    else organ(layer.key,72,72,ripple(2)*.25);
  }
  return out;
}
