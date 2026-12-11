import { RADIUS, battlefieldBounds, clampBattlefield, type BattlefieldBounds, type Vec } from './feasibility.ts';

export type CrowdEnemy = Readonly<Vec & {id:number;radius:number}>;
export const CROWD_RULES=Object.freeze({normalRadius:14,specialRadius:18,eliteRadius:28,padding:6,separationWeight:2.5});
export type SteeringOptions=Readonly<{speed:number;dt:number;minRange:number;maxRange:number;orbitAtRest?:boolean;bounds?:BattlefieldBounds}>;
const distance=(a:Readonly<Vec>,b:Readonly<Vec>)=>Math.hypot(a.x-b.x,a.y-b.y);

/** Fixed-step positional steering, not collision resolution or attack logic. */
export function steerEnemy(self:CrowdEnemy,player:Readonly<Vec>,crowd:readonly CrowdEnemy[],o:SteeringOptions):Vec {
  const {speed,dt,minRange,maxRange,orbitAtRest=false,bounds=battlefieldBounds()}=o;
  const bounded=(x:number,y:number):Vec=>clampBattlefield({x,y},bounds,RADIUS);
  const stay={x:self.x,y:self.y},travel=speed*dt;
  if(!Number.isFinite(travel)||travel<=0)return stay;
  const dx=player.x-self.x,dy=player.y-self.y,d=Math.hypot(dx,dy);
  if(!Number.isFinite(d))return stay;
  const radial=d>maxRange?1:d<minRange&&!orbitAtRest?-1:0;
  const limit=radial===1?Math.min(travel,d-maxRange):radial===-1?Math.min(travel,minRange-d):travel;
  const ux=d>1e-9?dx/d:1,uy=d>1e-9?dy/d:0;
  const direct=radial?bounded(self.x+radial*ux*limit,self.y+radial*uy*limit):stay;
  const nearby=crowd.filter(n=>n.id!==self.id&&distance(self,n)<self.radius+n.radius+CROWD_RULES.padding+travel);
  if(!nearby.length||(!radial&&(!orbitAtRest||d<1)))return direct;
  let nearest=nearby[0];
  for(const n of nearby){const a=distance(self,n),b=distance(self,nearest);if(a<b||(a===b&&n.id<nearest.id))nearest=n;}
  const side=self.id<nearest.id?1:-1;
  const error=(r:number)=>radial===1?Math.max(0,r-maxRange):radial===-1?Math.max(0,minRange-r):0;
  const score=(p:Vec)=>{
    let value=-error(distance(p,player));
    for(const n of nearby)value-=CROWD_RULES.separationWeight*Math.max(0,self.radius+n.radius+CROWD_RULES.padding-distance(p,n));
    // Coincident actors otherwise see identical separation in every direction.
    if(radial&&distance(self,nearest)<1e-8)value+=2*side*radial*(ux*(p.y-self.y)-uy*(p.x-self.x));
    return value;
  };
  let best=direct,high=score(direct);
  for(const angle of radial?[side*Math.PI/3,-side*Math.PI/3,side*Math.PI/6,-side*Math.PI/6]:[side,-side]){
    let p:Vec;
    if(radial){const c=Math.cos(angle),s=Math.sin(angle);p=bounded(self.x+radial*limit*(ux*c-uy*s),self.y+radial*limit*(uy*c+ux*s));}
    else {const a=Math.atan2(self.y-player.y,self.x-player.x)+angle*Math.min(travel/d,Math.PI/3);p=bounded(player.x+Math.cos(a)*d,player.y+Math.sin(a)*d);}
    const r=distance(p,player);
    if(radial===1&&(r>d+1e-8||r<maxRange-1e-8))continue;
    if(radial===-1&&(r<d-1e-8||r>minRange+1e-8))continue;
    if(!radial&&r>d+1e-8)continue;
    const value=score(p);if(value>high+1e-8){best=p;high=value;}
  }
  return best;
}
