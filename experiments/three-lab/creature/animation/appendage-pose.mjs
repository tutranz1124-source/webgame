// Cosmetic pose of C's existing five body-local anchors. Root stays attached.
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
// Spherical interpolation avoids the zero-vector snap of normalized linear blending.
// Near antipodes, blend toward a deterministic perpendicular before the final target.
function directionBlend(a,b,w){
 const dot=Math.max(-1,Math.min(1,a.reduce((s,v,i)=>s+v*b[i],0)));
 if(w<=0)return a;if(w>=1)return b;
 if(dot>.9995){const v=a.map((x,i)=>x+(b[i]-x)*w),n=Math.hypot(...v);return v.map(x=>x/n);}
 let tangent=b.map((x,i)=>x-dot*a[i]),n=Math.hypot(...tangent);
 if(n<1e-8){
  const index=a.map(Math.abs).indexOf(Math.min(...a.map(Math.abs)));
  tangent=a.map((x,i)=>(i===index?1:0)-a[index]*x);n=Math.hypot(...tangent);
 }
 const angle=Math.acos(dot)*w;
 return a.map((x,i)=>x*Math.cos(angle)+tangent[i]/n*Math.sin(angle));
}
export function sampleTendrilAnchors(neutral,pose,heading=0,reduced=false){
 if(!Array.isArray(neutral)||neutral.length!==5||!neutral.every(vec))throw new RangeError('Expected five finite body-local anchors');
 const copy=()=>neutral.map(v=>Object.freeze(v.slice()));
 const w=reduced?0:clamp(pose?.cues?.tendrilRelease);
 const angle=pose?.cues?.tendrilWorldHeading;
 if(!w||!Number.isFinite(angle)||!Number.isFinite(heading)||!pose?.tendrilGeometry)return Object.freeze(copy());
 const root=neutral[0],a=angle-heading,dx=Math.sin(a),dz=Math.cos(a),out=[Object.freeze(root.slice())];
 const variant=pose.tendrilGeometry.specialization;
 const bend=variant==='forked-tendril'?1.5:variant==='long-tendril'?.4:1;
 // Preserve each neutral segment's length; the direction changes, not hit geometry.
 for(let i=1;i<5;i++){
  const d=neutral[i].map((v,j)=>v-neutral[i-1][j]),len=Math.hypot(...d),u=i/4;
  const target=[dx+Math.cos(a)*bend*.22*Math.sin(Math.PI*u),.18-.35*u,dz-Math.sin(a)*bend*.22*Math.sin(Math.PI*u)];
  const n=Math.hypot(...target);
  const step=len>1e-8?directionBlend(d.map(v=>v/len),target.map(v=>v/n),w).map(v=>v*len):d;
  out.push(Object.freeze(out[i-1].map((v,j)=>v+step[j])));
 }
 return Object.freeze(out);
}

/** Optional cosmetic spine extension. C retains surface roots, axes, slot count,
 * material and mesh ownership. No use of gameplay radius and no per-spine hit.
 */
export function sampleSpinePose(spines,pose,reduced=false){
 if(!Array.isArray(spines)||spines.length>9||spines.some(p=>!p||!vec(p.root)||!vec(p.axis)||Math.abs(Math.hypot(...p.axis)-1)>1e-5||!Number.isFinite(p.length)||p.length<=0||!Number.isFinite(p.radius)||p.radius<=0))throw new RangeError('Invalid spine art');
 const w=reduced||!pose?.boneGeometry?0:clamp(pose?.cues?.boneRelease),variant=pose?.boneGeometry?.specialization;
 if(w===0)return spines;
 // Dense compresses/thickens, expanding extends lightly from the same roots.
 const length=variant==='dense-spikes'?-.08:variant==='expanding-spikes'?.18:.10;
 const radius=variant==='dense-spikes'?.14:variant==='expanding-spikes'?-.06:.04;
 return Object.freeze(spines.map(p=>Object.freeze({...p,length:p.length*(1+length*w),radius:p.radius*(1+radius*w)})));
}
