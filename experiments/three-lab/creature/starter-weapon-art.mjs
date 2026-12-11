// G14C6 art-only starter weapon forms. No combat, timing or damage authority.
import {HUMANOID_PALETTE} from './hero-humanoid-study.mjs';
import {humanoidExtremitiesEnabled as enabledExtremities} from './hero-extremity-study.mjs';
const rankOK=r=>Number.isInteger(r)&&r>=1&&r<=5;
export function starterArtDescriptor(options={}){
 const row=options.starterWeaponArt;
 return enabledExtremities(options)&&row&&['pistonFist','returningSpine'].includes(row.weapon)&&rankOK(row.rank)?Object.freeze({weapon:row.weapon,rank:row.rank}):null;
}
// Gauntlet +Y wrist, -Y striking knuckles, +Z front. The actual hand transform
// and animation remain B/D-owned. These bounded shapes are not hit volumes.
export function pistonArtPoint(x,y,z,rank){
 if(!rankOK(rank))throw RangeError('Invalid Piston art rank');
 const t=(rank-1)/4,lower=(1-y)/2,belt=Math.max(0,1-y*y),front=Math.max(0,z);
 const width=.86+.36*lower+.24*t*lower,depth=.82+.26*lower+.16*t*lower;
 const ribs=.07*t*belt*(.5+.5*Math.cos(12*y+3*x));
 return [x*(width+ribs),y*(1.22+.30*t),z*(depth+ribs)*(1-.14*front*belt)];
}
// +X forward. The crescent is bounded within the A4 radius16 envelope when
// scaled by 16; visual height/phase accent are separate from planar collision.
export function spineArtPoint(x,y,z,rank){
 if(!rankOK(rank))throw RangeError('Invalid Spine art rank');
 const t=(rank-1)/4,belt=Math.max(0,1-x*x);
 return [x*(.86+.10*t),y*(.24+.06*t),z*(.30+.04*t)+(.37+.06*t)*belt-.18*x];
}
export function starterArtTint(THREE,weapon,x,y,z,rank){
 const t=(rank-1)/4;
 const base=new THREE.Color(weapon==='pistonFist'?HUMANOID_PALETTE.shadow:0x344657);
 const armor=new THREE.Color(weapon==='pistonFist'?0xb7c7d5:HUMANOID_PALETTE.claw);
 const accent=new THREE.Color(weapon==='pistonFist'?0xf59a43:HUMANOID_PALETTE.armor);
 const w=weapon==='pistonFist'?Math.max(0,Math.min(1,(-y+.18)*1.7)):.58+.32*Math.abs(x);
 base.lerp(armor,w);
 const band=weapon==='pistonFist'?Math.pow(.5+.5*Math.cos(15*y),8)*Math.max(0,z):Math.pow(.5+.5*Math.cos(12*x),6)*Math.max(0,z);
 return base.lerp(accent,band*(.35+.55*t));
}
export function createStarterArtGeometry(THREE,weapon,rank){
 if(!rankOK(rank)||!['pistonFist','returningSpine'].includes(weapon))throw RangeError('Invalid starter art');
 const g=new THREE.SphereGeometry(1,24,16);
 try{
  const p=g.attributes.position,colors=new Float32Array(p.count*3),sculpt=weapon==='pistonFist'?pistonArtPoint:spineArtPoint;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=sculpt(x,y,z,rank),c=starterArtTint(THREE,weapon,x,y,z,rank);p.setXYZ(i,...q);colors.set([c.r,c.g,c.b],i*3);}
  p.needsUpdate=true;g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
 }catch(e){g.dispose();throw e;}
}
// Exact A4 returningSpineSnapshot field contract. This maps a received
// snapshot, never extrapolates, launches, integrates or invents a catch.
export function returningSpineArtTransform(snapshot,{height=12}={}){
 if(!snapshot||!Number.isSafeInteger(snapshot.id)||snapshot.id<1||!Number.isSafeInteger(snapshot.attackId)||snapshot.attackId<1||
  !rankOK(snapshot.rank)||![snapshot.x,snapshot.y,snapshot.angle,snapshot.born,height].every(Number.isFinite)||snapshot.born<0||height<0||
  !['outbound','returning'].includes(snapshot.phase)||!Number.isInteger(snapshot.hitCount)||snapshot.hitCount<0||snapshot.hitCount>3)return null;
 return {id:snapshot.id,attackId:snapshot.attackId,rank:snapshot.rank,position:[snapshot.x,height,snapshot.y],yaw:-snapshot.angle,scale:16,returning:snapshot.phase==='returning'};
}
