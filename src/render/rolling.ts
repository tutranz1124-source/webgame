// Cosmetic no-slip sprite roll; never drives movement or collision.
export const ROLL_RADIUS=29;
export class RollingBlob {
  private last=-1;
  private x=0;
  private y=0;
  private angle=0;
  reset():void {this.last=-1;this.angle=0;}
  sample(t:number,x:number,y:number,reduced:boolean):number {
    if(this.last<0||t<this.last){this.last=t;this.x=x;this.y=y;this.angle=0;return 0;}
    if(t===this.last)return reduced?0:this.angle;
    const dx=x-this.x,dy=y-this.y,d=Math.hypot(dx,dy),px=dx+.22*dy,py=.70*dy;
    this.x=x;this.y=y;this.last=t;
    if(d>1e-6&&d<=180&&!reduced){const direction=Math.abs(px)>=Math.abs(py)?px:py;this.angle=(this.angle+Math.sign(direction)*d/ROLL_RADIUS)%(2*Math.PI);}
    return reduced?0:this.angle;
  }
}
export function rollingBase(layers:ReadonlyArray<{key:string}>):boolean {return layers.length===1&&layers[0].key==='nib';}
// Elliptic body support in billboard coordinates maintains approximate ground contact.
export function rollSupport(angle:number,w:number,h:number):number {return Math.hypot(.44*w*Math.sin(angle),.39*h*Math.cos(angle));}
