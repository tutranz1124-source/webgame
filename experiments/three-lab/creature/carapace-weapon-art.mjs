// G14C13: supplementary dorsal shell; visual only, never a collider.
import {carapaceStudyDirection} from './carapace-layout-study.mjs';
import {humanoidExtremitiesEnabled} from './hero-extremity-study.mjs';
const rankOK=r=>Number.isInteger(r)&&r>=1&&r<=5;
export function carapaceArtDescriptor(options={}){
 const a=options.starterWeaponArt;
 return humanoidExtremitiesEnabled(options)&&a?.weapon==='reactiveCarapace'&&rankOK(a.rank)?Object.freeze({weapon:a.weapon,rank:a.rank}):null;
}
export function carapacePlateCount(rank){if(!rankOK(rank))throw RangeError('Invalid Carapace rank');return 2+Math.floor((rank-1)/2);}
// Body-local posterior directions, +Z forward. No head or shoulder socket coverage.
export function carapaceArtSample(rank,plate,u,v,layout='baseline'){
 const count=carapacePlateCount(rank);
 if(!Number.isInteger(plate)||plate<0||plate>=count||![u,v].every(x=>Number.isFinite(x)&&x>=0&&x<=1))throw RangeError('Invalid Carapace sample');
 const t=(rank-1)/4,span=1.03+.09*t,lat=-.53+(plate+.07+.86*v)*span/count;
 const a=(2*u-1)*(.49+.15*t)*(.82+.18*Math.sin(Math.PI*v)),c=Math.cos(lat);
 const direction=carapaceStudyDirection(rank,plate,count,u,v,[Math.sin(a)*c,Math.sin(lat),-Math.cos(a)*c],layout);
 const dome=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
 const ridge=Math.pow(Math.sin(Math.PI*u),8)*Math.sin(Math.PI*v);
 return {direction,lift:.18+(.65+.55*t)*dome+(.35+.35*t)*ridge,ridge,edge:Math.min(u,1-u,v,1-v)};
}
// Presentation input must be the already receipt-validated B starter motion clip.
// This is NOT receipt validation or a new attack/timer. Reduced motion suppresses flash.
export function carapaceArtResponse(clip,reduced=false){
 if(reduced||!clip||!Number.isSafeInteger(clip.id)||clip.id<=0||![clip.weight,clip.dx,clip.dz].every(Number.isFinite)||clip.weight<=0||clip.weight>1||Math.abs(Math.hypot(clip.dx,clip.dz)-1)>1e-6)return null;
 return {weight:clip.weight,dx:clip.dx,dz:clip.dz};
}
const U=12,V=6;
export function createCarapaceArtGeometry(THREE,rank){
 const count=carapacePlateCount(rank),n=count*(U+1)*(V+1),g=new THREE.BufferGeometry();
 const index=[];
 for(let p=0;p<count;p++)for(let j=0;j<V;j++)for(let i=0;i<U;i++){
  const a=p*(U+1)*(V+1)+j*(U+1)+i,b=a+1,c=a+U+1,d=c+1;index.push(a,c,b,b,c,d);
 }
 g.setIndex(index);g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3),3));return g;
}
// Samples the current authoritative sculpted torso each update; no cumulative deformation.
// Surface callback returns a body-local point, not a normal or gameplay hitbox.
export function updateCarapaceArtGeometry(THREE,g,rank,surfacePoint,{clip=null,reduced=false,layout='baseline'}={}){
 const count=carapacePlateCount(rank),p=g.attributes.position,colors=g.attributes.color;
 if(typeof surfacePoint!=='function'||p.count!==count*(U+1)*(V+1)||colors.count!==p.count)throw RangeError('Carapace topology mismatch');
 const response=carapaceArtResponse(clip,reduced),dark=new THREE.Color(0x242c38),bronze=new THREE.Color(0x8d7150),amber=new THREE.Color(0xf2b24b),flash=new THREE.Color(0xffe6a3),c=new THREE.Color();
 let k=0;
 for(let plate=0;plate<count;plate++)for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
  const q=carapaceArtSample(rank,plate,i/U,j/V,layout),s=surfacePoint(q.direction);
  if(!Array.isArray(s)||s.length!==3||!s.every(Number.isFinite))throw RangeError('Invalid torso sample');
  p.setXYZ(k,...s.map((v,h)=>v+q.direction[h]*q.lift));
  c.copy(dark).lerp(bronze,.22+.55*q.ridge).lerp(amber,.55*Math.max(0,1-q.edge*12));
  if(response){const facing=Math.max(0,q.direction[0]*response.dx+q.direction[2]*response.dz);c.lerp(flash,response.weight*(.15+.65*facing));}
  colors.setXYZ(k++,c.r,c.g,c.b);
 }
 p.needsUpdate=colors.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();return g;
}
