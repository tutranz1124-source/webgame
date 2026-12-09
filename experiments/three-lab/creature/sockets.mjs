// Render-only attachment frames on the same sculpted torso used by the 3D rig.
import { anatomyProfile, sculptPoint } from '../anatomy.mjs';

const SOCKETS = Object.freeze({
  armLeft: [-1,.1,.1], armRight: [1,.1,.1],
  hipFrontLeft: [-1,-.65,.65], hipFrontRight: [1,-.65,.65],
  hipMidLeft: [-1,-.8,0], hipMidRight: [1,-.8,0],
  hipRearLeft: [-1,-.65,-.65], hipRearRight: [1,-.65,-.65],
  jaw: [0,-.3,1], eyeLeft: [-.5,.65,1], eyeRight: [.5,.35,1],
  eyeCenter: [0,.5,1], eyeExtra: [.8,.1,1],
  gland: [1,-.25,.5], gut: [-1,-.4,-.1],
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

// Body-local frame, NOT a world position. The core scale already includes pose
// deformation. Parent the attachment to body (not the scaled torso mesh).
// +Y points outward; x,y,z are a right-handed orientation basis.
export function socketFrame(kind,name,coreScale=anatomyProfile(kind).core,{center=[0,24,0],inset=.75,sculpt=sculptPoint}={}) {
  if (!Object.hasOwn(SOCKETS,name)) throw new RangeError('Unknown creature socket: '+name);
  if (!vec3(coreScale)||coreScale.some(s=>s<=0)||!vec3(center)||!Number.isFinite(inset)||inset<0) throw new RangeError('Invalid socket transform');
  if (typeof sculpt !== 'function') throw new TypeError('Invalid surface sampler');
  const radial=unit(SOCKETS[name]);
  const reference=Math.abs(radial[1])>.9?[1,0,0]:[0,1,0];
  const u=unit(cross(reference,radial));
  const v=cross(radial,u);
  const sample=d=>sculpt(...unit(d),kind).map((x,i)=>x*coreScale[i]);
  const surface=sample(radial);
  const h=.0001;
  const du=sub(sample(add(radial,mul(u,h))),sample(add(radial,mul(u,-h))));
  const dv=sub(sample(add(radial,mul(v,h))),sample(add(radial,mul(v,-h))));
  let y=unit(cross(du,dv));
  if (dot(y,radial)<0) y=mul(y,-1);
  const x=unit(sub(du,mul(y,dot(du,y))));
  const z=unit(cross(x,y));
  const surfacePosition=add(center,surface);
  return {position:sub(surfacePosition,mul(y,inset)),surfacePosition,x,y,z};
}
