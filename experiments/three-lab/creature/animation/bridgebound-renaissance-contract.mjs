// G16 A candidate contract v1, read-only presentation helpers.
// Exact schema observed in A source 48d924b; no A runtime imported here.
const int=v=>Number.isSafeInteger(v)&&v>=0,point=v=>[v?.x,v?.y].every(Number.isFinite);
export function renaissanceContract(snapshot){
 const g=snapshot?.g16;
 if(g?.contractVersion!==1||!g.flags||!['arena','spacing','pressure','blessings'].every(k=>typeof g.flags[k]==='boolean'))return null;
 return g;
}
export function renaissanceCrawlerRules(snapshot,attack,base){
 if(!base)return null;
 if(!attack)return base;
 const g=renaissanceContract(snapshot);
 if(attack.g16Ordinary!==true)return attack.g16Ordinary!==undefined||g?.flags.pressure?null:base;
 const w=g?.combat?.ordinaryWindup,d=g?.combat?.ordinaryDuration;
 if(!g?.flags.pressure||!int(w)||!int(d)||w<2||d<=w+base.followThrough+1)return null;
 return {...base,windup:w,duration:d};
}
// Geometry evidence is the authoritative center metric, not a weapon mesh
// hit test or a claim that the posed blade reaches the contact point.
export function renaissanceReachEnvelope(snapshot,receipt){
 const g=renaissanceContract(snapshot),v=receipt?.g16;
 if(!g||receipt?.kind!=='contact'||receipt.runId!==snapshot.runId||receipt.tick!==snapshot.tick||
 !Number.isFinite(v?.reach)||v.reach<=0||!point(receipt.sourcePosition)||!point(receipt.targetPosition)||
 !['hit','fatal','miss'].includes(receipt.result)||![v.blessingMitigation,v.graceMitigation,v.furyBonus].every(int)||
 (receipt.sourceId===0?(v.blessingMitigation||v.graceMitigation):v.furyBonus)||
 receipt.result==='miss'&&(v.blessingMitigation||v.graceMitigation||v.furyBonus))return null;
 const distance=Math.hypot(receipt.targetPosition.x-receipt.sourcePosition.x,receipt.targetPosition.y-receipt.sourcePosition.y);
 const withinReach=distance<=v.reach+1e-7;
 if(receipt.hpDamage>0&&!withinReach)return null;
 return {reach:v.reach,distance,withinReach,blessingMitigation:v.blessingMitigation,graceMitigation:v.graceMitigation,furyBonus:v.furyBonus};
}
const ruleKeys=['damage','reach','arcCos','maxTargets','duration','secondDamage','secondContact','guard','bleed','interrupt'];
export function matchesCommittedSkillRules(r,variants){
 return Array.isArray(variants)&&variants.length>0&&variants.some(v=>v&&ruleKeys.every(k=>v[k]===r?.[k]));
}
// Host supplies the exact pinned A registry/factory; enumerate legal
// commitment variants once per run. No dependence on current owned skills.
export function buildRenaissanceSkillVariants({weaponId,catalog,ruleFactory,opening='baseline',specializationProfile='none'}={}){
 const nodes=catalog?.[weaponId];
 if(!Array.isArray(nodes)||nodes.length!==3||typeof ruleFactory!=='function'||!['baseline','starterTrial','midgameTrial'].includes(opening)||!['none','specializationTrial'].includes(specializationProfile))return null;
 const out=[];
 for(let mask=0;mask<8;mask++){
  const owned=new Set(nodes.filter((_,i)=>mask&(1<<i)).map(n=>n.id));
  if(nodes.some(n=>owned.has(n.id)&&n.requires&&!owned.has(n.requires)))continue;
  const choices=mask===7&&opening!=='baseline'&&specializationProfile==='specializationTrial'?[null,'assault','resolve']:[null];
  for(const choice of choices){const r=ruleFactory(weaponId,owned,opening,choice);if(!r||!ruleKeys.every(k=>k in r))return null;out.push(Object.freeze(Object.fromEntries(ruleKeys.map(k=>[k,r[k]]))));}
 }
 return Object.freeze(out);
}
