// G14B5: accepted starter attack snapshots only, no inferred anticipation,
// damage, hit-stop, projectile or independent timeline. RIGHT/LEFT arm order.
export const STARTER_MOTION_IDS=Object.freeze(['pistonFist','returningSpine','sporeMortar','reactiveCarapace']);
const freeze=Object.freeze;
const zero=()=>freeze([0,0,0]);
const neutral=()=>freeze({piston:null,spine:null,arms:freeze([freeze({weight:0,offset:zero()}),freeze({weight:0,offset:zero()})])});
const validRank=v=>Number.isInteger(v)&&v>=1&&v<=5;
const valid=(a,time,ranks)=>a&&STARTER_MOTION_IDS.includes(a.weapon)&&validRank(ranks[a.weapon])&&Number.isSafeInteger(a.id)&&a.id>=0&&Number.isFinite(a.releasedAt)&&a.releasedAt>=0&&a.releasedAt<=time&&Number.isFinite(a.heading)&&Number.isFinite(a.progress)&&a.progress>=0&&a.progress<=1&&['active','follow-through','recovery','interrupted'].includes(a.phase);
const smooth=u=>u*u*(3-2*u);
// Carapace requires a matching accepted retaliation receipt, including
// positive incoming HP loss. Shield-only outgoing contacts are legitimate.
// Cue angles use atan2(dy,dx); snapshots use world heading atan2(dx,dy).
const safeId=v=>Number.isSafeInteger(v)&&v>=0;
const optionalId=v=>v===null||safeId(v);
export function carapaceMatches(a,c,time,ranks,attacks){
 return !!(a&&c&&valid(a,time,ranks)&&safeId(c.id)&&c.attackId===a.id&&
  validRank(c.rank)&&Number.isFinite(c.born)&&c.born===a.releasedAt&&
  time-c.born>=0&&time-c.born<.28&&Number.isFinite(c.angle)&&
  Number.isFinite(c.x)&&Number.isFinite(c.y)&&
  Number.isFinite(c.incomingHpDamage)&&c.incomingHpDamage>0&&optionalId(c.incomingImpactId)&&
  c.target&&safeId(c.target.id)&&Number.isFinite(c.target.x)&&Number.isFinite(c.target.y)&&
  Number.isFinite(c.target.hpDamage)&&c.target.hpDamage>=0&&optionalId(c.target.impactId)&&
  Math.abs(Math.sin(a.heading)-Math.cos(c.angle))<1e-6&&
  Math.abs(Math.cos(a.heading)-Math.sin(c.angle))<1e-6&&
  attacks.filter(b=>b?.id===a.id).length===1&&
  attacks.filter(b=>b?.weapon==='reactiveCarapace').length===1);
}
export function sampleStarterMotion({enabled=false,time,heading,progression={},attacks=[],spineCatch=null,carapaceCue=null,carapaceGuardStudy=false,neutral:quiet=false}={}){
 if(enabled!==true||quiet||!Number.isFinite(time)||time<0||!Number.isFinite(heading)||!Array.isArray(attacks)||attacks.length>(validRank(progression?.reactiveCarapace)?21:20))return neutral();
 const rows=attacks.filter(a=>a?.weapon!=='reactiveCarapace'&&STARTER_MOTION_IDS.includes(a?.weapon)),ids=new Set(),weapons=new Set();
 const reactive=attacks.find(a=>a?.weapon==='reactiveCarapace');
 if(carapaceMatches(reactive,carapaceCue,time,progression,attacks))rows.push(reactive);
 for(const a of rows){
  if(!valid(a,time,progression)||ids.has(a.id)||weapons.has(a.weapon)||attacks.filter(b=>b?.id===a.id).length!==1)return neutral();
  ids.add(a.id);weapons.add(a.weapon);
 }
 const clip=(weapon)=>{
  const a=rows.find(v=>v.weapon===weapon);
  if(!a)return null;
  const weight=a.phase==='active'?1:a.phase==='follow-through'?1-smooth(a.progress):0;
  if(!weight)return null;
  const angle=a.heading-heading,arc=a.phase==='follow-through'?Math.sin(Math.PI*a.progress)**2:0;
  return freeze({id:a.id,weight,dx:Math.sin(angle),dz:Math.cos(angle),arc});
 };
 const piston=clip('pistonFist'),spine=clip('returningSpine'),mortar=clip('sporeMortar'),carapace=clip('reactiveCarapace');
 // Piston owns the right hand; Spine launch/catch owns the left.
 // Catch is accepted only from the separate receipt sampler, not inferred.
 const right=piston?{weight:piston.weight,offset:[piston.dx*18,16+2*piston.arc,piston.dz*18]}:{weight:0,offset:[0,0,0]};
 const catchPose=!spine&&validRank(progression.returningSpine)&&spineCatch&&Number.isSafeInteger(spineCatch.id)&&Number.isSafeInteger(spineCatch.attackId)&&Number.isFinite(spineCatch.weight)&&spineCatch.weight>0&&spineCatch.weight<=1&&Array.isArray(spineCatch.offset)&&spineCatch.offset.length===3&&spineCatch.offset.every(v=>Number.isFinite(v)&&Math.abs(v)<=12)?spineCatch:null;
 const left=spine?{weight:spine.weight,offset:[spine.dx*12-3*spine.arc,12+5*spine.arc,spine.dz*12]}:
 catchPose?{weight:catchPose.weight,offset:catchPose.offset.slice()}:
 piston?{weight:piston.weight,offset:[-2-piston.dx*2,6,-2-piston.dz*2]}:{weight:0,offset:[0,0,0]};
 // G14B9: raised bilateral lob, driven by the accepted launch phase only.
 // Preserve existing Piston/Spine/catch priority; blend into unused weight
 // instead of summing full-strength offsets. No pose at detonation time.
 const lob=(a,i)=>{
  if(!mortar||a.weight===1)return a;
  const side=i?-1:1,w=(1-a.weight)*mortar.weight,total=a.weight+w;
  if(!total)return a;
  const target=[mortar.dx*7+side*2,19+2*mortar.arc,mortar.dz*7+3*mortar.arc];
  return {weight:total,offset:target.map((v,j)=>(a.offset[j]*a.weight+v*w)/total)};
 };
 // G14B10: compact crossed guard/recoil toward the accepted attacker.
 // Only fills unused arm weight; no damage, body hit-stop or new clock.
 const brace=(a,i)=>{
  if(!carapace||a.weight===1)return a;
  const side=i?-1:1,w=(1-a.weight)*carapace.weight,total=a.weight+w;
  if(!total)return a;
  // G14B15: optional wider, more forward guard; retains receipt and priority.
  const target=[carapace.dx*4-side*(carapaceGuardStudy===true?4:5),9+2*carapace.arc,carapace.dz*4+(carapaceGuardStudy===true?0:-3)];
  return {weight:total,offset:target.map((v,j)=>(a.offset[j]*a.weight+v*w)/total)};
 };
 return freeze({piston,spine,...(mortar?{mortar}:{}),...(carapace?{carapace}:{}),arms:freeze([right,left].map(lob).map(brace).map(a=>freeze({weight:a.weight,offset:freeze(a.offset)})))});
}
