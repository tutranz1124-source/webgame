// G08B3: optional visual posture. Existing enemyAct warning remains authoritative.
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const ZERO=Object.freeze({body:Object.freeze({y:0,pitch:0,roll:0}),crestScale:1,armLift:0,brace:0});
/** C owns the only metamorph track. An optional matching state supplies visual weight,
 * never a new target tier or a local clock. Unknown/stale state falls back to accepted static tier.
 */
export function bossFormWeight(tier,metamorph){
 if(![1,2,3].includes(tier))return 0;
 return metamorph?.tier===tier&&Number.isFinite(metamorph.weight)?Math.max(0,Math.min(2,metamorph.weight)):tier-1;
}
/** act is the actual enemyAct result; tier is the accepted boss tier, not derived from HP. */
export function sampleBossAccent({act,tier,stage='laboratory',reduced=false,defeated=false,metamorph=null}={}){
 if(reduced||defeated||!act||act.emerging||![1,2,3].includes(tier))return ZERO;
 const strength=bossFormWeight(tier,metamorph)/2,heavy=stage==='containment'?1:.8;
 const wind=act.phase==='windup'?clamp(act.wind):0,recovery=act.phase==='recovery'?clamp(act.recovery):0;
 // Only an actual recognized warning distinguishes the attack family.
 const family=act.warning?.attackKind;
 const lane=family==='inspection',reactor=family==='reactor';
 const rise=wind*(reactor?1.1:lane?.65:.8);
 return Object.freeze({body:Object.freeze({y:-heavy*(2.1*wind+.5*recovery),pitch:heavy*(-.06*strength-.12*wind+.08*recovery),roll:heavy*(lane?.10*wind:0)}),crestScale:1+.12*strength+.15*wind,armLift:heavy*(rise*4+recovery),brace:clamp(.25*strength+.75*wind+.2*recovery)});
}

/** Optional host composition with existing enemy transition pose. Apply once before
 * body/hip matrix and arm sockets. Crest remains the C ornament consumer's responsibility.
 * No primary attack envelope, collision, root transform or warning is changed.
 */
export function composeBossPosture(enemy,accent){
 if(!enemy||!accent?.body)return enemy;
 const finite=Number.isFinite;
 if(![enemy.bodyY,enemy.pitch,enemy.roll,enemy.armLift,accent.body.y,accent.body.pitch,accent.body.roll,accent.armLift].every(finite))return enemy;
 // Add subtle accents, not a second full heavy attack animation. Existing G07
 // windup/recovery remains the primary pose and contact timing authority.
 const bounded=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 const y=bounded(accent.body.y*.5,-1.2,1.2),pitch=bounded(accent.body.pitch*.5,-.1,.1),roll=bounded(accent.body.roll*.5,-.06,.06),lift=bounded(accent.armLift*.5,-2.5,2.5);
 if(y===0&&pitch===0&&roll===0&&lift===0)return enemy;
 return {...enemy,bodyY:enemy.bodyY+y,pitch:enemy.pitch+pitch,roll:enemy.roll+roll,armLift:enemy.armLift+lift};
}
