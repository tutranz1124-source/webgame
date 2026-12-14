// Exact convex-component SAT for the existing four closed beveled boot blocks.
// Nonindexed geometry is four equal 28-triangle parts. Fail closed on changes
// rather than guessing topology. Local translations only: both boots share
// the root rotation and scale. Positive-volume intersection, touching excluded.
const EPS=1e-7,subtract=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function axisKey(v){const len=Math.hypot(...v);if(len<EPS)return null;let a=v.map(x=>x/len);if(a.find(x=>Math.abs(x)>EPS)<0)a=a.map(x=>-x);return [a.map(x=>Math.round(x*1e8)).join(','),a];}
function unique(vectors){const out=new Map();for(const v of vectors){const a=axisKey(v);if(a&&!out.has(a[0]))out.set(...a);}return [...out.values()];}
function range(points,a){let lo=Infinity,hi=-Infinity;for(const p of points){const x=dot(p,a);lo=Math.min(lo,x);hi=Math.max(hi,x);}return [lo,hi];}
export function createBootOverlapProbe(geometry,scale){
 const p=geometry?.attributes?.position;
 if(geometry?.index||p?.count!==336||scale?.length!==3||scale.some(x=>!Number.isFinite(x)||x<=0))throw new RangeError('Expected four C convex boot panels');
 const parts=[];
 for(let offset=0;offset<p.count;offset+=84){
  const points=[],faces=[],edges=[];
  for(let i=offset;i<offset+84;i++)points.push([p.getX(i)*scale[0],p.getY(i)*scale[1],p.getZ(i)*scale[2]]);
  for(let i=0;i<points.length;i+=3){
   const a=points[i],b=points[i+1],c=points[i+2],ab=subtract(b,a),ac=subtract(c,a),n=cross(ab,ac),len=Math.hypot(...n);
   if(len<EPS)continue;
   const normal=n.map(x=>x/len),side=points.map(x=>dot(subtract(x,a),normal));
   if(Math.min(...side)<-EPS&&Math.max(...side)>EPS)throw Error('Nonconvex boot panel');
   faces.push(normal);edges.push(ab,ac,subtract(c,b));
  }
  if(!faces.length)throw Error('Empty convex boot panel');
  parts.push({points,faces:unique(faces),edges:unique(edges)});
 }
 const pairs=[];
 for(const a of parts)for(const b of parts){
  const axes=unique([...a.faces,...b.faces,...a.edges.flatMap(x=>b.edges.map(y=>cross(x,y)))]);
  pairs.push(axes.map(axis=>({axis,a:range(a.points,axis),b:range(b.points,axis)})));
 }
 return (delta)=>{
  if(delta?.length!==3||!delta.every(Number.isFinite))throw RangeError('Invalid boot translation');
  let hits=0,minDepth=Infinity;
  for(const pair of pairs){
   let depth=Infinity;
   for(const {axis,a,b} of pair){
    const d=dot(delta,axis),lo=b[0]+d,hi=b[1]+d;
    // Minimum separating translation on this axis (also handles containment).
    const overlap=Math.min(a[1]-lo,hi-a[0]);
    if(overlap<=EPS){depth=0;break;}
    depth=Math.min(depth,overlap);
   }
   if(depth>EPS){hits++;minDepth=Math.min(minDepth,depth);}
  }
  return {overlap:hits>0,panelPairs:hits,minDepth:hits?minDepth:0};
 };
}
