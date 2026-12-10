// Cosmetic death sequences, independent of physics and authoritative actors.
export const MAX_CORPSES=16;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>1-(1-x)**3;
export function deathStyle(e){
 if(e.creature==='reject')return 'heavy';
 if(e.kind==='electric')return 'shock';
 if(e.kind==='bubble')return 'burst';
 if(e.kind==='slap'||e.kind==='charge')return 'launch';
 if(e.kind==='spit')return 'melt';
 return 'collapse';
}
export const DEATH_LIFE=Object.freeze({heavy:.9,shock:.62,burst:.48,launch:.72,melt:.65,collapse:.54});
// Optional species accents are applied to the existing cause-based envelope.
// The actual captured visualKind is supplied by the host, never inferred from HP,
// damage, or the coarse fatal receipt's creature field (boss and elite share reject).
const SPECIES=Object.freeze({
 biter:Object.freeze({travel:.85,lift:.75,rotation:.72,flatten:.10,spread:.04,pitch:.20,roll:.12,early:.65}),
 intern:Object.freeze({travel:.65,lift:.55,rotation:.55,flatten:.16,spread:.03,pitch:.24,roll:.08,early:.48}),
 swarm:Object.freeze({travel:.80,lift:.65,rotation:.65,flatten:.12,spread:.08,pitch:.10,roll:.12,early:.45}),
 armored:Object.freeze({travel:.35,lift:.20,rotation:.38,flatten:.08,spread:.025,pitch:.18,roll:.06,early:.72}),
 toxic:Object.freeze({travel:.40,lift:.25,rotation:.40,flatten:.24,spread:.14,pitch:.06,roll:.05,early:.80}),
 support:Object.freeze({travel:.60,lift:.45,rotation:.50,flatten:.15,spread:.05,pitch:.16,roll:.10,early:.58}),
 reject:Object.freeze({travel:.40,lift:.25,rotation:.45,flatten:.08,spread:.035,pitch:.16,roll:.08,early:.68}),
 professor:Object.freeze({travel:.18,lift:.10,rotation:.32,flatten:.13,spread:.06,pitch:.32,roll:.08,early:.82})
});
const smooth=x=>{const u=clamp(x);return u*u*(3-2*u);};
function speciesAccent(e,pose,options){
 const kind=options?.visualKind;
 if(!Object.hasOwn(SPECIES,kind)||e.dead!==true||!Number.isSafeInteger(e.target)||e.target<0||!Number.isFinite(options.heading)||!Number.isFinite(e.dx)||!Number.isFinite(e.dy))return pose;
 const s=SPECIES[kind],u=pose.u;
 // Two continuous stages on the original death clock: loss of posture,
 // followed by a slower settled collapse. No second timer or extended lifetime.
 const buckle=smooth(u/s.early),settle=smooth((u-.22)/.78);
 const n=Math.max(1,Math.hypot(e.dx,e.dy));
 const localX=(Math.cos(options.heading)*e.dx-Math.sin(options.heading)*e.dy)/n;
 const localZ=(Math.sin(options.heading)*e.dx+Math.cos(options.heading)*e.dy)/n;
 // Continuous directional bias avoids a side flip around the forward axis.
 const side=Math.max(-1,Math.min(1,localX));
 // Limit original launch for bulkier silhouettes; never increase its reach.
 return {...pose,x:pose.x*s.travel/n,z:pose.z*s.travel/n,y:pose.y*s.lift,
  sx:pose.sx*(1+s.spread*settle),sy:pose.sy*(1-s.flatten*settle),sz:pose.sz*(1+s.spread*settle),
  pitch:pose.pitch*s.rotation+s.pitch*buckle*(1+.35*localZ),roll:pose.roll*s.rotation+side*s.roll*settle,
  curl:Math.max(pose.curl,buckle*.7)};
}
export function deathPose(e,t,options){
 const style=deathStyle(e),life=DEATH_LIFE[style],u=t>=e.born+life-1e-9?1:clamp((t-e.born)/life),v=ease(u),fade=u>=1?0:Math.max(0,1-clamp((u-.68)/.32));
 let x=0,z=0,y=0,sx=1,sy=1,sz=1,roll=0,pitch=0,curl=0;
 if(style==='heavy'){sy=1-.66*v;sx=sz=1+.16*v;pitch=.38*v;curl=v;}
 if(style==='shock'){const tremor=Math.sin(u*56)*(1-u);roll=tremor*.22;sy=1-.7*v;sx=sz=1+.08*tremor;curl=v;}
 if(style==='burst'){const puff=Math.sin(Math.PI*Math.min(1,u/.65));sx=sz=1+.38*puff;sy=1+.24*puff;curl=v;}
 if(style==='launch'){x=e.dx*34*v;z=e.dy*34*v;y=Math.sin(Math.PI*u)*24;roll=(e.id%2?1:-1)*2.5*v;pitch=1.2*v;curl=v;}
 if(style==='melt'){sy=1-.88*v;sx=sz=1+.35*v;curl=v;}
 if(style==='collapse'){sy=1-.6*v;roll=(e.id%2?1:-1)*.5*v;curl=v;}
 const pose={style,u,x,y,z,sx:sx*fade,sy:sy*fade,sz:sz*fade,roll,pitch,curl,done:u>=1};
 return options?speciesAccent(e,pose,options):pose;
}
export function deathEvents(events){return events.filter(e=>e.dead&&e.target>=0);}
export function corpseEvictions(entries){return entries.slice(0,Math.max(0,entries.length-MAX_CORPSES)).map(e=>e.target);}
