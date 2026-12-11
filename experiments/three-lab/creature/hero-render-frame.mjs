// G14C9: renderer consumes solved B/D rows, never solves or moves a target.
// Root-local RIGHT/LEFT legs; body-local LEFT/RIGHT arms.
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const validRow=q=>q&&[q.root,q.joint,q.end,q.target].every(vec)&&Number.isFinite(q.stretch)&&q.stretch>=1&&q.stretch<=1.3&&typeof q.clamped==='boolean';
const pair=v=>Array.isArray(v)&&v.length===2&&v.every(validRow);
export function prepareHumanoidRenderFrame(sample,{bodyOffset=[0,0],dominantHandAttached=false}={}){
 const b=sample?.body;
 if(!b||![b.y,b.pitch,b.roll].every(Number.isFinite)||!vec(b.scale)||b.scale.some(v=>v<=0)||!pair(sample.legs)||!pair(sample.arms)||!Array.isArray(bodyOffset)||bodyOffset.length!==2||!bodyOffset.every(Number.isFinite))throw RangeError('Invalid solved humanoid render frame');
 if(dominantHandAttached)return {status:'blocked',reason:'dominant-hand-attachment'};
 const [ox,oz]=bodyOffset,p=Math.cos(b.pitch),q=Math.sin(b.pitch),c=Math.cos(b.roll),s=Math.sin(b.roll);
 const inverse=v=>{const x=v[0]-ox,y=v[1]-b.y,z=v[2]-oz,Y=p*y+q*z;return [(c*x+s*Y)/b.scale[0],(-s*x+c*Y)/b.scale[1],(-q*y+p*z)/b.scale[2]];};
 const arms=[sample.arms[1],sample.arms[0]].map(a=>{
  const start=inverse(a.root),middle=inverse(a.joint),end=inverse(a.end);
  return {start,middle,end,points:[start,middle,middle.map((v,i)=>(v+end[i])*.5),end],stretch:a.stretch,clamped:a.clamped};
 });
 const legs=sample.legs.map(a=>({points:[a.root.slice(),a.joint.slice(),a.end.slice()],bootCenter:[a.end[0],a.end[1],a.end[2]+1.4],stretch:a.stretch,clamped:a.clamped}));
 return {status:'ready',body:{position:[ox,b.y,oz],rotation:[b.pitch,0,b.roll],scale:b.scale.slice()},arms,legs,clamped:sample.legs.filter(x=>x.clamped).length+sample.arms.filter(x=>x.clamped).length,floorBottoms:legs.map(a=>a.bootCenter[1]-2.4)};
}
