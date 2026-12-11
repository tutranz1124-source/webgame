// G14C12: Spore Mortar visual-only contract, pinned to A8 accepted snapshot.
import {humanoidExtremitiesEnabled} from './hero-extremity-study.mjs';
const rankOK=r=>Number.isInteger(r)&&r>=1&&r<=5;
const idOK=v=>Number.isSafeInteger(v)&&v>0;
export function mortarArtDescriptor(options={}){
 const a=options.starterWeaponArt;
 return humanoidExtremitiesEnabled(options)&&a?.weapon==='sporeMortar'&&rankOK(a.rank)?Object.freeze({weapon:a.weapon,rank:a.rank}):null;
}
// Fixed ground target and authoritative normalized progress. No clock,
// independent flight integration, contact/damage, or detonation inference.
export function mortarArtFrame(snapshot,{launchHeight=24,arcHeight=34}={}){
 const s=snapshot;
 if(!s||!idOK(s.id)||!idOK(s.attackId)||!rankOK(s.rank)||!s.origin||
 ![s.origin.x,s.origin.y,s.x,s.y,s.angle,s.born,s.impactAt,s.progress,s.radius,s.damage,launchHeight,arcHeight].every(Number.isFinite)||
 s.born<0||s.impactAt<=s.born||s.progress<0||s.progress>1||s.radius<=0||s.damage<=0||launchHeight<0||arcHeight<0)return null;
 const t=s.progress,u=1-t;
 return {id:s.id,attackId:s.attackId,rank:s.rank,position:[u*s.origin.x+t*s.x,u*launchHeight+4*arcHeight*t*u,u*s.origin.y+t*s.y],
  yaw:-s.angle,scale:5+.6*s.rank,warning:{center:[s.x,.12,s.y],radius:s.radius},progress:t};
}
// Bounded five-lobed spore sac, thicker with rank. Vertex pigment provides
// distinct dark seams and pale spore pores; no texture or gameplay collider.
export function mortarArtPoint(x,y,z,rank){
 if(!rankOK(rank))throw RangeError('Invalid Mortar art rank');
 const a=Math.atan2(z,x),belt=Math.max(0,1-y*y),t=(rank-1)/4;
 const lobes=1+(.11+.06*t)*belt*Math.cos(5*a),cap=1+.10*t*Math.max(0,y);
 return [x*lobes,y*cap*(.96+.08*t),z*lobes];
}
export function createMortarArtGeometry(THREE,rank){
 if(!rankOK(rank))throw RangeError('Invalid Mortar art rank');
 const g=new THREE.SphereGeometry(1,24,16);
 try{
  const p=g.attributes.position,colors=new Float32Array(p.count*3),dark=new THREE.Color(0x303b38),green=new THREE.Color(0x9bc849),cream=new THREE.Color(0xf1d996),c=new THREE.Color();
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),ridge=.5+.5*Math.cos(5*a),q=mortarArtPoint(x,y,z,rank);
   p.setXYZ(i,...q);c.copy(dark).lerp(green,.25+.75*ridge).lerp(cream,Math.pow(.5+.5*Math.sin(18*y+3*a),12)*.64);
   colors.set([c.r,c.g,c.b],i*3);
  }
  p.needsUpdate=true;g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
 }catch(e){g.dispose();throw e;}
}
