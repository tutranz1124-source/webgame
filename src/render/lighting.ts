import { GROUND_SHEAR, GROUND_Y } from './projection.ts';
export type LightProp={key:string;x:number;y:number;w:number;h:number};
export const LIGHT_CAST={x:.64,y:.42} as const;
export function castShadow(x:number,y:number,w:number,h:number,height:number){
  const z=Math.max(0,Math.min(180,height)),dx=LIGHT_CAST.x*z,dy=LIGHT_CAST.y*z,length=Math.hypot(dx,dy);
  return {key:'softShadow',x:x+dx*.5,y:y+dy*.5,w:w+length,h:Math.max(8,h),angle:Math.atan2(LIGHT_CAST.y,LIGHT_CAST.x),alpha:.58};
}
export function occlusionAlpha(p:LightProp,x:number,y:number):number {
  if(y>=p.y+p.h*.08)return 1;
  const sx=x-p.x+GROUND_SHEAR*(y-p.y),sy=GROUND_Y*(y-p.y);
  const edge=Math.min((p.w*.68-Math.abs(sx))/24,(sy+p.h*.96)/24,(p.h*.08*GROUND_Y-sy)/14);
  const u=Math.max(0,Math.min(1,edge));
  return 1-.60*u*u*(3-2*u);
}
const colors:Readonly<Record<string,string>>={reactor:'#e8c77a',incubator:'#9bd8b5',tank:'#9bd8b5',portal:'#cce68d',archive:'#9cc9d8',machine:'#e8c77a'};
export function reflectedLight(props:ReadonlyArray<LightProp>,x:number,y:number){
  let best:{color:string;dx:number;dy:number;strength:number}|null=null;
  for(const p of props){const color=colors[p.key];if(!color)continue;const dx=p.x-x+GROUND_SHEAR*(p.y-y),dy=GROUND_Y*(p.y-y)-p.h*.45,d=Math.hypot(dx,dy),range=p.w*1.15;
    const strength=.23*Math.max(0,1-d/range)**2;
    if(strength>.015&&(!best||strength>best.strength))best={color,dx,dy,strength};
  }
  return best;
}
export function wallShadow(b:{x0:number;y0:number;x1:number;y1:number;h:number}){
  const dx=LIGHT_CAST.x*b.h,dy=LIGHT_CAST.y*b.h;
  return [{x:b.x0,y:b.y0},{x:b.x1,y:b.y0},{x:b.x1+dx,y:b.y0+dy},{x:b.x1+dx,y:b.y1+dy},{x:b.x0+dx,y:b.y1+dy},{x:b.x0,y:b.y1}];
}
