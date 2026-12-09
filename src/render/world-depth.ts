import { GROUND_SHEAR, GROUND_Y } from './projection.ts';
// Pure visual geometry. Blocks never modify movement, collision or attack reach.
export type Block={x0:number;y0:number;x1:number;y1:number;h:number};
export type GroundVertex={x:number;y:number};
export function liftedVertex(x:number,y:number,h:number):GroundVertex {
  return {x:x+GROUND_SHEAR*h/GROUND_Y,y:y-h/GROUND_Y};
}
export function blockFaces(b:Block){
  const a=liftedVertex(b.x0,b.y0,b.h),c=liftedVertex(b.x1,b.y0,b.h),d=liftedVertex(b.x1,b.y1,b.h),e=liftedVertex(b.x0,b.y1,b.h);
  return {top:[a,c,d,e],side:[a,e,{x:b.x0,y:b.y1},{x:b.x0,y:b.y0}],front:[e,d,{x:b.x1,y:b.y1},{x:b.x0,y:b.y1}]};
}
export function wallBlock(p:{x:number;y:number;w:number;angle:number},world:number):Block {
  const horizontal=Math.abs(Math.cos(p.angle))>.5,half=p.w/2-1;
  return {x0:Math.max(0,p.x-(horizontal?half:12)),x1:Math.min(world,p.x+(horizontal?half:12)),y0:Math.max(0,p.y-(horizontal?12:half)),y1:Math.min(world,p.y+(horizontal?12:half)),h:horizontal?(p.y<world/2?58:18):(p.x<world/2?38:22)};
}
export function machineBlock(p:{x:number;y:number;w:number;h:number}):Block {
  return {x0:p.x-p.w*.43,x1:p.x+p.w*.43,y0:p.y-p.h*.34,y1:p.y+p.h*.08,h:14};
}
export function propOpacity(p:{x:number;y:number;w:number;h:number},x:number,y:number):number {
  const dx=x-p.x+GROUND_SHEAR*(y-p.y),dy=GROUND_Y*(y-p.y);
  return y<p.y+p.h*.08&&dy>-p.h*.85&&Math.abs(dx)<p.w*.57?.48:1;
}
