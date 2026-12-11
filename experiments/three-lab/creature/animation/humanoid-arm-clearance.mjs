// G14B13: conservative ROOT-local capsule/sphere proximity diagnostic.
// Host supplies radii and posed organ centers in the SAME coordinates.
// No inferred art dimensions, mesh collision claim, or correction after IK.
const freeze=Object.freeze;
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6);
const rad=v=>Number.isFinite(v)&&v>0&&v<=1e4;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const add=(a,b,t)=>a.map((v,i)=>v+b[i]*t);
const clamp=v=>Math.max(0,Math.min(1,v));
const dist=(a,b)=>Math.hypot(...sub(a,b));
const closest=(p,a,b)=>{const d=sub(b,a),n=dot(d,d);return add(a,d,n?clamp(dot(sub(p,a),d)/n):0);};
// Minimum on closed segments: four boundary candidates plus interior pair.
function segmentDistance(a,b,c,d){
 const u=sub(b,a),v=sub(d,c),w=sub(a,c);
 const uu=dot(u,u),vv=dot(v,v),uv=dot(u,v),uw=dot(u,w),vw=dot(v,w);
 let n=Math.min(dist(a,closest(a,c,d)),dist(b,closest(b,c,d)),dist(c,closest(c,a,b)),dist(d,closest(d,a,b)));
 const determinant=uu*vv-uv*uv;
 if(determinant>0){
  const s=(uv*vw-vv*uw)/determinant,t=(uu*vw-uv*uw)/determinant;
  if(s>=0&&s<=1&&t>=0&&t<=1)n=Math.min(n,dist(add(a,u,s),add(c,v,t)));
 }
 return n;
}
const partNames=['upper','forearm','hand'],sides=['right','left'];
const partIds=sides.flatMap(side=>partNames.map(part=>side+':'+part));
const validArm=a=>a&&[a.root,a.joint,a.end,a.target].every(vec)&&typeof a.clamped==='boolean';
const validRadii=a=>a&&partNames.every(k=>rad(a[k]));
const validOrgan=o=>o&&typeof o.id==='string'&&o.id.length>0&&o.id.length<=80&&vec(o.center)&&rad(o.radius)&&
 (o.intentionalContacts===undefined||(Array.isArray(o.intentionalContacts)&&o.intentionalContacts.length<=6&&o.intentionalContacts.every(k=>partIds.includes(k))));
/** Arms RIGHT/LEFT as solved by B. Explicit intended socket contacts remain
 * reported. Caller owns proxy coverage; proxy-clear is not mesh certification. */
export function inspectHumanoidArmClearance({arms,radii,organs=[],floor=0,tolerance=1e-7}={}){
 if(!Array.isArray(arms)||arms.length!==2||!arms.every(validArm)||!Array.isArray(radii)||radii.length!==2||!radii.every(validRadii)||
 !Array.isArray(organs)||organs.length>32||!organs.every(validOrgan)||new Set(organs.map(o=>o.id)).size!==organs.length||
 !Number.isFinite(floor)||Math.abs(floor)>1e6||!Number.isFinite(tolerance)||tolerance<0||tolerance>.01)
  throw new RangeError('Invalid root-local arm clearance proxies');
 const parts=arms.map((a,i)=>[[a.root,a.joint],[a.joint,a.end],[a.end,a.end]].map(([start,end],j)=>({id:sides[i]+':'+partNames[j],start,end,radius:radii[i][partNames[j]]})));
 const rows=[];
 const push=(kind,a,b,gap,intentional=false)=>rows.push(freeze({kind,a,b,gap,intentional,overlap:gap< -tolerance}));
 for(const p of parts.flat()){
  push('floor',p.id,'floor',Math.min(p.start[1],p.end[1])-p.radius-floor);
  for(const o of organs)push('organ',p.id,o.id,dist(o.center,closest(o.center,p.start,p.end))-p.radius-o.radius,o.intentionalContacts?.includes(p.id)??false);
 }
 for(const a of parts[0])for(const b of parts[1])push('opposite-arm',a.id,b.id,segmentDistance(a.start,a.end,b.start,b.end)-a.radius-b.radius);
 const unexpected=rows.filter(r=>r.overlap&&!r.intentional),intended=rows.filter(r=>r.overlap&&r.intentional),clamped=arms.filter(a=>a.clamped).length;
 return freeze({status:clamped||unexpected.length?'proxy-blocked':'proxy-clear',clamped,organCount:organs.length,
  checks:freeze(rows),unexpected:freeze(unexpected),intentional:freeze(intended),minGap:Math.min(...rows.filter(r=>!r.intentional).map(r=>r.gap))});
}
