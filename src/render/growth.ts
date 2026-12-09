// Render-only growth. The simulation owns ranks, acquisition and attack timing.
export type GrowthLayer={key:string;scale:number};
export type GrowthPart={key:string;x:number;y:number;w:number;h:number;rotation:number};
export type GrowthQ=[number,number,number,number];
export const GROWTH_TIME=.55;
const clampGrowth=(v:number)=>Math.max(0,Math.min(1,v));
export class MutationGrowth {
  private last=-1;
  private legsAt:number|null=null;
  private legQ:GrowthQ|null=null;
  private entries=new Map<string,{from:number;to:number;at:number}>();
  reset():void {this.last=-1;this.entries.clear();this.legsAt=null;this.legQ=null;}
  sample(t:number,layers:ReadonlyArray<GrowthLayer>,reduced:boolean):Record<string,number>{
    if(t<this.last)this.reset();this.last=t;
    const result:Record<string,number>={},live=new Set(layers.map(l=>l.key));
    if(live.has('legs')){if(this.legsAt===null)this.legsAt=t;}else{this.legsAt=null;this.legQ=null;}
    for(const k of this.entries.keys())if(!live.has(k))this.entries.delete(k);
    const value=(e:{from:number;to:number;at:number})=>{const u=clampGrowth((t-e.at)/GROWTH_TIME);return e.from+(e.to-e.from)*u*u*(3-2*u);};
    for(const l of layers){if(l.key==='nib')continue;let e=this.entries.get(l.key);
      if(!e||e.to!==l.scale){e={from:e?value(e):l.scale*.24,to:l.scale,at:t};this.entries.set(l.key,e);}
      result[l.key]=reduced?1:Math.min(1,value(e)/l.scale);
    }return result;
  }
  legPose(t:number,q:GrowthQ,reduced:boolean){
    if(this.legsAt===null)return {blend:0,q};
    if(!this.legQ)this.legQ=[...q];
    const u=clampGrowth((t-this.legsAt)/GROWTH_TIME),blend=reduced?1:u*u*(3-2*u);
    return {blend,q:settleRoll(this.legQ,blend)};
  }
}
const roots:Record<string,[string,number,number]>={springLeft:['legs',44,88],springRight:['legs',94,88],glandLeft:['gland',43,81],glandRight:['gland',102,81],arm:['arm',101,78],bellyBase:['belly',72,108],bellyLeft:['belly',63,109],bellyRight:['belly',90,109],shockBase:['shockbody',72,108],shockLeft:['shockbody',57,109],shockRight:['shockbody',96,109],shockAntennaLeft:['shockbody',43,94],shockAntennaRight:['shockbody',101,94],coilLeft:['coil',37,56],coilRight:['coil',109,48],skin:['skin',72,72],nerves:['nerves',72,72],unit:['unit',72,108],overcharge:['overcharge',72,72]};
export function growParts(parts:ReadonlyArray<GrowthPart>,growth:Record<string,number>):GrowthPart[]{
  return parts.map(p=>{const root=roots[p.key];if(!root)return p;const g=growth[root[0]]??1;if(g===1)return p;
    const x=(root[1]-72)*(1-g)*p.w/144,y=(root[2]-72)*(1-g)*p.h/144,c=Math.cos(p.rotation),s=Math.sin(p.rotation);
    return {...p,x:p.x+x*c-y*s,y:p.y+x*s+y*c,w:p.w*g,h:p.h*g};});
}
export function settleRoll(q:GrowthQ,amount:number):GrowthQ {
  const u=clampGrowth(amount),sign=q[3]<0?-1:1;
  const r:GrowthQ=[q[0]*(1-u),q[1]*(1-u),q[2]*(1-u),q[3]*(1-u)+sign*u],n=Math.hypot(...r);
  return r.map(v=>v/n) as GrowthQ;
}

// Connect only anatomical organs, not full-body overlays or facial features.
const seamKeys=new Set(['springLeft','springRight','glandLeft','glandRight','arm','bellyLeft','bellyRight','shockLeft','shockRight','shockAntennaLeft','shockAntennaRight','coilLeft','coilRight']);
export function organSeam(p:GrowthPart,body:GrowthPart){
  const root=roots[p.key];if(!root||!seamKeys.has(p.key))return null;
  const c=Math.cos(p.rotation),s=Math.sin(p.rotation),x=(root[1]-72)*p.w/144,y=(root[2]-72)*p.h/144;
  const ex=p.x+x*c-y*s,ey=p.y+x*s+y*c,dx=ex-body.x,dy=ey-body.y,d=Math.hypot(dx,dy);
  if(!Number.isFinite(d)||d<1e-6||body.w<=0||body.h<=0)return null;
  const ux=dx/d,uy=dy/d,bc=Math.cos(body.rotation),bs=Math.sin(body.rotation);
  const rx=body.w*54/112,ry=body.h*54/112;
  const reach=1/Math.hypot((ux*bc+uy*bs)/rx,(-ux*bs+uy*bc)/ry);
  // Overlap the core even when the organ root lies outside its new round silhouette.
  const width=Math.min(8,Math.max(.8,Math.min(p.w,p.h)*.085));
  const start=Math.max(0,Math.min(reach*.76,d-width*.8));
  return {ax:body.x+ux*start,ay:body.y+uy*start,bx:ex+ux*width*.35,by:ey+uy*width*.35,width,ux,uy};
}
