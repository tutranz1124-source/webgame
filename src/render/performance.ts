// Render-only helpers. Never use visibility to skip simulation or attack warnings.
export function visibleRect(x:number,y:number,margin:number,cx:number,cy:number,vw:number,vh:number):boolean {
  return Math.abs(x-cx)<=vw/2+margin&&Math.abs(y-cy)<=vh/2+margin;
}
export const TEXTURE_BUDGET=64*1024*1024;
export function textureSize(w:number,h:number,remaining:number){
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||remaining<=0)return null;
  const scale=Math.min(2,3072/Math.max(w,h),Math.sqrt(remaining/(4*w*h)));
  if(scale<1)return null;
  const width=Math.floor(w*scale),height=Math.floor(h*scale);
  return {width,height,bytes:width*height*4};
}
