// G14D27: host policy for the opt-in focused bridge visual study.
// No core state writes. Fail closed when the root or presentation is uncertain.
export function focusedEnemyReviewEnabled(params,{bridge,rigid,detail,marks}={}){
 return bridge===true&&!rigid&&!detail&&!marks&&params.get('focusedEnemies')==='1';
}
export function focusedEnemyRoots(actor){
 const {root,body,shadow,legs,limbRig}=actor??{};
 if(!root||!body||!shadow||!Array.isArray(legs)||!Array.isArray(limbRig?.legs))return null;
 const legacy=[body,...legs.flat(),...limbRig.legs.map(l=>l.mesh)];
 const known=new Set([...legacy,shadow]);
 if(known.size!==legacy.length+1||legacy.some(n=>!n||n.parent!==root)||shadow.parent!==root||root.children.length!==known.size||root.children.some(n=>!known.has(n)))return null;
 return legacy;
}
export function focusedEnemyCritical(enemy,act,hit,warning){
 // First live pilot: plain approaching enemies only. All special roles and
 // any active warning/impact/uncertain phase use their complete legacy rig.
 return !enemy||!(enemy.hp>0)||!!(enemy.boss||enemy.elite||enemy.charger||enemy.shooter||enemy.variant||enemy.tactical||enemy.exploder||enemy.splitter)||!act||act.phase!=='approach'||!!(act.emerging||act.warning||act.attackSnapshot||hit||warning);
}
