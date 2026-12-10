// G08B3: optional visual posture. Existing enemyAct warning remains authoritative.
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const ZERO=Object.freeze({body:Object.freeze({y:0,pitch:0,roll:0}),crestScale:1,armLift:0,brace:0});
/** act is the actual enemyAct result; tier is the accepted boss tier, not derived from HP. */
export function sampleBossAccent({act,tier,stage='laboratory',reduced=false,defeated=false}={}){
 if(reduced||defeated||!act||act.emerging||![1,2,3].includes(tier))return ZERO;
 const strength=(tier-1)/2,heavy=stage==='containment'?1:.8;
 const wind=act.phase==='windup'?clamp(act.wind):0,recovery=act.phase==='recovery'?clamp(act.recovery):0;
 // Only an actual recognized warning distinguishes the attack family.
 const family=act.warning?.attackKind;
 const lane=family==='inspection',reactor=family==='reactor';
 const rise=wind*(reactor?1.1:lane?.65:.8);
 return Object.freeze({body:Object.freeze({y:-heavy*(2.1*wind+.5*recovery),pitch:heavy*(-.06*strength-.12*wind+.08*recovery),roll:heavy*(lane?.10*wind:0)}),crestScale:1+.12*strength+.15*wind,armLift:heavy*(rise*4+recovery),brace:clamp(.25*strength+.75*wind+.2*recovery)});
}
