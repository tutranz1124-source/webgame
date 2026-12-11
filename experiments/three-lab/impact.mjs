// Cosmetic reaction envelopes; no physics or gameplay writes.
export const IMPACT_LIFE=.34,MAX_IMPACTS=32;
// Shared cosmetic strength and type weighting. Amount is actual HP damage.
export function impactStrength(amount){return Math.min(1,.35+Math.sqrt(Math.max(0,amount))*.12);}
export function impactKindWeight(kind){return kind==='slap'||kind==='charge'?1:kind==='blast'?.9:kind==='bubble'?.7:kind==='electric'?.45:.75;}
export function localImpactDirection(dx,dy,heading){
 if(![dx,dy,heading].every(Number.isFinite))return [0,0];
 const n=Math.max(1,Math.hypot(dx,dy)),c=Math.cos(heading),s=Math.sin(heading);
 return [c*(dx/n)-s*(dy/n),s*(dx/n)+c*(dy/n)];
}
// Director-only angular reaction. D still owns legacy translation/compression.
// Preserve the short existing hit-react window and do not add another impact event.
export function sampleImpactAngles(event,t,heading){
 if(!event||!Number.isFinite(t)||!Number.isFinite(event.born)||event.born<0||!Number.isFinite(event.amount)||event.amount<=0||t<event.born||t-event.born>=.22)return {pitch:0,roll:0};
 const [x,z]=localImpactDirection(event.dx,event.dy,heading);
 const u=Math.max(0,Math.min(1,1-(t-event.born)/.22));
 const weight=u*impactStrength(event.amount)*impactKindWeight(event.kind);
 return {pitch:z*weight*.08,roll:x*weight*.16};
}
export function impactPose(event,t,heading,reduced=false){
 const u=Math.max(0,Math.min(1,(t-event.born)/IMPACT_LIFE));
 const strength=impactStrength(event.amount);
 // Longer, monotonic recovery with the same initial impulse and lifetime.
 const pulse=(1+4*u)*Math.exp(-6*u)*strength*(1-u)**2,kick=reduced?0:pulse*5;
 const localX=Math.cos(heading)*event.dx-Math.sin(heading)*event.dy;
 const localZ=Math.sin(heading)*event.dx+Math.cos(heading)*event.dy;
 return {u,flash:pulse,offsetX:localX*kick,offsetZ:localZ*kick,compress:reduced?1:1-.22*pulse,spread:reduced?1:1+.14*pulse,tilt:reduced?0:localX*pulse*.22};
}
export function activeImpacts(previous,events,t){
 return [...previous,...events].filter(e=>t>=e.born&&t-e.born<IMPACT_LIFE).slice(-MAX_IMPACTS);
}
export function impactParticle(e,i,t){
 const u=Math.max(0,Math.min(1,(t-e.born)/IMPACT_LIFE)),angle=i*Math.PI/3+e.id*2.39996,dist=(7+i%3*3)*(1-(1-u)**2);
 return {x:e.x+Math.cos(angle)*dist+e.dx*dist*.6,y:8+Math.sin(Math.PI*u)*(9+i%3*3),z:e.y+Math.sin(angle)*dist+e.dy*dist*.6,size:Math.max(.01,2.2*(1-u))};
}

// G03.B15 — bounded multi-hit composition, one target per call.
export function combineImpactPoses(events,t,heading,reduced=false){
 const neutral={u:1,flash:0,offsetX:0,offsetZ:0,compress:1,spread:1,tilt:0};
 if(!Number.isFinite(t)||!Number.isFinite(heading)||!Array.isArray(events))return neutral;
 const valid=events.filter(e=>e&&Number.isFinite(e.born)&&Number.isFinite(e.amount)&&e.amount>0&&Number.isFinite(e.dx)&&Number.isFinite(e.dy)&&t>=e.born&&t-e.born<IMPACT_LIFE);
 // Sort a new array, deduplicate sequence IDs, and cap the contributions per target.
 valid.sort((a,b)=>b.born-a.born||(Number.isFinite(b.id)?b.id:0)-(Number.isFinite(a.id)?a.id:0));
 const seen=new Set(),out={...neutral};let count=0;
 for(const e of valid){
  if(e.id!=null&&seen.has(e.id))continue;
  if(e.id!=null)seen.add(e.id);
  const len=Math.hypot(e.dx,e.dy);
  const normalized={...e,dx:len>1?e.dx/len:e.dx,dy:len>1?e.dy/len:e.dy};
  const p=impactPose(normalized,t,heading,reduced);
  const weight=impactKindWeight(e.kind);
  out.u=Math.min(out.u,p.u);out.flash=Math.max(out.flash,p.flash);
  out.offsetX+=p.offsetX*weight;out.offsetZ+=p.offsetZ*weight;
  out.compress-= (1-p.compress)*weight;out.spread+=(p.spread-1)*weight;out.tilt+=p.tilt*weight;
  if(++count===4)break;
 }
 const mag=Math.hypot(out.offsetX,out.offsetZ);
 if(mag>5){out.offsetX*=5/mag;out.offsetZ*=5/mag;}
 out.compress=Math.max(.78,Math.min(1,out.compress));
 out.spread=Math.max(1,Math.min(1.14,out.spread));
 out.tilt=Math.max(-.22,Math.min(.22,out.tilt));
 return out;
}

export function indexImpactsByTarget(events){
 const grouped=new Map();
 for(const e of events||[]){if(!e||!Number.isSafeInteger(e.target))continue;let list=grouped.get(e.target);if(!list){list=[];grouped.set(e.target,list);}list.push(e);}
 return grouped;
}

// G11B5: optional presentation-only visual mass. Apply once AFTER the existing
// multi-hit composition. The host supplies known actor identity and phase;
// never derive mass from HP, damage, or a warning's geometry.
const MASS_PROFILES=Object.freeze({
 armored:Object.freeze([.55,.68,.55]),
 reject:Object.freeze([.48,.64,.48]),
 boss:Object.freeze([.34,.55,.35])
});
export function weightImpactPose(pose,{kind,phase,reduced=false}={}){
 if(!pose||reduced||!Object.hasOwn(MASS_PROFILES,kind))return pose;
 if(![pose.offsetX,pose.offsetZ,pose.compress,pose.spread,pose.tilt].every(Number.isFinite))return pose;
 const [travel,deform,angle]=MASS_PROFILES[kind];
 // During an accepted tell or charge preserve its readable posture.
 const brace=phase==='windup'||phase==='charge'?.65:1;
 return {...pose,offsetX:pose.offsetX*travel*brace,offsetZ:pose.offsetZ*travel*brace,
  compress:1+(pose.compress-1)*deform*brace,spread:1+(pose.spread-1)*deform*brace,
  tilt:pose.tilt*angle*brace};
}
