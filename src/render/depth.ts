// Presentation-only camera and atmospheric layers. No gameplay writes.
export function boundedCenter(v:number,span:number,world:number):number {
  return span>=world?world/2:Math.max(span/2,Math.min(world-span/2,v));
}
export class CameraFollow {
  private last=-1;
  private cx=0;
  private cy=0;
  private vw=0;
  private vh=0;
  reset():void {this.last=-1;}
  sample(t:number,x:number,y:number,w:number,h:number,world:number,reduced:boolean){
    const tx=boundedCenter(x,w,world),ty=boundedCenter(y,h,world);
    if(this.last<0||t<this.last||this.vw!==w||this.vh!==h||reduced||Math.hypot(tx-this.cx,ty-this.cy)>180){this.cx=tx;this.cy=ty;}
    else if(t>this.last){const k=1-Math.exp(-Math.min(.1,t-this.last)*12);this.cx+=(tx-this.cx)*k;this.cy+=(ty-this.cy)*k;const d=Math.hypot(tx-this.cx,ty-this.cy);if(d>28){this.cx=tx+(this.cx-tx)*28/d;this.cy=ty+(this.cy-ty)*28/d;}}
    this.cx=boundedCenter(this.cx,w,world);this.cy=boundedCenter(this.cy,h,world);
    this.last=t;this.vw=w;this.vh=h;return {x:this.cx,y:this.cy};
  }
}
export function sceneryShadow(p:{key:string;x:number;y:number;w:number;h:number}){
  if(!['tank','portal','reactor','incubator','archive'].includes(p.key))return null;
  return {key:'softShadow',x:p.x+p.w*.11,y:p.y+p.h*.32,w:p.w*1.15,h:p.h*.55,angle:0,alpha:.6};
}
export function atmosphere(t:number,reduced:boolean){
  if(reduced)return [];
  const pockets=[[600,423],[900,325],[330,800],[1450,430],[350,1310],[1390,1400]];
  return pockets.flatMap(([x,y],j)=>Array.from({length:3},(_,i)=>{
    const q=(t*.19+i/3+j*.11)%1;
    return {key:'mote',x:x+Math.sin(q*6.28+i*2+j)*47,y:y+36-q*104,w:8+i*2,h:8+i*2,angle:0,alpha:.24*Math.sin(q*Math.PI)};
  }));
}
