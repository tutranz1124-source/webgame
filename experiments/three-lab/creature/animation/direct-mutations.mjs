// Presentation-only registry. Core remains the authority for rank, cast and damage.
// Continuous-contact weapons are deliberately excluded from cast IDs.
const entry=(mode,directional=false)=>Object.freeze({mode,directional});
export const DIRECT_MUTATIONS=Object.freeze({
 acidTrail:entry('cast'),
 parasiteSeeds:entry('cast',true),
 chitinBlades:entry('contact'),
 toxicGlands:entry('cast'),
 bioelectricHorn:entry('cast',true)
});
export const DIRECT_MUTATION_IDS=Object.freeze(Object.keys(DIRECT_MUTATIONS));
export const DIRECT_CAST_IDS=Object.freeze(DIRECT_MUTATION_IDS.filter(k=>DIRECT_MUTATIONS[k].mode==='cast'));
export function directCast(weapon){
 return Object.hasOwn(DIRECT_MUTATIONS,weapon)&&DIRECT_MUTATIONS[weapon].mode==='cast'?DIRECT_MUTATIONS[weapon]:null;
}
export function validDirectRank(rank){
 return Number.isInteger(rank)&&rank>=1&&rank<=5;
}
export function validDirectRelease(a){
 const spec=directCast(a?.weapon);
 return !!spec&&Number.isFinite(a.releasedAt)&&a.releasedAt>=0&&(!spec.directional||Number.isFinite(a.heading));
}
