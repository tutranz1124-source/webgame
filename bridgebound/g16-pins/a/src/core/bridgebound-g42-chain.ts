// Transient expedition combos with G48 Chain Surge, G49/G51 Fever Rampage, and Weapon Mastery tiers.
// One step per landed attack, even on multi-hit skills.
import {saveRecord,saveInt} from './bridgebound-checkpoint.ts';
type MasteryTierDef=Readonly<{threshold:number;label:string}>;
export const WEAPON_MASTERY_TIERS:Record<'Impact'|'Flurry'|'Hunt',readonly [MasteryTierDef,MasteryTierDef,MasteryTierDef]>=Object.freeze({
 Impact:[
  {threshold:15,label:'Counter window +0.3s'},
  {threshold:40,label:'Every 3rd chain hit sends a shockwave to 2 nearby enemies'},
  {threshold:80,label:'Counter landings grant +25% Ultimate charge'}
 ],
 Flurry:[
  {threshold:20,label:'Chain decay timer +0.5s'},
  {threshold:50,label:'Kills during Fever extend Fever by +0.5s (max +3s/Fever)'},
  {threshold:100,label:'Orbital Blades spin +35% faster & +25% chain proc damage'}
 ],
 Hunt:[
  {threshold:15,label:'Marked target takes +15% bonus damage'},
  {threshold:40,label:'Boss poise damage from Hunt procs +35%'},
  {threshold:80,label:'Boss Break resets Brace/Counter cooldown & arms Burst crit'}
 ]
});
const ROMAN=['','I','II','III'] as const;
export class WeaponChain {
 private count=0;
 private until=0;
 private last=-1;
 private victim=-1;
 private flash=0;
 private bonus=0;
 private surge=0;
 private surgeUntil=0;
 private feverUntil=0;
 private chains=0;
 private riftCarry=0;
 private surgeCarry=0;
 private feverExtended=0;
 private burstCritUntil=0;
 private shockwavePending=false;
 private readonly style:'Impact'|'Flurry'|'Hunt';
 private readonly goal:number;
 constructor(weapon:string){
  this.style=weapon==='warGauntlets'?'Impact':weapon==='dualBlades'?'Flurry':'Hunt';
  this.goal=this.style==='Flurry'?4:this.style==='Impact'?3:2;
 }
 clear(){this.count=this.until=this.flash=this.bonus=this.surge=this.surgeUntil=this.feverUntil=this.riftCarry=this.surgeCarry=this.feverExtended=this.burstCritUntil=0;this.shockwavePending=false;this.victim=-1;}
 styleName(){return this.style;}
 masteryTier():0|1|2|3{
  const tiers=WEAPON_MASTERY_TIERS[this.style];
  return this.chains>=tiers[2].threshold?3:this.chains>=tiers[1].threshold?2:this.chains>=tiers[0].threshold?1:0;
 }
 counterWindowBonusTicks(){return this.style==='Impact'&&this.masteryTier()>=1?18:0;}
 isMarkedTarget(targetId:number,tick:number){return this.style==='Hunt'&&this.masteryTier()>=1&&targetId===this.victim&&tick<this.until;}
 isFever(tick:number){return tick<this.feverUntil;}
 onKillInFever(tick:number){
  if(this.style!=='Flurry'||this.masteryTier()<2||tick>=this.feverUntil||this.feverExtended>=180)return false;
  const add=Math.min(30,180-this.feverExtended);
  this.feverUntil+=add;this.feverExtended+=add;
  return true;
 }
 armBurstCrit(tick:number){if(this.style==='Hunt'&&this.masteryTier()>=3)this.burstCritUntil=tick+360;}
 consumeBurstCrit(tick:number){if(tick>=this.burstCritUntil)return false;this.burstCritUntil=0;return true;}
 consumeShockwave(){if(!this.shockwavePending)return false;this.shockwavePending=false;return true;}
 strike(tick:number,id:number,target:number,raw:number,counter:boolean,art:boolean,step:number,focus:number,guard:number,feverRift=false){
  if(id===this.last)return 0;
  this.last=id;
  if(tick>=this.until||(this.style==='Hunt'&&target!==this.victim)){
   this.count=0;
   if(tick>=this.surgeUntil||(this.style==='Hunt'&&target!==this.victim)){this.surge=0;this.surgeUntil=0;}
  }
  this.victim=target;
  const inFever=tick<this.feverUntil;
  const decayBonus=this.style==='Flurry'&&this.masteryTier()>=1?30:0;
  this.until=tick+(this.style==='Flurry'?120:210)+15*step+decayBonus+(inFever?45:0);
  const extra=inFever||(counter&&(this.style==='Impact'||guard>0))||(art&&focus>0);
  let delta=extra?2:1;
  if(feverRift){
   this.riftCarry+=delta*40;
   while(this.riftCarry>=100){this.riftCarry-=100;delta++;}
  }
  this.count+=delta;
  if(this.count<this.goal)return 0;
  this.chains++;
  if(this.style==='Impact'&&this.masteryTier()>=2&&this.chains%3===0)this.shockwavePending=true;
  const activeSurge=tick<this.surgeUntil?this.surge:0;
  this.count=0;this.flash=tick+45;
  const base=Math.floor(raw*(this.style==='Impact'?.28:this.style==='Flurry'?.42:.16));
  let scaled=inFever?Math.floor(base*(1.5+.15*activeSurge)):activeSurge>0?Math.floor(base*(1+.2*activeSurge)):base;
  const flurryT3=this.style==='Flurry'&&this.masteryTier()>=3;
  if(flurryT3)scaled=Math.floor(scaled*1.25);
  const cap=flurryT3?(inFever?60:activeSurge>0?40:30):(inFever?48:activeSurge>0?32:24);
  this.bonus=Math.min(cap,Math.max(1,scaled));
  let surgeGain=1;
  if(feverRift){
   this.surgeCarry+=40;
   if(this.surgeCarry>=100){this.surgeCarry-=100;surgeGain++;}
  }
  this.surge=Math.min(3,activeSurge+surgeGain);this.surgeUntil=tick+240+15*step;
  if(this.surge>=3&&!inFever){this.feverUntil=tick+(feverRift?840:720);this.feverExtended=0;}
  return this.bonus;
 }
 checkpoint(){return {chains:this.chains};}
 restore(value:unknown){
  if(value===undefined){this.chains=0;return;}
  const s=saveRecord(value,'mastery');
  this.chains=saveInt(s.chains,0,10000000,'mastery chains');
 }
 snapshot(tick:number){
  const fever=tick<this.feverUntil;
  const tiers=WEAPON_MASTERY_TIERS[this.style];
  const tier=this.masteryTier();
  const nextTierAt=tier<3?tiers[tier].threshold:null;
  const masteryBadge=tier>0?(nextTierAt?`${this.style} ${ROMAN[tier]} · ${this.chains}/${nextTierAt}`:`${this.style} III · MAX`):`${this.style} · ${this.chains}/${nextTierAt}`;
  return {style:this.style,goal:this.goal,count:tick<this.until?this.count:0,until:this.until,bonus:tick<this.flash?this.bonus:0,surge:tick<this.surgeUntil?this.surge:0,fever,feverRemaining:fever?this.feverUntil-tick:0,chains:this.chains,masteryTier:tier,nextTierAt,masteryBadge,masteryTiers:tiers.map((t,idx)=>({tier:idx+1,threshold:t.threshold,unlocked:this.chains>=t.threshold,label:t.label})),burstCritReady:tick<this.burstCritUntil};
 }
}

