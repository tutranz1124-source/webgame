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
export const RIG_KEYS=['torso','leftArm','rightArm','leftLeg','rightLeg','leftEye','rightEye','mouth'] as const;
export function playerRig(t:number,m:RigMotion,recoil:number,sweep:RigSweep|null,reduced:boolean,layers:ReadonlyArray<RigLayer>):RigPart[] {
  const a=reduced?0:m.amount,phase=m.phase,breath=reduced?0:Math.sin(t*2.5),step=Math.sin(phase),counter=Math.cos(phase),r=reduced?0:Math.max(0,Math.min(1,recoil));
  const lean=reduced?0:m.dx*a*.12,stretch=1+breath*.028+a*Math.abs(step)*.045-r*.06,wide=1-breath*.022-a*Math.abs(step)*.035+r*.11;
  const lift=reduced?0:a*Math.abs(step)*4+breath*.8;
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
      const cycle=t%4.8,blink=reduced?1:1-.87*Math.max(0,1-Math.abs(cycle-4.65)/.13);
      put('leftEye',50,40,0,1,blink,m.dx*a*1.2,0);
      put('rightEye',103,32,0,1,blink,m.dx*a*1.2,0);
      put('mouth',80,83,0,1+breath*.025+r*.09,1+breath*.045+r*.16);
      continue;
    }
    const s=layer.scale,y=layer.y*144,j=reduced?0:Math.sin(t*4+layer.key.length*.8)*.035;
    if(layer.key==='arm'){
      const u=sweep?Math.max(0,Math.min(1,(t-sweep.born)/.18)):0;
      const angle=sweep?sweep.angle+(reduced?0:(2*u*u*(3-2*u)-1)*Math.PI/3)-lean:wave-walk*.22;
      // The attack rotates around the body's center, preserving the attack cone.
      put('arm',72,72,angle,s,s,0,y);
    }else if(layer.key==='belly'||layer.key==='shockbody'||layer.key==='unit')put(layer.key,72,108,j*.4,s*(1+j),s*(1-j),0,y);
    else if(layer.key==='gland')put(layer.key,84,83,j,s*(1+r*.12),s*(1+r*.08),0,y);
    else if(layer.key==='legs')put(layer.key,72,112,walk*.07,s,s*(1+j),0,y);
    else put(layer.key,72,72,j*.5,s,s,0,y);
  }
  return out;
}
