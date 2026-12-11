import {isXpWeaponId,isStarterWeaponId,xpWeaponScore,type StarterWeaponId,type XpWeaponId,type XpWeaponRanks} from './xp-weapon-registry.ts';
import type { Offer, Progression, UpgradeId } from './progression.ts';
import type { ShopQuote } from './evolution-shop.ts';

export type UpgradeStyle='balanced'|'survival'|'fusion-prep'|'slobber-prep';
export type MutationFocus='tendril'|'bone'|'serratedTissue'|'adaptiveMembrane'|XpWeaponId;
export type AutoUpgradePolicy=Readonly<{xp:boolean;gold:boolean;style:UpgradeStyle;reserveGold:number;maxGoldPerRun:number;buildAware?:boolean;mutationFocus?:MutationFocus;defenseFirst?:boolean;stationaryAware?:boolean;starterIdentityAware?:boolean}>;
export const DEFAULT_AUTO_UPGRADE:AutoUpgradePolicy=Object.freeze({xp:false,gold:false,style:'balanced',reserveGold:60,maxGoldPerRun:100});
export const AUTO_GOLD_INTERVAL=5;
export type UpgradeContext=Readonly<{progression:Readonly<Pick<Progression,'spit'|'slappy'|'bubble'|'wiring'|'shock'|'slobber'|'attack'|'speed'|'health'|'maxHp'|'activeSlots'>&{starterWeapon?:StarterWeaponId;acid?:number;handshake?:number;neural?:number;kinetic?:number;fortress?:number;tendril?:number;bone?:number;membrane?:number;regeneration?:number;serratedTissue?:number;adaptiveMembrane?:number}&XpWeaponRanks>;hp:number;nearbyEnemies:number}>;
export type AutoUpgradeResult=Readonly<{kind:'idle'|'manual-fusion'|'manual-specialization'|'blocked'|'xp'|'gold'|'purchase-failed';id?:UpgradeId;cost?:number}>;
export function validPolicy(p:AutoUpgradePolicy):boolean {
  return !!p&&typeof p.xp==='boolean'&&typeof p.gold==='boolean'&&(p.buildAware===undefined||typeof p.buildAware==='boolean')&&(p.stationaryAware===undefined||typeof p.stationaryAware==='boolean')&&(p.starterIdentityAware===undefined||typeof p.starterIdentityAware==='boolean')&&(p.defenseFirst===undefined||typeof p.defenseFirst==='boolean')&&(p.mutationFocus===undefined||p.mutationFocus==='tendril'||p.mutationFocus==='bone'||p.mutationFocus==='serratedTissue'||p.mutationFocus==='adaptiveMembrane'||isXpWeaponId(p.mutationFocus))&&['balanced','survival','fusion-prep','slobber-prep'].includes(p.style)&&Number.isSafeInteger(p.reserveGold)&&p.reserveGold>=0&&Number.isSafeInteger(p.maxGoldPerRun)&&p.maxGoldPerRun>=0;
}
export function upgradeScore(id:UpgradeId,c:UpgradeContext,style:UpgradeStyle):number {
  const p=c.progression,ratio=p.maxHp>0?Math.max(0,Math.min(1,c.hp/p.maxHp)):0,pressure=Math.max(0,Math.min(8,c.nearbyEnemies));
  const survival=style==='survival'?16:0,prep=style==='fusion-prep'&&p.shock===0?28:0,meleePrep=style==='slobber-prep'&&p.slobber===0?30:0;
  if(isXpWeaponId(id))return xpWeaponScore(id,p[id]??0,pressure);
  switch(id){
    case 'recover':return ratio<.3?95:ratio<.65?48:1;
    case 'health':return 24+60*(1-ratio)+survival;
    case 'speed':return 27+pressure*4+survival-p.speed*4;
    case 'attack':return 28+p.activeSlots*8-p.attack*3;
    case 'spit':return 40-p.spit*4+(p.spit<3?meleePrep:0);
    case 'slappy':return 28+pressure*3+(p.slappy===0?16:0)-p.slappy*4+(p.slappy<3?meleePrep:0);
    case 'bubble':return 34+pressure*2+(p.bubble===0?14:0)-p.bubble*4+prep+(p.wiring>0&&p.bubble<3?8:0);
    case 'wiring':return 38+pressure*2+(p.wiring===0?14:0)-p.wiring*4+prep+(p.bubble>0&&p.wiring<3?8:0);
    case 'shock':return 54+pressure*2-p.shock*4;
    case 'slobber':return 54+pressure*3-p.slobber*4;
    case 'acid':return 54+pressure*2-(p.acid??0)*4;
    case 'handshake':return 54+pressure*3-(p.handshake??0)*4;
    case 'neural':return 54+pressure*2-(p.neural??0)*4;
    case 'kinetic':return 54+pressure*3-(p.kinetic??0)*4;
    case 'fortress':return 48+pressure*3+survival-(p.fortress??0)*4;
    case 'tendril':return 40+pressure*2-(p.tendril??0)*4;
    case 'bone':return 34+pressure*4-(p.bone??0)*4;
    case 'membrane':return 26+pressure*2+survival-(p.membrane??0)*4;
    case 'regeneration':return 20+32*(1-ratio)+survival-(p.regeneration??0)*4;
    case 'adaptiveMembrane':return 34+26*(1-ratio)+survival-(p.adaptiveMembrane??0)*4;
    case 'serratedTissue':return 32+pressure*3-(p.serratedTissue??0)*4;
    case 'fusion':return -Infinity;
  }
}
/** Optional melee-build policy: bounded bonuses, only for actual installed A2 weapons.
 * It cannot add an offer, bypass specialization/fusion confirmation, or spend extra gold.
 * No inferred movement mode; balanced and survival are the only affected strategies.
 */
export function buildAwareUpgradeScore(id:UpgradeId,c:UpgradeContext,policy:AutoUpgradePolicy):number {
  let score=upgradeScore(id,c,policy.style);
  const p=c.progression;
  if(policy.style!=='balanced'&&policy.style!=='survival')return score;
  const ratio=p.maxHp>0?Math.max(0,Math.min(1,c.hp/p.maxHp)):0;
  // Explicit preference, not a grant or reserved slot. Leave critical recovery priorities intact.
  if((id==='tendril'||id==='bone'||id==='serratedTissue'||id==='adaptiveMembrane'||isXpWeaponId(id))&&policy.mutationFocus===id&&ratio>=.5)score+=(p[id]??0)===0?32:16;
  if(policy.buildAware!==true||!((p.tendril??0)>0||(p.bone??0)>0))return score;
  const danger=1-ratio;
  switch(id){
    case 'membrane':return score+16+12*danger;
    case 'regeneration':return score+12+12*danger;
    case 'tendril':case 'bone':return score+((p[id]??0)>0?12:0);
    default:return score;
  }
}
/** Explicit stationary preference, not inferred from movement. Score only legal XP choices.
 * Build adequate direct ranged output and a genuine interception option before marginal redundancy.
 * Bonuses are provisional and do not grant slots, ranks, specializations, or Gold purchases.
 */
export function stationaryUpgradeBonus(id:UpgradeId,c:UpgradeContext,policy:AutoUpgradePolicy):number {
  if(policy.stationaryAware!==true||(policy.style!=='balanced'&&policy.style!=='survival'))return 0;
  const p=c.progression,ratio=p.maxHp>0?Math.max(0,Math.min(1,c.hp/p.maxHp)):0;
  if(id==='recover'&&ratio<.3)return 48;
  if(id==='health'&&p.health<2)return 12+20*(1-ratio);
  if(id==='membrane'&&(p.membrane??0)<2)return 20+12*(1-ratio);
  if(id==='regeneration'&&(p.regeneration??0)<2)return 16+12*(1-ratio);
  // Spit and Neural provide immediate ranged output; Horn has genuine directional reach.
  // Delayed Parasite Seeds are complementary, not counted as immediate ranged coverage.
  const ranged=Math.max(p.spit,p.neural??0,p.slobber,p.bioelectricHorn??0);
  if(id==='spit'||id==='neural'||id==='slobber'||id==='bioelectricHorn'){
    const rank=p[id]??0;
    return ranged<3?28:rank>0&&rank<5?12:0;
  }
  const intercept=Math.max(p.bone??0,p.tendril??0,p.kinetic??0);
  if(id==='bone'||id==='tendril'||id==='kinetic')return intercept<2?24:(p[id]??0)>0&&(p[id]??0)<3?12:0;
  // A full slot budget cannot be repaired by selecting another redundant short-range weapon.
  if(id==='speed')return -12;
  if(ranged<3&&id!==policy.mutationFocus&&(id==='slappy'||id==='bubble'||id==='wiring'||id==='acidTrail'||id==='chitinBlades'||id==='toxicGlands')&&(p[id]??0)===0)return -8;
  return 0;
}
/** Optional XP-only starter identity preference. Never introduces an offer or
 * substitutes for missing ranged coverage on melee/retaliation builds.
 * Keep the original stationary policy as the control; no Gold score change.
 */
export function starterIdentityBonus(id:UpgradeId,c:UpgradeContext,policy:AutoUpgradePolicy):number {
  const p=c.progression,starter=p.starterWeapon;
  if(policy.stationaryAware!==true||policy.starterIdentityAware!==true||
     (policy.style!=='balanced'&&policy.style!=='survival')||
     !isStarterWeaponId(starter)||id!==starter||starter==='reactiveCarapace'||
     !Number.isFinite(c.hp)||!Number.isFinite(p.maxHp)||p.maxHp<=0||c.hp/p.maxHp<.65)return 0;
  const rank=p[starter]??0;
  if(!Number.isInteger(rank)||rank<1||rank>=4)return 0;
  // Bubble and Returning Spine have projectile coverage; Wiring is direct
  // chained range. Mortar alone is deliberately not counted (delayed blast).
  const independentRange=Math.max(p.spit,p.bubble,p.wiring,p.shock,p.neural??0,p.bioelectricHorn??0,p.returningSpine??0);
  const rangedStarter=starter==='spit'||starter==='bubble'||starter==='wiring'||starter==='returningSpine';
  if(!rangedStarter&&independentRange<2)return 0;
  return 36-(rank-1)*12;
}
/** XP-only proactive defense preference for installed melee evolutions. No new offers, ranks or Gold behavior. */
export function xpUpgradeScore(id:UpgradeId,c:UpgradeContext,policy:AutoUpgradePolicy):number {
  const score=buildAwareUpgradeScore(id,c,policy)+stationaryUpgradeBonus(id,c,policy)+starterIdentityBonus(id,c,policy),p=c.progression;
  if(policy.defenseFirst!==true||(policy.style!=='balanced'&&policy.style!=='survival')||!((p.tendril??0)>0||(p.bone??0)>0))return score;
  if(id==='membrane'&&(p.membrane??0)<2)return score+36;
  if(id==='regeneration'&&(p.regeneration??0)<2)return score+32;
  if(id==='health'&&p.health<2)return score+24;
  return score;
}
/** Scores only legal, core-generated choices. Fusion offers always require a human decision. */
export function chooseAutoXp(offer:Offer,c:UpgradeContext,policy:AutoUpgradePolicy):UpgradeId|null {
  if(!validPolicy(policy)||!policy.xp||offer.choices.some(q=>q.id==='fusion'))return null;
  let id:UpgradeId|null=null,best=-Infinity;
  for(const q of offer.choices){if(q.specializationOptions)continue;const score=xpUpgradeScore(q.id,c,policy);if(score>best){id=q.id;best=score;}}
  return id;
}
export function chooseAutoGold(quotes:readonly ShopQuote[],c:UpgradeContext,policy:AutoUpgradePolicy,balance:number,spent:number):ShopQuote|null {
  if(!validPolicy(policy)||!policy.gold||!Number.isSafeInteger(balance)||balance<0||!Number.isSafeInteger(spent)||spent<0)return null;
  const budget=Math.min(balance-policy.reserveGold,policy.maxGoldPerRun-spent);
  if(budget<=0)return null;
  let best:ShopQuote|null=null,high=-Infinity;
  for(const q of quotes){
    if(q.id==='fusion'||q.specializationOptions||!Number.isSafeInteger(q.cost)||q.cost<=0||q.cost>budget)continue;
    // Mild price penalty retains strategic priority while discouraging expensive marginal upgrades.
    const score=buildAwareUpgradeScore(q.id,c,policy)-q.cost*.35;
    if(score>=15&&score>high){best=q;high=score;}
  }
  return best;
}
