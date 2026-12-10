// Render-only attachment frames on the same sculpted torso used by the 3D rig.
import { anatomyProfile, sculptPoint } from '../anatomy.mjs';

const SOCKETS = Object.freeze({
  armLeft: [-1,.1,.1], armRight: [1,.1,.1],
  hipFrontLeft: [-1,-.65,.65], hipFrontRight: [1,-.65,.65],
  hipMidLeft: [-1,-.8,0], hipMidRight: [1,-.8,0],
  hipRearLeft: [-1,-.65,-.65], hipRearRight: [1,-.65,-.65],
  jaw: [0,-.3,1], eyeLeft: [-.5,.65,1], eyeRight: [.5,.35,1],
  eyeCenter: [0,.5,1], eyeExtra: [.8,.1,1],
  gland: [1,.45,.1], gut: [-1,.15,-.65], secretionRear: [.72,-.12,-1], seedShoulder: [-.85,.70,-.25], toxicDorsal: [0,.65,-1], hornShoulder: [.85,.70,-.25],
  antennaLeft: [-.35,1,0], antennaRight: [.35,1,0]
});
for (const direction of Object.values(SOCKETS)) Object.freeze(direction);
export const SOCKET_NAMES = Object.freeze(Object.keys(SOCKETS));

const dot = (a,b) => a.reduce((sum,x,i) => sum+x*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add = (a,b) => a.map((x,i)=>x+b[i]);
const mul = (a,k) => a.map(x=>x*k);
const sub = (a,b) => add(a,mul(b,-1));
const unit = a => { const length=Math.hypot(...a); if (!(length>1e-12)) throw new RangeError('Degenerate socket frame'); return mul(a,1/length); };
const vec3 = a => Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);

// Cache five unscaled surface samples for a fixed kind, socket and sculpt.
// Apply actual posed scale each frame before calculating the normal.
export function createSocketSampler(kind,name,sculpt=sculptPoint) {
  if (!Object.hasOwn(SOCKETS,name)) throw new RangeError('Unknown creature socket: '+name);
  if (typeof sculpt !== 'function') throw new TypeError('Invalid surface sampler');
  const radial=unit(SOCKETS[name]);
  const reference=Math.abs(radial[1])>.9?[1,0,0]:[0,1,0];
  const u=unit(cross(reference,radial)),v=cross(radial,u),h=.0001;
  const sample=d=>{
    const p=sculpt(...unit(d),kind);
    if(!vec3(p))throw new RangeError('Invalid sculpt sample');
    return p.slice();
  };
  const points=[sample(radial),sample(add(radial,mul(u,h))),sample(add(radial,mul(u,-h))),sample(add(radial,mul(v,h))),sample(add(radial,mul(v,-h)))];
  return function frame(coreScale=anatomyProfile(kind).core,{center=[0,24,0],inset=.75}={}){
    if (!vec3(coreScale)||coreScale.some(s=>s<=0)||!vec3(center)||!Number.isFinite(inset)||inset<0) throw new RangeError('Invalid socket transform');
    const [surface,pu,mu,pv,mv]=points.map(p=>p.map((x,i)=>x*coreScale[i]));
    const du=sub(pu,mu),dv=sub(pv,mv);
    let y=unit(cross(du,dv));
    if (dot(y,radial)<0) y=mul(y,-1);
    const x=unit(sub(du,mul(y,dot(du,y)))),z=unit(cross(x,y));
    const surfacePosition=add(center,surface);
    return {position:sub(surfacePosition,mul(y,inset)),surfacePosition,x,y,z};
  };
}

// Body-local frame, not world position. +Y points outward.
// Existing callers retain the same interface and numerical operations.
export function socketFrame(kind,name,coreScale=anatomyProfile(kind).core,{center=[0,24,0],inset=.75,sculpt=sculptPoint}={}) {
  return createSocketSampler(kind,name,sculpt)(coreScale,{center,inset});
}
