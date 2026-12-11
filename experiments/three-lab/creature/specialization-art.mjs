// Visual-only lookup for the accepted A3 specialization IDs. No combat factors.
export const ART_SPECIALIZATIONS=Object.freeze({
 tendril:Object.freeze(['long-tendril','forked-tendril']),
 bone:Object.freeze(['dense-spikes','expanding-spikes']),
 membrane:Object.freeze(['thick-membrane','quick-membrane']),
 regeneration:Object.freeze(['deep-recovery','fast-recovery'])
});
export function readArtSpecializations(progression){
 const choices={},ignored=[],source=progression?.specializations;
 if(source===undefined||source===null)return {choices:Object.freeze(choices),ignored:Object.freeze(ignored)};
 if(typeof source!=='object'||Array.isArray(source))return {choices:Object.freeze(choices),ignored:Object.freeze(['invalid-map'])};
 for(const [id,choice] of Object.entries(source)){
  const cap=id==='tendril'||id==='bone'?5:3,rank=progression[id];
  if(Object.hasOwn(ART_SPECIALIZATIONS,id)&&ART_SPECIALIZATIONS[id].includes(choice)&&Number.isInteger(rank)&&rank>=3&&rank<=cap)choices[id]=choice;
  else ignored.push(id);
 }
 return {choices:Object.freeze(choices),ignored:Object.freeze(ignored.sort())};
}
// A short decorative secondary tip shares the third anchor of the primary
// tendril. It follows the accepted posed curve, never the attack footprint.
export function forkTipAnchors(anchors){
 if(!Array.isArray(anchors)||anchors.length!==5||!anchors.every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)))throw new RangeError('Expected five finite anchors');
 const root=anchors[2],d=anchors[3].map((v,i)=>v-root[i]),n=Math.hypot(...d);
 if(n<1e-8)return null;
 const u=d.map(v=>v/n),ref=Math.abs(u[1])>.9?[1,0,0]:[0,1,0],cross=[ref[1]*u[2]-ref[2]*u[1],ref[2]*u[0]-ref[0]*u[2],ref[0]*u[1]-ref[1]*u[0]],m=Math.hypot(...cross),v=cross.map(x=>x/m);
 return Array.from({length:5},(_,i)=>{const t=i/4;return root.map((x,j)=>x+n*(1.15*t*u[j]+.7*t*t*v[j]));});
}
// B4.1 helper injected by D; C lane stays runnable before branches merge.
// Reject malformed/disconnected outputs, preserving the neutral visual.
export function acceptedTendrilPose(neutral,{samplePose,response,heading=0,reduced=false}={}){
 if(reduced||typeof samplePose!=='function'||!response)return neutral;
 const posed=samplePose(neutral,response,heading,reduced);
 if(!Array.isArray(posed)||posed.length!==5||!posed.every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)))return neutral;
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 if(dist(posed[0],neutral[0])>1e-6)return neutral;
 for(let i=1;i<5;i++)if(Math.abs(dist(posed[i],posed[i-1])-dist(neutral[i],neutral[i-1]))>1e-5)return neutral;
 return posed;
}

// B8 optional helper. A release may change cosmetic length/radius only.
export function acceptedSpinePose(neutral,{samplePose,response,reduced=false}={}){
 if(reduced||typeof samplePose!=='function'||!response)return neutral;
 const posed=samplePose(neutral,response,reduced);
 if(!Array.isArray(posed)||posed.length!==neutral.length)return neutral;
 const same=(a,b)=>Array.isArray(a)&&a.length===3&&a.every((v,i)=>Number.isFinite(v)&&Math.abs(v-b[i])<=1e-7);
 for(let i=0;i<neutral.length;i++){
  const p=posed[i],n=neutral[i];
  if(!p||p.id!==n.id||!same(p.root,n.root)||!same(p.axis,n.axis)||!Number.isFinite(p.length)||!Number.isFinite(p.radius)||p.length<n.length*.8||p.length>n.length*1.2||p.radius<n.radius*.8||p.radius>n.radius*1.2)return neutral;
 }
 return posed;
}
