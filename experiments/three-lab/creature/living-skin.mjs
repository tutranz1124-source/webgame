import {creatureSurfaceTint} from './creature-presentation.mjs';
import {creatureVariation} from './creature-details.mjs';
import {facialPigment} from './species-face.mjs';
import {enemyDorsalRelief} from '../anatomy.mjs';
// Linear vertex color multiplier on original unit directions; no UV seams,
// texture allocation, clock, shader patch or per-actor geometry.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// Layered dorsal pigment, pale underside, and subtle muscle contours in linear color.
// B's existing surface tint remains the base; this is material-only.
export function dermalLayers(x,y,z,kind='enemy'){
 if(![x,y,z].every(Number.isFinite))return {dorsal:0,belly:0,ridge:0};
 const dorsal=Math.max(0,-z)*Math.max(0,.5+.5*y);
 const belly=Math.max(0,z)*Math.max(0,-y);
 const seed=String(kind).split('').reduce((a,c)=>a+c.charCodeAt(0),0)*.13;
 const ridge=(.5+.5*Math.cos(11*y+4*x+seed+1.5*Math.sin(z*5)))*Math.max(0,-z);
 return {dorsal,belly,ridge};
}
export function livingSkinTint(x,y,z,kind='enemy',rank=0,pattern=null){
 const base=creatureSurfaceTint(x,y,z,kind);
 if(![x,y,z].every(Number.isFinite))return base;
 const r=clamp(Number.isFinite(rank)?rank:0,0,5)/5;
 const vein=Math.pow(.5+.5*Math.cos(9*x+5*y+2*Math.sin(6*z-3*y)),12);
 const pores=Math.sin(23*x+17*z)*Math.sin(19*y-11*z);
 const weight=vein*(.025+.06*r)*(.5+.5*Math.max(0,-z));
 const {dorsal,belly,ridge}=dermalLayers(x,y,z,kind);
 const face=facialPigment(x,y,z,kind),seam=enemyDorsalRelief(x,y,z,kind);
 const tint=base.map((v,i)=>clamp(v+pores*.018-weight*[1,.55,.24][i]-dorsal*[.10,.07,.045][i]+belly*[.07,.055,.035][i]-ridge*.025-seam*.8-face.socket*[.075,.095,.065][i]+face.cheek*[.055,.04,.025][i]-face.mouth*[.045,.055,.04][i],.70,1));
 // Only the explicitly supplied, player-local art sampler can affect pigment.
 if(kind!=='player'||!pattern)return tint;
 const factor=clamp(pattern(x,y,z),.8,1);return tint.map(v=>v*factor);
}
export function applyLivingSkin(THREE,target,unit,kind,rank=0,pattern=null){
 const p=unit.attributes.position,q=target.attributes.position;
 if(p.count!==q.count)throw new RangeError('Skin topology mismatch');
 const existing=target.attributes.color;
 const colors=existing?.count===p.count?existing.array:new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++)colors.set(livingSkinTint(p.getX(i),p.getY(i),p.getZ(i),kind,rank,pattern),i*3);
 if(existing?.array===colors)existing.needsUpdate=true;else target.setAttribute('color',new THREE.BufferAttribute(colors,3));
 return target;
}
export function skinTone(kind,id){
 if(kind==='player'||kind==='professor')return 1;
 const t=creatureVariation(kind,id).tint[0];
 return t<.98?.94:t>1.02?1.06:1;
}
// Cache by actual base material identity and three quantized tones. Caller
// supplies a fixed bank of base materials, never per-actor materials.
export function createTorsoMaterialBank(){
 const cache=new Map();let disposed=false;
 return {get(base,kind,id){
  if(disposed)throw new Error('Torso material bank disposed');
  const tone=skinTone(kind,id);
  let variants=cache.get(base);if(!variants){variants=new Map();cache.set(base,variants);}
  if(!variants.has(tone)){const m=base.clone();m.vertexColors=true;m.color.multiplyScalar(tone);variants.set(tone,m);}
  return variants.get(tone);
 },owns(material){for(const v of cache.values())for(const m of v.values())if(m===material)return true;return false;},get size(){return [...cache.values()].reduce((s,v)=>s+v.size,0);},
 dispose(){if(disposed)return;disposed=true;for(const v of cache.values())for(const m of v.values())m.dispose();cache.clear();}};
}
