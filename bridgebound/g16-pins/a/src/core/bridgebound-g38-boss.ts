// G38/G44/G52/G54: transient boss identity and break windows. Never changes a committed attack.
export type BossStyle='bulwark'|'ravager'|'hexlord'|'dreadknight'|'sovereign'|'leviathan'|'guardian';
export type BossEvent=
 | {kind:'bossPhase';actorId:number;style:BossStyle;phase:1|2|3}
 | {kind:'bossExposed';actorId:number;untilTick:number};
export const BOSS_STYLES={
 bulwark:{name:'Iron Bulwark',description:'Armored opening; four distinct hits break its stance.'},
 ravager:{name:'Ember Ravager',description:'Enrages below 30% HP; dodge its late pulse.'},
 hexlord:{name:'Hollow Hexlord',description:'Telegraphed pulse and ring attacks.'},
 dreadknight:{name:'Obsidian Dreadknight',description:'Armored vanguard that alternates pulse and ring volleys.'},
 sovereign:{name:'Storm Sovereign',description:'Tempest colossus with relentless ring barrages and lethal Phase 3 strikes.'},
 leviathan:{name:'Abyssal Leviathan',description:'Armored deep-bridge juggernaut with heavy carapace and crushing Phase 3 fury.'},
 guardian:{name:'Ancient Guardian',description:'Three phases, pulse and ring attacks.'}
} as const;
export function bossStyle(stage:number,guardian:boolean):BossStyle{return guardian?'guardian':stage%40===0?'leviathan':stage%25===0?'dreadknight':stage%35===0?'sovereign':stage%15===0?'hexlord':stage%10===0?'ravager':'bulwark';}
export function bossPhase(hp:number,maxHp:number,style?:BossStyle):1|2|3{
 if(style==='ravager'||style==='dreadknight')return hp*100<=maxHp*45?3:hp*10<=maxHp*6?2:1;
 return hp*10<=maxHp*3?3:hp*10<=maxHp*6?2:1;
}
type BossState={style:BossStyle;phase:1|2|3;poise:number;lastAttack:number;exposedUntil:number;pending:boolean;casts:number;threat:number|null;dodgeTick:number;gain:number;shielded:boolean;shieldShattered:boolean;enragePausedUntil:number;dualPending:boolean};
const thresholds:Record<BossStyle,number>={bulwark:4,ravager:5,hexlord:6,dreadknight:7,sovereign:7,leviathan:8,guardian:8};
export class BossMechanics{
 private readonly states=new Map<number,BossState>();
 enter(id:number,stage:number,guardian:boolean,hp:number,maxHp:number,emit:(e:BossEvent)=>void){
  let s=this.states.get(id);
  const style=s?.style??bossStyle(stage,guardian);
  const phase=bossPhase(hp,maxHp,style);
  if(!s){
   const shielded=phase>=2&&(style==='bulwark'||style==='guardian');
   s={style,phase,poise:0,lastAttack:0,exposedUntil:0,pending:false,casts:0,threat:null,dodgeTick:-1,gain:0,shielded,shieldShattered:false,enragePausedUntil:0,dualPending:false};
   this.states.set(id,s);emit({kind:'bossPhase',actorId:id,style:s.style,phase});
  }else if(s.phase!==phase){
   s.phase=phase;
   if(phase===2&&(s.style==='bulwark'||s.style==='guardian'))s.shielded=true;
   emit({kind:'bossPhase',actorId:id,style:s.style,phase});
  }
  return s;
 }
 styleOf(id:number):BossStyle|null{return this.states.get(id)?.style??null;}
 remove(id:number){this.states.delete(id);}
 contact(id:number,attackId:number,ultimate:boolean,tick:number,counter=false,opts?:Readonly<{poiseMult?:number;burstOrFever?:boolean;huntTier2?:boolean}>):{staggered:boolean;shieldShattered:boolean}{
  const s=this.states.get(id);
  if(!s||s.pending||tick<s.exposedUntil||s.lastAttack===attackId){
   if(s&&counter&&(s.style==='ravager'||s.style==='dreadknight')&&s.phase===3){
    s.enragePausedUntil=tick+240;
    return {staggered:true,shieldShattered:false};
   }
   return {staggered:false,shieldShattered:false};
  }
  let shieldShattered=false,staggered=false;
  if(counter&&s.shielded&&(s.style==='bulwark'||s.style==='guardian')){
   s.shielded=false;s.shieldShattered=true;shieldShattered=true;
  }
  if(counter&&(s.style==='ravager'||s.style==='dreadknight')&&s.phase===3){
   s.enragePausedUntil=tick+240;staggered=true;
  }
  const threshold=thresholds[s.style];s.lastAttack=attackId;
  let mult=opts?.poiseMult??1;
  if(opts?.huntTier2)mult*=1.35;
  if((s.style==='hexlord'||s.style==='sovereign'||s.style==='leviathan')&&opts?.burstOrFever)mult*=1.30;
  const baseGain=ultimate?3:counter?2:1;
  const gain=Math.max(1,Math.round(baseGain*mult))+(shieldShattered?1:0);
  s.poise=Math.min(threshold,s.poise+gain);s.pending=s.poise===threshold;
  return {staggered,shieldShattered};
 }
 // Called only after an attack has ended and no hazard warning is active.
 ready(id:number,tick:number,emit:(e:BossEvent)=>void){
  const s=this.states.get(id);if(!s)return false;
  if(s.pending){
   s.pending=false;s.poise=0;
   const baseDur=s.style==='bulwark'?150:s.style==='guardian'?90:s.style==='leviathan'?100:s.style==='dreadknight'||s.style==='sovereign'?105:120;
   s.exposedUntil=tick+baseDur+(s.shieldShattered?90:0);
   s.shieldShattered=false;s.shielded=false;
   emit({kind:'bossExposed',actorId:id,untilTick:s.exposedUntil});
  }
  return tick<s.exposedUntil;
 }
 exposedBonus(id:number,tick:number,raw:number){const s=this.states.get(id);return s&&tick<s.exposedUntil?Math.min(35,Math.floor(raw*.20)):0;}
 armor(id:number,tick:number,raw:number){
  const s=this.states.get(id);if(!s||tick<s.exposedUntil)return 0;
  const phase1=(s.style==='bulwark'||s.style==='dreadknight'||s.style==='leviathan')&&s.phase===1?Math.min(6,Math.floor(raw*.15)):0;
  const shield=s.shielded?Math.min(10,Math.floor(raw*.20)):0;
  return phase1+shield;
 }
 attackBonus(id:number,tick=Infinity){
  const s=this.states.get(id);
  if(!s)return 0;
  if((s.style==='ravager'||s.style==='dreadknight')&&tick<s.enragePausedUntil)return 0;
  return s.phase===3?(s.style==='leviathan'?10:s.style==='sovereign'?9:s.style==='ravager'?8:s.style==='dreadknight'?7:s.style==='guardian'?6:3):0;
 }
 enrageSpeedBonus(id:number,tick:number){
  const s=this.states.get(id);
  return s&&(s.style==='ravager'||s.style==='dreadknight')&&s.phase===3&&tick>=s.enragePausedUntil?0.20:0;
 }
 isDualCaster(id:number){
  const s=this.states.get(id);
  return !!s&&s.phase>=2&&(s.style==='hexlord'||s.style==='sovereign'||s.style==='leviathan');
 }
 hazard(id:number):'guardianPulse'|'guardianRing'|null{
  const s=this.states.get(id);if(!s||s.phase===1)return null;
  if(s.style==='ravager')return s.phase===3?'guardianPulse':null;
  if(s.style==='bulwark')return s.shielded&&s.casts%2===0?'guardianPulse':null;
  if(s.style==='sovereign')return s.casts%2===0?'guardianRing':'guardianPulse';
  return (s.style==='hexlord'||s.style==='dreadknight'||s.style==='leviathan'||s.phase===3)&&s.casts%2===1?'guardianRing':'guardianPulse';
 }
 cast(id:number,threat:number|null=null){
  const s=this.states.get(id);if(!s)return;
  s.casts++;s.threat=threat;
 }
 resolveCast(id:number,hazardId:number,reason:'hit'|'miss'|'cancelled',tick:number){
  const s=this.states.get(id);if(!s||s.threat!==hazardId)return;
  s.threat=null;
  if(reason!=='miss'||s.pending||tick<s.exposedUntil)return;
  if(s.shielded&&(s.style==='bulwark'||s.style==='guardian')){s.shielded=false;s.shieldShattered=true;}
  const threshold=thresholds[s.style];
  s.gain=Math.min(2,threshold-s.poise);s.dodgeTick=tick;
  s.poise+=s.gain;s.pending=s.poise===threshold;
 }
 snapshot(tick:number){return [...this.states].map(([actorId,s])=>{
  const enragePaused=tick<s.enragePausedUntil;
  const signatureMod=(s.style==='bulwark'||s.style==='guardian')
   ?(s.shielded?'Poise Shield — Dodge/Counter to shatter (+1.5s Exposed)':s.shieldShattered?'Shield Shattered — Next Break +1.5s Exposed':'Phase 2 raises Poise Shield')
   :(s.style==='ravager'||s.style==='dreadknight')
    ?(enragePaused?'Enrage Paused ('+Math.ceil((s.enragePausedUntil-tick)/60)+'s)':s.phase===3?'Early Enrage — Counter staggers & pauses 4s':'Enrages at 45% HP')
    :(s.phase>=2?'Dual Pulses — Burst/Fever +30% poise break':'Phase 2+ Dual Pulses (Burst/Fever +30% poise)');
  return {actorId,dodgeGain:s.dodgeTick>=0&&tick-s.dodgeTick<60?s.gain:0,evadable:s.threat!==null,style:s.style,name:BOSS_STYLES[s.style].name,description:BOSS_STYLES[s.style].description,phase:s.phase,poise:s.poise,threshold:thresholds[s.style],pending:s.pending,exposedUntil:s.exposedUntil,exposed:tick<s.exposedUntil,enraged:s.phase===3&&!enragePaused,shielded:s.shielded,enragePaused,enragePausedUntil:s.enragePausedUntil,signatureMod};
 });}
}
