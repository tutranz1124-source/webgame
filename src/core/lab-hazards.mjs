// Optional environmental warning/pulse, derived solely from simulation time.
export const LAB_RULES=Object.freeze({start:45,interval:18,windup:2,radius:62,damage:12});
export function labHazardAt(elapsed,world=1800){
 if(!Number.isFinite(elapsed)||elapsed<LAB_RULES.start||!Number.isFinite(world)||world<LAB_RULES.radius*4)return null;
 const index=Math.floor((elapsed-LAB_RULES.start)/LAB_RULES.interval),born=LAB_RULES.start+index*LAB_RULES.interval,age=elapsed-born;
 if(age>=LAB_RULES.windup)return null;
 const sites=[[.33,.33],[.67,.33],[.67,.67],[.33,.67],[.5,.5]];
 const [x,y]=sites[index%sites.length];
 return {id:index,x:x*world,y:y*world,radius:LAB_RULES.radius,damage:LAB_RULES.damage,born,resolveAt:born+LAB_RULES.windup,progress:Math.max(0,age/LAB_RULES.windup)};
}
export function crossedLabPulse(previous,current,world=1800){
 if(!Number.isFinite(previous)||!Number.isFinite(current)||current<=previous||current-previous>.11)return null;
 const hazard=labHazardAt(previous,world);
 return hazard&&current+1e-9>=hazard.resolveAt?hazard:null;
}
