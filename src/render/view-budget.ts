// Presentation only: preserve ground-space movement and collision geometry.
export const VIEW_SPAN=480;
export function viewZoom(w:number,h:number):number {return Math.max(.1,Math.min(w,h)/VIEW_SPAN);}
export function labelFont(base:number,zoom:number):number {return Math.max(base,base/Math.max(.1,zoom));}
// Conservative world-space bounding box, including warning stroke and caps.
export function warningVisible(x0:number,y0:number,x1:number,y1:number,pad:number,cx:number,cy:number,vw:number,vh:number):boolean {
  return Math.min(x0,x1)-pad<=cx+vw/2&&Math.max(x0,x1)+pad>=cx-vw/2&&Math.min(y0,y1)-pad<=cy+vh/2&&Math.max(y0,y1)+pad>=cy-vh/2;
}
