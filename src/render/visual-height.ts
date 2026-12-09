// Cosmetic Z only. XY collision, damage and telegraph footprints remain authoritative.
export type FlightKind='spit'|'hostile'|'bubble'|'charged';
const unit=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
export function flightHeight(kind:FlightKind,life:number,maxLife:number,id:number,t:number,reduced:boolean):number {
  if(reduced)return 0;
  const age=1-unit(maxLife>0?life/maxLife:0);
  if(kind==='spit')return 8+8*(1-age);
  if(kind==='hostile')return 12; // Stable hostile silhouette; no deceptive dodge-height animation.
  return 12+5*Math.sin(t*4+id*.71)+(kind==='charged'?3:0);
}
export const ARC_HEIGHT=16;
export const DROPLET_BUDGET=36;
export const DROPLETS_PER_BURST=6;
export function burstDroplet(id:number,index:number,age:number,radius:number){
  const u=unit(age),a=index*Math.PI*2/DROPLETS_PER_BURST+id*.73;
  const distance=radius*(.18+.48*u)*(1+(index%3)*.12);
  return {x:Math.cos(a)*distance,y:Math.sin(a)*distance,z:10*(1-u)+28*4*u*(1-u),size:Math.max(2,7-4*u),alpha:1-u};
}
export function flightShadow(height:number){const h=Number.isFinite(height)?Math.max(0,height):0;return {scale:1+Math.min(h,48)*.014,alpha:.33/(1+h*.025)};}
