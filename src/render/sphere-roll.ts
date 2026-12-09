// Camera-space quaternion for a rolling sphere. Presentation only.
export type RollQ=[number,number,number,number];
export class SphereRoll {
  private last=-1;
  private x=0;
  private y=0;
  private q:RollQ=[0,0,0,1];
  reset():void {this.last=-1;this.q=[0,0,0,1];}
  sample(t:number,x:number,y:number,reduced:boolean):RollQ {
    if(this.last<0||t<this.last){this.last=t;this.x=x;this.y=y;this.q=[0,0,0,1];return this.q;}
    if(t===this.last)return reduced?[0,0,0,1]:this.q;
    const dx=x-this.x,dy=y-this.y,d=Math.hypot(dx,dy);this.x=x;this.y=y;this.last=t;
    if(reduced||d<1e-6||d>180)return reduced?[0,0,0,1]:this.q;
    // Ground tangent and normal in camera coordinates; oblique screen heading retained.
    const k=Math.sqrt(1-.70*.70),vx=dx+.22*dy,vy=.70*dy,vz=k*dy;
    const ax=-k*vz-.70*vy,ay=.70*vx,az=k*vx,n=Math.hypot(ax,ay,az);
    const s=Math.sin(d/58)/n,c=Math.cos(d/58),a=ax*s,b=ay*s,e=az*s,[u,v,w,r]=this.q;
    const next:RollQ=[c*u+a*r+b*w-e*v,c*v-a*w+b*r+e*u,c*w+a*v-b*u+e*r,c*r-a*u-b*v-e*w];
    const norm=Math.hypot(...next);this.q=next.map(v=>v/norm) as RollQ;return this.q;
  }
}
// Inverse orientation transforms each visible surface normal into local texture space.
export function inverseRoll(q:RollQ):number[]{
  const [x,y,z,w]=q;return [1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)];
}
