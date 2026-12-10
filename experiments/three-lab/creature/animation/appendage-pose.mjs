// Cosmetic pose of C's existing five body-local anchors. Root stays attached.
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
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
  const n=Math.hypot(...target),mixed=d.map((v,j)=>(1-w)*v+w*target[j]*len/n),m=Math.hypot(...mixed);
  const step=m>1e-8?mixed.map(v=>v*len/m):d;
  out.push(Object.freeze(out[i-1].map((v,j)=>v+step[j])));
 }
 return Object.freeze(out);
}
