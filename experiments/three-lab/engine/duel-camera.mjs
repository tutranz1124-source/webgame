// G14D20: reversible side-oriented composition for incremental practice.
// No changes to the arena, hit volumes, simulation, damage, or input axes.
export function duelCameraEnabled(params,{piston,heroFraming,heroDanger}={}){
 return piston===true&&heroFraming===true&&heroDanger===true&&params.get('practice')==='1'&&params.get('combatStage')==='duel'&&params.get('benchmark')!=='1';
}
// Exact mesh projection is for explicit capture, not required to play the duel.
export function duelDiagnosticsEnabled(params,duelEnabled){
 return duelEnabled===true&&params.get('duelEvidence')==='1';
}
export function duelCameraTarget(target,threat,width,height){
 if(target?.mode!=='hero'||!threat||![target.distance,width,height].every(Number.isFinite)||width<=0||height<=0)return target;
 // Keep the established wide framing for danger, bosses and dense crowds.
 if(threat.danger||threat.boss||threat.nearby>=16)return target;
 const portrait=width<height,pressure=Math.max(0,Math.min(1,((threat.nearby??0)-5)/11));
 const factor=.85+.15*pressure;
 return {...target,distance:Math.max(portrait?.52:.38,target.distance*factor)};
}
export function combatCameraOffset(distance,duel=false){
 if(!Number.isFinite(distance)||distance<=0)throw RangeError('Invalid camera distance');
 // Similar radial length as legacy (410Y,385Z); lower, diagonal viewpoint.
 return duel?[430*distance,285*distance,225*distance]:[0,410*distance,385*distance];
}
