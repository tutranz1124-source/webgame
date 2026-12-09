// Cosmetic reaction envelopes; no physics or gameplay writes.
export const IMPACT_LIFE=.34,MAX_IMPACTS=32;
export function impactPose(event,t,heading,reduced=false){
 const u=Math.max(0,Math.min(1,(t-event.born)/IMPACT_LIFE));
 const strength=Math.min(1,.35+Math.sqrt(Math.max(0,event.amount))*.12);
 const pulse=Math.exp(-7*u)*strength*(1-u),kick=reduced?0:pulse*5;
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
  const weight=e.kind==='slap'||e.kind==='charge'?1:e.kind==='blast'?.9:e.kind==='bubble'?.7:e.kind==='electric'?.45:.75;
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
