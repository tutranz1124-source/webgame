// Diagnostic-only initial live crowd; use real core role factories in the host.
export const CROWD_COUNTS=Object.freeze([12,24,36]);
export const CROWD_WINDOW=Object.freeze({warmup:15,frames:45});
export function crowdCount(params,g08,tactical,preset){
 if(!g08||!tactical||preset!=='g08-arsenal'||params.get('practice')!=='1'||params.get('benchmark')!=='1')return 0;
 const raw=params.get('crowd');
 return ['12','24','36'].includes(raw)?Number(raw):0;
}
export function crowdLayout(count,center,world){
 if(!CROWD_COUNTS.includes(count)||![center?.x,center?.y,world].every(Number.isFinite)||world<900||center.x<420||center.x>world-420||center.y<420||center.y>world-420)throw new RangeError('Invalid crowd fixture');
 const roles=['tank','support','controller'];
 return Array.from({length:count},(_,i)=>{const ring=Math.floor(i/12),angle=2*Math.PI*(i%12)/12+ring*Math.PI/12,radius=220+ring*90;
  return {id:20001+i,x:center.x+Math.cos(angle)*radius,y:center.y+Math.sin(angle)*radius,role:roles[i%3]};});
}
