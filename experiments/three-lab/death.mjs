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
export function deathPose(e,t){
 const style=deathStyle(e),life=DEATH_LIFE[style],u=t>=e.born+life-1e-9?1:clamp((t-e.born)/life),v=ease(u),fade=u>=1?0:Math.max(0,1-clamp((u-.68)/.32));
 let x=0,z=0,y=0,sx=1,sy=1,sz=1,roll=0,pitch=0,curl=0;
 if(style==='heavy'){sy=1-.66*v;sx=sz=1+.16*v;pitch=.38*v;curl=v;}
 if(style==='shock'){const tremor=Math.sin(u*56)*(1-u);roll=tremor*.22;sy=1-.7*v;sx=sz=1+.08*tremor;curl=v;}
 if(style==='burst'){const puff=Math.sin(Math.PI*Math.min(1,u/.65));sx=sz=1+.38*puff;sy=1+.24*puff;curl=v;}
 if(style==='launch'){x=e.dx*34*v;z=e.dy*34*v;y=Math.sin(Math.PI*u)*24;roll=(e.id%2?1:-1)*2.5*v;pitch=1.2*v;curl=v;}
 if(style==='melt'){sy=1-.88*v;sx=sz=1+.35*v;curl=v;}
 if(style==='collapse'){sy=1-.6*v;roll=(e.id%2?1:-1)*.5*v;curl=v;}
 return {style,u,x,y,z,sx:sx*fade,sy:sy*fade,sz:sz*fade,roll,pitch,curl,done:u>=1};
}
export function deathEvents(events){return events.filter(e=>e.dead&&e.target>=0);}
export function corpseEvictions(entries){return entries.slice(0,Math.max(0,entries.length-MAX_CORPSES)).map(e=>e.target);}
