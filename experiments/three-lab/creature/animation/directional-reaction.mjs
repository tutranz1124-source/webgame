// G14B26: optional angular replacement for a single accepted HP impact.
// Impact dx/dy points away from the source, not toward the attacker.
// This is cosmetic only. Existing translation, compression, hit flashes,
// attack timing, death animation and warning geometry remain authoritative.
import {impactStrength,impactKindWeight,localImpactDirection} from '../../impact.mjs';
export const DIRECTIONAL_REACTION_LIFE=.22;
const finite=Number.isFinite,freeze=Object.freeze;
const zero=()=>freeze({pitch:0,roll:0});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const masses=freeze({armored:.68,reject:.58,boss:.38});
export function sampleDirectionalReaction(event,time,heading,{actorKind='enemy',specialAction=false,reduced=false}={}){
 if(reduced||!event||event.dead!==false||![event.born,event.amount,event.dx,event.dy,time,heading].every(finite)||
 event.born<0||event.amount<=0||time<event.born||time-event.born>=DIRECTIONAL_REACTION_LIFE)return zero();
 const [x,z]=localImpactDirection(event.dx,event.dy,heading);
 const u=(time-event.born)/DIRECTIONAL_REACTION_LIFE;
 // Immediate impact followed by a continuous, zero-slope recovery endpoint.
 const envelope=(1-u)*(1-u)*(1+2*u);
 const mass=Object.hasOwn(masses,actorKind)?masses[actorKind]:1;
 const strength=impactStrength(event.amount)*impactKindWeight(event.kind)*envelope*mass*(specialAction?.55:1);
 // Forward-facing +Z: negative displacement is frontal impact; positive is rear.
 // Continuous blend avoids diagonal direction thresholds and discontinuities.
 return freeze({pitch:clamp(z*(z<0?.15:.11)*strength,-.15,.15)||0,
  roll:clamp(x*.20*strength,-.20,.20)||0});
}
