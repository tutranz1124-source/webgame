// A26 terminal presentation only. The victory event is never generated here.
const point=p=>[p?.x,p?.y].every(Number.isFinite);
const int=n=>Number.isSafeInteger(n)&&n>0;
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const profile=x=>['guardianTrial','guardianPractice','guardianPatternTrial','guardianPatternPractice'].includes(x);
export function captureGuardianVictory(before,snapshot,events,heavyCaptures){
 if(before?.mode!=='bridgebound'||snapshot?.mode!=='bridgebound'||before.version!==1||snapshot.version!==1||
 before.runId!==snapshot.runId||before.status!=='running'||snapshot.status!=='victory'||snapshot.tick!==before.tick+1||
 !profile(before.finale?.profile)||before.finale.profile!==snapshot.finale?.profile||
 before.finale.state!=='engaged'||snapshot.finale.state!=='cleared'||!int(snapshot.finale.actorId)||
 before.finale.actorId!==snapshot.finale.actorId||!Array.isArray(events)||!Array.isArray(heavyCaptures)||
 !Array.isArray(before.creatures)||!Array.isArray(snapshot.creatures)||!(snapshot.player?.hp>0)||!point(snapshot.player.position))return null;
 const id=snapshot.finale.actorId,actor=before.creatures.find(a=>a.id===id&&a.guardian===true&&a.state==='active'&&a.hp>0);
 if(!actor||snapshot.creatures.some(a=>a.id===id))return null;
 let cursor=null;
 for(const e of events){if(e?.runId!==snapshot.runId||e.tick!==snapshot.tick||!int(e.eventId)||cursor!==null&&e.eventId!==cursor+1)return null;cursor=e.eventId;}
 const v=events.at(-1),kill=events.at(-2);
 if(v?.kind!=='victory'||v.actorId!==id||kill?.kind!=='kill'||kill.actorId!==id||kill.causeEventId!==v.causeEventId)return null;
 const cause=events.find(e=>e.eventId===v.causeEventId);
 if(!cause||cause.eventId>=kill.eventId||cause.attackId!==kill.attackId||cause.result!=='fatal'||cause.targetHp!==0||!(cause.hpDamage>0)||
 !(cause.kind==='contact'&&cause.sourceId===0&&cause.targetId===id||['elementDamage','signatureDamage'].includes(cause.kind)&&cause.sourceId===0&&cause.actorId===id))return null;
 const death=heavyCaptures.find(c=>c.runId===snapshot.runId&&c.tick===snapshot.tick&&c.actorId===id&&c.eventId===cause.eventId&&c.terminalEventId===kill.eventId);
 if(!death||!point(death.position))return null;
 return {runId:snapshot.runId,tick:snapshot.tick,actorId:id,eventId:v.eventId,causeEventId:cause.eventId,killEventId:kill.eventId,position:{...snapshot.player.position},guardianPosition:{...death.position}};
}
// Explicit cosmetic age, measured in nominal 60Hz ticks by the host.
// Host owns frozen warrior pose, blending, IK, death disposal and terminal rendering.
// No autonomous clock or simulated victory/attack. Reduced motion: settle only.
export function sampleGuardianVictory(capture,age,{reduced=false}={}){
 if(!capture||!int(capture.eventId)||!int(capture.actorId)||!point(capture.position)||!Number.isFinite(age)||age<0||typeof reduced!=='boolean')return null;
 const settle=smooth(age/24),raise=smooth((age-24)/22),lower=smooth((age-64)/24);
 const salute=reduced?0:raise*(1-lower);
 return {runId:capture.runId,actorId:capture.actorId,eventId:capture.eventId,position:{...capture.position},
  settle,salute,bodyPitch:-.035*salute,bodyY:.2*salute,wristOffsets:salute===0?[[0,0,0],[0,0,0]]:[[0,.24*salute,-.06*salute],[0,.08*salute,0]],
  finished:age>=88};
}
