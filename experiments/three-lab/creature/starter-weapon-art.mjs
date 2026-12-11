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
// Optional G14C23 forged gauntlet. Preserve the C6 wrist region, Y extent,
// 720-triangle topology and host's conservative radius 1.6 envelope.
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function forgedPistonArtPoint(x,y,z,rank){
 const p=pistonArtPoint(x,y,z,rank),blend=smooth((.55-y)/.65),r=Math.hypot(x,z);
 if(blend===0||r<1e-9)return p;
 const t=(rank-1)/4,c=x/r,s=z/r,square=v=>Math.sign(v)*Math.abs(v)**(.72-.12*t);
 const qx=p[0]+blend*(square(c)*r*(1.16+.16*t)-p[0]);
 const qz=p[2]+blend*(square(s)*r*(1.08+.13*t)-p[2]);
 const cap=Math.sqrt(Math.max(0,1.58**2-p[1]**2)),h=Math.hypot(qx,qz),scale=h>cap?cap/h:1;
 return [qx*scale,p[1],qz*scale];
}
export function forgedPistonTint(THREE,x,y,z,rank){
 const blend=smooth((.55-y)/.55),t=(rank-1)/4,base=starterArtTint(THREE,'pistonFist',x,y,z,rank);
 const steel=new THREE.Color(0xd5e4ee),gunmetal=new THREE.Color(0x334858),copper=new THREE.Color(0xffb454);
 const plate=smooth((Math.abs(x)-.30)/.45),cuff=smooth(1-Math.abs(y-.18)/.17);
 const stripe=smooth(1-Math.abs(y+.29)/(.16+.07*t))*smooth((Math.abs(x)-.22)/.35);
 const panel=gunmetal.lerp(steel,.55+.40*plate).lerp(copper,Math.max(.82*stripe,.58*cuff));
 return base.lerp(panel,blend);
}
// G14C28 opt-in siege silhouette: wider distal striking plates and raised
// rank-dependent rails, with the original wrist, axial extent and radius cap.
// Geometry remains cosmetic; no new hit volume, transform or timing.
export function siegePistonArtPoint(x,y,z,rank){
 const p=forgedPistonArtPoint(x,y,z,rank),r=Math.hypot(x,z);
 if(y>=.55||r<1e-9)return p;
 const t=(rank-1)/4,blend=smooth((.55-y)/.62),c=x/r,s=z/r;
 const rail=Math.pow(Math.abs(c),8)*smooth(1-Math.abs(y+.30)/.58);
 const flare=blend*(.10+.20*t),rib=blend*rail*(.045+.095*t);
 const qx=p[0]*(1+flare+rib),qz=p[2]*(1+flare*.50);
 const cap=Math.sqrt(Math.max(0,1.58**2-p[1]**2)),h=Math.hypot(qx,qz),scale=h>cap?cap/h:1;
 return [qx*scale,p[1],qz*scale];
}
export function siegePistonTint(THREE,x,y,z,rank){
 const base=forgedPistonTint(THREE,x,y,z,rank),t=(rank-1)/4;
 const r=Math.hypot(x,z);
 if(y>=.55||r<1e-9)return base;
 const blend=smooth((.55-y)/.55),side=Math.abs(x)/r;
 const rail=smooth((side-.68)/.27)*smooth(1-Math.abs(y+.25)/.60);
 const strike=smooth((-y-.15)/.60);
 const dark=new THREE.Color(0x23303d),gold=new THREE.Color(0xffb854),steel=new THREE.Color(0xe0efff);
 const panel=dark.lerp(steel,.48+.40*strike).lerp(gold,rail*(.40+.55*t));
 return base.lerp(panel,blend*(.65+.25*t));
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
export function createStarterArtGeometry(THREE,weapon,rank,{pistonStyle='baseline'}={}){
 if(!rankOK(rank)||!['pistonFist','returningSpine'].includes(weapon))throw RangeError('Invalid starter art');
 if(!['baseline','forged','siege'].includes(pistonStyle))throw RangeError('Invalid Piston art style');
 const forged=weapon==='pistonFist'&&pistonStyle==='forged',siege=weapon==='pistonFist'&&pistonStyle==='siege';
 const g=new THREE.SphereGeometry(1,24,16);
 try{
  const p=g.attributes.position,colors=new Float32Array(p.count*3),sculpt=weapon==='pistonFist'?(siege?siegePistonArtPoint:forged?forgedPistonArtPoint:pistonArtPoint):spineArtPoint;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=sculpt(x,y,z,rank),c=siege?siegePistonTint(THREE,x,y,z,rank):forged?forgedPistonTint(THREE,x,y,z,rank):starterArtTint(THREE,weapon,x,y,z,rank);p.setXYZ(i,...q);colors.set([c.r,c.g,c.b],i*3);}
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
