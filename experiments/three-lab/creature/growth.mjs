// Socket-local organic neck geometry. +Y points out of the torso.
// The renderer owns the mesh, material, normals and simulation time.
const PROFILES = Object.freeze({
  gland: Object.freeze({length:5, radius:3.2, tip:.66, bendX:1.2, bendZ:.5}),
  gut: Object.freeze({length:4, radius:5, tip:.85, bendX:.6, bendZ:0}),
  antenna: Object.freeze({length:8, radius:1.7, tip:.5, bendX:2, bendZ:.8}),
  arm: Object.freeze({length:6, radius:3, tip:.75, bendX:1, bendZ:.5})
});
export const GROWTH_TYPES = Object.freeze(Object.keys(PROFILES));
const clamp = n => Math.max(0, Math.min(1, n));
const finite = (n, name) => { if (!Number.isFinite(n)) throw new RangeError('Invalid '+name); return n; };

export function growthProgress(elapsed, start, duration, reduced=false) {
  finite(elapsed,'elapsed'); finite(start,'start'); finite(duration,'duration');
  if (duration < 0) throw new RangeError('Negative duration');
  if (elapsed < start) return 0;
  if (reduced || duration === 0) return 1;
  const t=clamp((elapsed-start)/duration);
  return t*t*(3-2*t);
}

// Allocate once per neck. Cap both ends; wrap ring indices without UV seams.
export function createNeck(rings=7, sides=10) {
  if (!Number.isInteger(rings)||rings<2||rings>32||!Number.isInteger(sides)||sides<3||sides>32) throw new RangeError('Invalid neck topology');
  const count=rings*sides, indices=new Uint16Array((rings-1)*sides*6+sides*6);
  let i=0;
  for(let r=0;r<rings-1;r++) for(let s=0;s<sides;s++) {
    const a=r*sides+s,b=r*sides+(s+1)%sides,c=a+sides,d=b+sides;
    indices.set([a,c,b,b,c,d],i); i+=6;
  }
  for(let s=0;s<sides;s++) {
    const next=(s+1)%sides, last=(rings-1)*sides;
    indices.set([count,s,next,count+1,last+next,last+s],i); i+=6;
  }
  const circle=new Float32Array(sides*2);
  for(let s=0;s<sides;s++) { circle[s*2]=Math.cos(s*2*Math.PI/sides); circle[s*2+1]=Math.sin(s*2*Math.PI/sides); }
  return {rings,sides,indices,circle,positions:new Float32Array((count+2)*3),tip:new Float32Array(3),visible:false};
}

// Exact local endpoint without building vertex buffers; used for morph targets.
export function neckEndpoint(type,{growth=1,flex=0,size=1,straightLength}={}){
  if(!Object.hasOwn(PROFILES,type))throw new RangeError('Unknown neck type');
  finite(growth,'growth');finite(flex,'flex');finite(size,'size');
  if(size<.25||size>3)throw new RangeError('Size outside supported range');
  if(straightLength!==undefined&&(!Number.isFinite(straightLength)||straightLength<0))throw new RangeError('Invalid external neck length');
  const p=PROFILES[type],g=clamp(growth),f=Math.max(-1,Math.min(1,flex));
  return straightLength!==undefined?[0,g>0?straightLength:0,0]:
    [(p.bendX+f*p.length*.18)*size*g,p.length*size*g,p.bendZ*size*g];
}
// Shallow longitudinal connective-tissue valleys, tapered away at both ends.
// Keep all rings within the previous circular radius envelope; external
// B-owned straight tethers retain the legacy cross-section exactly.
export function neckTissueFactor(type,t,cosine,sine){
 const u=clamp(t),w=Math.sin(Math.PI*u)**2;
 const depth=type==='gland'?.12:type==='gut'?.10:type==='antenna'?.07:0;
 const groove=type==='antenna'?(.5+.5*(4*cosine**3-3*cosine)):(.5+.5*(cosine*cosine-sine*sine));
 return 1-depth*w*clamp(groove);
}
// Update the existing buffer in place. Growth is already eased by growthProgress.
// The base stays at the inset socket origin, independent of motion and growth.
export function poseNeck(neck,type,{growth=1, flex=0, size=1, straightLength}={}) {
  if (!Object.hasOwn(PROFILES,type)) throw new RangeError('Unknown neck type');
  finite(growth,'growth'); finite(flex,'flex'); finite(size,'size');
  if(size<.25||size>3) throw new RangeError('Size outside supported range');
  if(straightLength!==undefined&&(!Number.isFinite(straightLength)||straightLength<0))throw new RangeError('Invalid external neck length');
  const p=PROFILES[type],g=clamp(growth),f=Math.max(-1,Math.min(1,flex)),straight=straightLength!==undefined;
  const [bx,length,bz]=neckEndpoint(type,{growth:g,flex:f,size,straightLength});
  const {rings,sides,positions,circle,tip}=neck;
  neck.visible=g>0&&(!straight||length>1e-6);
  // Bounded volume-inspired strain on the middle rings of an external tether.
  // Endpoint rings stay exact so the socket and organ intersections do not open.
  const strain=straight&&g>0&&length>1e-6?Math.max(.84,Math.min(1.10,Math.sqrt(p.length*size*g/length))):1;
  for(let r=0;r<rings;r++) {
    const t=r/(rings-1), cx=bx*t*t, cy=length*t, cz=bz*t*t;
    // Equivalent unscaled tangent avoids singularities at growth=0.
    const dx=straight?0:2*(p.bendX+f*p.length*.18)*t,dy=p.length,dz=straight?0:2*p.bendZ*t;
    const inv=1/Math.hypot(dx,dy,dz), tx=dx*inv,ty=dy*inv,tz=dz*inv;
    const h=1/Math.hypot(ty,tz), xx=Math.hypot(ty,tz),xy=-tx*ty*h,xz=-tx*tz*h;
    const zx=0,zy=-tz*h,zz=ty*h;
    const middle=r===0||r===rings-1?0:Math.sin(Math.PI*t)**2;
    const radius=p.radius*size*Math.sqrt(g)*(1+(p.tip-1)*t+.32*(1-t)**3+.13*Math.sin(Math.PI*t))*(1+(strain-1)*middle);
    for(let s=0;s<sides;s++) {
      const c=circle[s*2],d=circle[s*2+1];
      const tissue=straight?1:neckTissueFactor(type,t,c,d);
      const a=radius*c*tissue,b=radius*d*tissue,i=(r*sides+s)*3;
      positions[i]=cx+a*xx+b*zx; positions[i+1]=cy+a*xy+b*zy; positions[i+2]=cz+a*xz+b*zz;
    }
  }
  const cap=rings*sides*3;
  positions[cap]=positions[cap+1]=positions[cap+2]=0;
  tip[0]=bx; tip[1]=length; tip[2]=bz;
  positions.set(tip,cap+3);
  return neck;
}
