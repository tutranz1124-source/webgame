// Oblique three-quarter presentation. Simulation stays on its original XY plane.
export const GROUND_SHEAR=.22,GROUND_Y=.70;
export function projectPoint(x:number,y:number,height=0){return {x:x+GROUND_SHEAR*y,y:GROUND_Y*y-height};}
export function screenMove(x:number,y:number){const magnitude=Math.min(1,Math.hypot(x,y));if(!magnitude)return {x:0,y:0};const wy=y/GROUND_Y,wx=x-GROUND_SHEAR*wy,d=Math.hypot(wx,wy);return {x:wx/d*magnitude,y:wy/d*magnitude};}
export function groundView(w:number,h:number){const vh=h/GROUND_Y;return {vw:w+GROUND_SHEAR*vh,vh};}
export function depthOrder<T extends {y:number;order:number}>(items:T[]){return items.sort((a,b)=>a.y-b.y||a.order-b.order);}
export function isTall(key:string){return ['tank','portal','reactor','incubator','archive'].includes(key);}
