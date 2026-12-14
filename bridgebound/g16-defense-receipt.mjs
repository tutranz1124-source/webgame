// Read-only G16 mitigation provenance. Never rewrite a receipt for legacy consumers.
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
const point=p=>[p?.x,p?.y].every(Number.isFinite);
export function g16DefenseReceipt(e){
 if(e?.kind!=='contact'||e.targetId!==0||!Number.isSafeInteger(e.sourceId)||e.sourceId<=0||
 !['hit','fatal'].includes(e.result)||!Number.isSafeInteger(e.hpDamage)||e.hpDamage<=0||
 !nonnegative(e.targetHp)||(e.targetHp===0)!==(e.result==='fatal')||
 !Number.isSafeInteger(e.eventId)||e.eventId<=0||!Number.isSafeInteger(e.attackId)||e.attackId<=0||
 !point(e.sourcePosition)||!point(e.targetPosition)||!point(e.direction)||
 Math.abs(Math.hypot(e.direction.x,e.direction.y)-1)>1e-5||!e.g16)return null;
 const {guardMitigation:guard,earthMitigation:earth,mitigatedDamage:total}=e;
 const {blessingMitigation:fortitude,graceMitigation:grace}=e.g16;
 if(![guard,earth,fortitude,grace,total].every(nonnegative)||total!==guard+earth+fortitude+grace||fortitude+grace===0)return null;
 return {eventId:e.eventId,tick:e.tick,guard,earth,fortitude,grace,total,amount:fortitude+grace,x:e.targetPosition.x,z:e.targetPosition.y};
}
