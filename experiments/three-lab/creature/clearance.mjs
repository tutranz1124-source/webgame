// Conservative render-space clearance proxies. Not gameplay collisions or mesh intersection.
const vec3=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const radius=a=>Math.max(...a);
const compare=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
function localPoint(frame,p) {
  return frame.position.map((v,i)=>v+frame.x[i]*p[0]+frame.y[i]*p[1]+frame.z[i]*p[2]);
}
const overlap=(a,b,gap)=>a.radius+b.radius+gap-distance(a.center,b.center);
const behind=(o,p,r)=>dot(sub(p,o.frame.surfacePosition),o.frame.y)+r<-.5;

// Input is the controller's body-local pose. Optional face/limb proxies are
// supplied in body coordinates by the renderer. Actual meshes must fit the
// assumed unit-sphere envelopes for these checks to be conservative.
export function resolveCreatureClearance(organs,{protectedBounds=[],gap=.3,minScale=.72}={}) {
  if(!Array.isArray(organs)||!Array.isArray(protectedBounds)||!Number.isFinite(gap)||gap<0||!Number.isFinite(minScale)||minScale<=0||minScale>1)throw new RangeError('Invalid clearance options');
  const reserved=protectedBounds.map(b=>{
    if(!b||typeof b.id!=='string'||!vec3(b.center)||!Number.isFinite(b.radius)||b.radius<0)throw new RangeError('Invalid protected bound');
    return {id:b.id,center:b.center,radius:b.radius};
  }).sort(compare);
  if(new Set(reserved.map(b=>b.id)).size!==reserved.length)throw new RangeError('Duplicate protected ID');
  const ids=new Set(),cores=[],layouts=[],excluded=[];
  for(const o of organs){
    if(!o||typeof o.id!=='string'||ids.has(o.id))throw new RangeError('Invalid or duplicate organ ID');
    ids.add(o.id);
    const layout={id:o.id,factor:1,coreScale:o.scale.slice(),detailFactor:Math.sqrt(o.growth),visibleDetailIds:[],hiddenDetails:[]};
    layouts.push(layout);
    if(!o.visible)continue;
    if(o.anchorMode!=='neck-tip'){
      // IK owns the fist; do not modify the arm or assume its position.
      layout.visibleDetailIds=o.descriptor.details.map(d=>d.id);
      excluded.push(o.id);continue;
    }
    const baseRadius=radius(o.scale);
    cores.push({id:o.id,o,layout,center:localPoint(o.frame,o.neck.tip),baseRadius,radius:baseRadius});
  }
  cores.sort(compare);
  layouts.sort(compare);
  excluded.sort();
  const resize=(c,f)=>{
    c.layout.factor=Math.max(minScale,Math.min(c.layout.factor,f));
    c.radius=c.baseRadius*c.layout.factor;
  };
  // Reductions are monotonic, so later pair processing cannot create a new
  // core overlap. Preserve root, neck length, tip and minimum visible scale.
  const protectedFor=(c,b)=>!c.o.allowProtected?.includes(b.id);
  for(const c of cores)for(const b of reserved){
    if(protectedFor(c,b)&&overlap(c,b,gap)>0)resize(c,(distance(c.center,b.center)-b.radius-gap)/c.baseRadius);
  }
  for(let i=0;i<cores.length;i++)for(let j=i+1;j<cores.length;j++){
    const a=cores[i],b=cores[j];
    if(overlap(a,b,gap)>0){
      const f=Math.max(0,(distance(a.center,b.center)-gap)/(a.radius+b.radius));
      resize(a,a.layout.factor*f);resize(b,b.layout.factor*f);
      // When one organ reaches its floor, use remaining reducible radius
      // from the other before reporting an unavoidable overlap.
      if(overlap(a,b,gap)>1e-7)resize(a,(distance(a.center,b.center)-gap-b.radius)/a.baseRadius);
      if(overlap(a,b,gap)>1e-7)resize(b,(distance(a.center,b.center)-gap-a.radius)/b.baseRadius);
    }
  }
  const unresolved=[];
  const record=(a,b,kind)=>{const penetration=overlap(a,b,gap);if(penetration>1e-7)unresolved.push({a:a.id,b:b.id,kind,penetration});};
  for(let i=0;i<cores.length;i++){
    const c=cores[i],l=c.layout;
    l.coreScale=c.o.scale.map(v=>v*l.factor);
    l.detailFactor=Math.sqrt(c.o.growth)*l.factor;
    for(const b of reserved)if(protectedFor(c,b))record(c,b,'protected');
    for(let j=i+1;j<cores.length;j++)record(c,cores[j],'organ');
    if(behind(c.o,c.center,c.radius))unresolved.push({a:c.id,b:'socket-plane',kind:'behind-socket'});
  }
  const accepted=[];
  for(const c of cores){
    for(const d of c.o.descriptor.details){
      const f=c.layout.detailFactor,point=Array.from(c.o.neck.tip,(v,i)=>v+d.offset[i]*f);
      const bound={id:c.id+'/'+d.id,owner:c.id,center:localPoint(c.o.frame,point),radius:radius(d.scale)*f};
      const conflict=reserved.find(b=>protectedFor(c,b)&&overlap(bound,b,gap)>1e-7)||
        cores.find(b=>b!==c&&overlap(bound,b,gap)>1e-7)||
        accepted.find(b=>b.owner!==c.id&&overlap(bound,b,gap)>1e-7);
      if(conflict||behind(c.o,bound.center,bound.radius))c.layout.hiddenDetails.push({id:d.id,reason:conflict?conflict.id:'socket-plane'});
      else {c.layout.visibleDetailIds.push(d.id);accepted.push(bound);}
    }
  }
  return {layouts,unresolved,excluded};
}

// Only external fused tips may move, and only when minimum visual size cannot
// clear a protected proxy. Keep the original tether root and bound displacement.
export function adjustExternalTip(end,radius,bounds,{ignore=[],maxShift=3,gap=.3,minScale=.72}={}){
 if(!vec3(end)||!Number.isFinite(radius)||radius<0||!Array.isArray(bounds)||!Number.isFinite(maxShift)||maxShift<0)throw new RangeError('Invalid external tip');
 const p=end.slice(),sorted=bounds.filter(b=>!ignore.includes(b.id)).slice().sort(compare);
 for(let pass=0;pass<3;pass++)for(const b of sorted){
  const d=sub(p,b.center),len=Math.hypot(...d),need=radius*minScale+b.radius+gap-len;
  if(need<=1e-7)continue;
  const dir=len>1e-8?d.map(v=>v/len):[0,0,-1];
  for(let i=0;i<3;i++)p[i]+=dir[i]*(need+.001);
  const delta=sub(p,end),shift=Math.hypot(...delta);
  if(shift>maxShift)for(let i=0;i<3;i++)p[i]=end[i]+delta[i]*maxShift/shift;
 }
 return {position:p,shift:distance(p,end)};
}
