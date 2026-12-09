// Shared art direction: asymmetric silhouettes, tapered flesh and recessed faces.
// Pure helpers are independent of WebGL; the renderer owns shared geometry resources.
const profiles={
 player:{seed:1,pear:.16,lean:.13,lobes:.085,belly:.13,roughness:.38,core:[12,15,10],jaw:[7,3,3]},
 enemy:{seed:2,pear:.22,lean:-.12,lobes:.10,belly:.08,roughness:.53,core:[10,14,9],jaw:[6,3,3]},
 biter:{seed:3,pear:-.13,lean:.18,lobes:.09,belly:.16,roughness:.43,core:[14,13,12],jaw:[9,4,4]},
 intern:{seed:4,pear:-.20,lean:-.08,lobes:.06,belly:.08,roughness:.33,core:[10,15,9],jaw:[4,2.5,2]},
 reject:{seed:5,pear:.12,lean:.20,lobes:.14,belly:.20,roughness:.48,core:[15,16,13],jaw:[9,4,4]},
 professor:{seed:6,pear:-.15,lean:-.17,lobes:.16,belly:.12,roughness:.43,core:[15,18,13],jaw:[8,3.5,3.8]},
 gloopParent:{seed:7,pear:.36,lean:.07,lobes:.19,belly:.27,roughness:.28,core:[14,13,13],jaw:[7,3,4]},
 gloopChild:{seed:8,pear:.18,lean:-.07,lobes:.10,belly:.10,roughness:.30,core:[10,12,9],jaw:[5,2.5,3]},
 overseer:{seed:9,pear:-.24,lean:.08,lobes:.20,belly:.10,roughness:.46,core:[17,19,14],jaw:[10,4,4]}
};
export function anatomyProfile(kind){return profiles[kind]||profiles.enemy;}
export function sculptPoint(x,y,z,kind){
 const p=anatomyProfile(kind),angle=Math.atan2(z,x),belt=Math.max(0,1-y*y);
 const radius=1-p.pear*y+p.lobes*belt*Math.sin(angle*3+p.seed+y*2);
 return [x*radius+p.lean*y*y, y*(1+.035*Math.sin(angle*2+p.seed)*belt),z*radius+p.belly*Math.max(0,-y)*belt];
}
// Lathe profile for a unit-length tapered flesh segment; overlaps adjacent joints.
export function limbProfile(t){
 const u=Math.max(0,Math.min(1,t));
 return (.94-.32*u)*(1-.16*Math.sin(Math.PI*u))+.10*Math.sin(Math.PI*u*2);
}
// Cosmetic secondary motion is deterministic in simulation time and disabled in reduced mode.
export function fleshMotion(t,id,charge,release,reduced){
 const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
 const c=clamp(charge),r=clamp(release),time=Number.isFinite(t)?t:0,seed=Number.isFinite(id)?id:0;
 return reduced?{breath:0,jiggle:0,blink:1}:{breath:Math.sin(time*3.2+seed)*.035,jiggle:Math.sin(time*26+seed)*r*.10,blink:1-.87*Math.pow(Math.max(0,Math.cos(time*1.8+seed*1.7)),100)};
}
