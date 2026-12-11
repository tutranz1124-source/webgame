// Unit-sphere-contained organic shapes. A posed ellipsoid remains inside its
// max-axis clearance sphere. Geometry is static and shared across player organs.
const PROFILES=Object.freeze({
 gland:[.12,3,.11], 'lobed-gland':[.22,3,.15], fist:[.10,4,.08],
 club:[.18,4,.16], sac:[.08,2,.08], 'lobed-sac':[.19,3,.10],
 'acid-sac':[.21,4,.09], resonator:[.23,5,.12], tip:[.12,3,.10], 'branched-tip':[.20,3,.12],
 ridge:[.20,4,.18], lobe:[.09,2,.10], plate:[.20,5,.12],
 node:[.08,3,.06], spur:[.20,3,.16], band:[.07,6,.04],
 'crowned-gland':[.28,5,.17],'hammer-fist':[.15,4,.23],'mantled-sac':[.26,4,.16],
 'crowned-resonator':[.29,6,.19],'crowned-tip':[.28,5,.18],
 'neural-pod':[.15,2,.20],'neural-lobed':[.24,4,.18],'neural-crown':[.31,6,.22],
 'secretion-pod':[.18,3,.12], 'secretion-lobed':[.27,5,.14], 'secretion-crown':[.32,7,.18],
 'seed-husk':[.19,3,.25], 'seed-cluster':[.29,4,.27], 'seed-crown':[.34,6,.30],
 'toxic-vent':[.22,4,.10], 'toxic-cluster':[.32,6,.12], 'toxic-crown':[.38,8,.16],
 'horn-tapered':[.12,3,.06], 'horn-ribbed':[.24,5,.08], 'horn-crowned':[.32,7,.10],
 'fortress-pod':[.12,5,.07],'fortress-lobed':[.21,6,.09],'fortress-crown':[.29,7,.12]
});
export const ORGAN_SHAPES=Object.freeze(Object.keys(PROFILES));
// Prior shape reference for numerical regression, not a second live mesh.
export function organPointG08(shape,x,y,z){
 if(!Object.hasOwn(PROFILES,shape))throw new RangeError('Unknown organ shape '+shape);
 if(![x,y,z].every(Number.isFinite))throw new RangeError('Invalid organ vertex');
 const [depth,lobes,taper]=PROFILES[shape],belt=Math.max(0,1-y*y);
 const angle=Math.atan2(z,x);
 const groove=depth*belt*(.5+.5*Math.cos(lobes*angle+1.5*y));
 const f=Math.max(.55,1-groove-taper*(1-y)*.5);
 // Keep the poles distinct; local +Y is the distal organ axis.
 // The horn narrows toward its distal tip, without moving the axial pole.
 const horn=shape.startsWith('horn-')?(.80-.35*y):1;
 return [x*f*Math.min(1,horn),y*f,z*f*Math.min(1,horn)];
}
// Broad proximal tissue makes neck-to-organ junction less pinched while
// respecting the max-axis clearance sphere. Detail meshes and IK fists
// retain their previous profile. The axial coordinate and poles are unchanged.
const proximalRelief=Object.freeze({
 gland:.11,'lobed-gland':.13,'crowned-gland':.14,
 sac:.09,'lobed-sac':.11,'mantled-sac':.12,'acid-sac':.11,
 resonator:.10,'crowned-resonator':.12,
 'neural-pod':.11,'neural-lobed':.13,'neural-crown':.14,
 'secretion-pod':.12,'secretion-lobed':.14,'secretion-crown':.15,
 'seed-husk':.10,'seed-cluster':.12,'seed-crown':.14,
 'toxic-vent':.10,'toxic-cluster':.12,'toxic-crown':.14,
 'horn-tapered':.08,'horn-ribbed':.10,'horn-crowned':.12,
 'fortress-pod':.08,'fortress-lobed':.10,'fortress-crown':.12,
 tip:.06,'branched-tip':.08,'crowned-tip':.09
});
function proximalPoint(shape,x,y,z){
 const p=organPointG08(shape,x,y,z),amp=Object.hasOwn(proximalRelief,shape)?proximalRelief[shape]:0;
 if(!amp||y>=0||y<=-1)return p;
 const w=Math.sin(Math.PI*(-y))**2;
 const lateral=Math.hypot(p[0],p[2]);
 const cap=Math.sqrt(Math.max(0,1-p[1]*p[1]));
 const factor=lateral>1e-12?Math.min(1+amp*w,Math.max(1,cap/lateral)):1;
 return [p[0]*factor,p[1],p[2]*factor];
}
// Distal cross-sections distinguish the four direct organ families without
// enlarging the established clearance sphere or moving the axial poles.
// U-shaped nozzle: flattened depth; seed husk: narrow width; toxic vent:
// both axes contract; horn: blade-like depth. Only the distal half changes.
const distalProfiles=Object.freeze({
 'secretion-pod':[.04,.24],'secretion-lobed':[.05,.28],'secretion-crown':[.06,.32],
 'seed-husk':[.24,.04],'seed-cluster':[.28,.05],'seed-crown':[.32,.06],
 'toxic-vent':[.16,.16],'toxic-cluster':[.20,.20],'toxic-crown':[.24,.24],
 'horn-tapered':[.08,.26],'horn-ribbed':[.10,.30],'horn-crowned':[.12,.34]
});
export function organPoint(shape,x,y,z){
 const p=proximalPoint(shape,x,y,z);
 if(y<=0||y>=1||!Object.hasOwn(distalProfiles,shape))return p;
 const [u,v]=distalProfiles[shape],w=Math.sin(Math.PI*y)**2;
 return [p[0]*(1-u*w),p[1],p[2]*(1-v*w)];
}
// Player-only conductor relief, contained within existing clearance geometry.
export function heroHornPoint(shape,x,y,z){
 const p=organPoint(shape,x,y,z);
 if(!shape.startsWith('horn-')||Math.abs(y)>=1)return p;
 const angle=Math.atan2(z,x),belt=Math.max(0,1-y*y);
 const flute=(.5+.5*Math.cos((shape==='horn-crowned'?7:5)*angle+2*y))**2;
 const rib=(.5+.5*Math.cos(5*Math.PI*y))**3;
 const tier=shape==='horn-tapered'?1:shape==='horn-ribbed'?3:5;
 const u=belt*(tier===1?.10:tier===3?.05+.12*rib:.06+.18*flute);
 const v=belt*(tier===1?.16:tier===3?.12+.14*rib:.18+.20*flute)*(.55+.45*Math.max(0,y));
 return [p[0]*(1-u),p[1],p[2]*(1-v)];
}
export function createOrganGeometryBank(unit,{sculpt=organPoint}={}){
 if(!unit||typeof unit.clone!=='function')throw new TypeError('Unit geometry required');
 const cache=new Map();let disposed=false;
 return {
  get(shape){
   if(disposed)throw new Error('Organ geometry bank disposed');
   if(!Object.hasOwn(PROFILES,shape))throw new RangeError('Unknown organ shape '+shape);
   if(!cache.has(shape)){
    const g=unit.clone(),p=g.attributes.position;
    try{for(let i=0;i<p.count;i++)p.setXYZ(i,...sculpt(shape,p.getX(i),p.getY(i),p.getZ(i)));
     p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();cache.set(shape,g);
    }catch(e){g.dispose();throw e;}
   }
   return cache.get(shape);
  },
  get size(){return cache.size;},
  dispose(){if(disposed)return;disposed=true;for(const g of cache.values())g.dispose();cache.clear();}
 };
}
