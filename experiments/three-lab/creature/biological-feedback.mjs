// Read-only cosmetic response. No new gameplay events or hit locations.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
export const ROLE_KEYS=Object.freeze(['swarm','armored','toxic','support']);
export function ecosystemVisualKind(e){
 if(e?.boss)return 'professor';
 if(e?.elite)return 'reject';if(e?.charger)return 'biter';if(e?.shooter)return 'intern';
 return ROLE_KEYS.includes(e?.variant)?e.variant:'enemy';
}
export function visualRigKind(kind){
 return ({professor:'reject',armored:'reject',swarm:'biter',support:'intern',toxic:'enemy'})[kind]||kind;
}
export function visualBulk(kind){return ({swarm:.68,armored:1.32,toxic:1.12,support:1,professor:1.65,reject:1.65,biter:1.15,intern:.9})[kind]||1;}
export function muscleRadiusScale(tension,rank=0,reduced=false){
 return reduced?1:1+.045*clamp(rank,0,5)/5+.075*clamp(tension);
}
// World X/Z to horizontal creature-local direction, ignoring body lean.
export function localDirection(dx,dz,heading){
 if(![dx,dz,heading].every(Number.isFinite))return null;
 const n=Math.hypot(dx,dz);if(n<1e-8)return null;
 const c=Math.cos(heading),s=Math.sin(heading);
 return [(dx*c-dz*s)/n,0,(dx*s+dz*c)/n];
}
export function eyeLook(direction,radius,reduced=false,quiet=false){
 const r=Number.isFinite(radius)&&radius>0?radius:0;
 if(reduced||quiet||!direction||!direction.every(Number.isFinite))return [0,0,.75*r];
 // Small lateral displacement on the front hemisphere, no backwards pupil.
 const x=clamp(direction[0],-1,1)*.22*r*Math.max(0,direction[2]);
 return [x,0,Math.sqrt(Math.max(0,(.75*r)**2-x*x))];
}
export function directionalMark(event,now,heading,reduced=false,quiet=false){
 if(reduced||quiet||!event||event.dead||!Number.isFinite(event.born)||!Number.isFinite(event.amount)||event.amount<=0||!Number.isFinite(now))return null;
 const age=now-event.born;if(age<0||age>=.32)return null;
 const direction=localDirection(-event.dx,-event.dy,heading);if(!direction)return null;
 const strength=clamp(Math.sqrt(event.amount)/10)*(1-age/.32)**2;
 return {direction,scale:[1.6*strength,1.1*strength,.35*strength]};
}
export function roleAccentScale(kind,act,reduced=false){
 return kind==='toxic'&&!reduced&&act?.phase==='windup'?1+.18*clamp(act.wind):1;
}
