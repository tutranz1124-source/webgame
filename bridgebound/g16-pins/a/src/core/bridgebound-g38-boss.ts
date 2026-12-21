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
export function bossPhase(hp:number,maxHp:number):1|2|3{return hp*10<=maxHp*3?3:hp*10<=maxHp*6?2:1;}
type BossState={style:BossStyle;phase:1|2|3;poise:number;lastAttack:number;exposedUntil:number;pending:boolean;casts:number;threat:number|null;dodgeTick:number;gain:number};
const thresholds:Record<BossStyle,number>={bulwark:4,ravager:5,hexlord:6,dreadknight:7,sovereign:7,leviathan:8,guardian:8};
export class BossMechanics{
 private readonly states=new Map<number,BossState>();
 enter(id:number,stage:number,guardian:boolean,hp:number,maxHp:number,emit:(e:BossEvent)=>void){
  let s=this.states.get(id);const phase=bossPhase(hp,maxHp);
  if(!s){s={style:bossStyle(stage,guardian),phase,poise:0,lastAttack:0,exposedUntil:0,pending:false,casts:0,threat:null,dodgeTick:-1,gain:0};this.states.set(id,s);emit({kind:'bossPhase',actorId:id,style:s.style,phase});}
  else if(s.phase!==phase){s.phase=phase;emit({kind:'bossPhase',actorId:id,style:s.style,phase});}
  return s;
 }
 remove(id:number){this.states.delete(id);}
 contact(id:number,attackId:number,ultimate:boolean,tick:number,counter=false){
  const s=this.states.get(id);if(!s||s.pending||tick<s.exposedUntil||s.lastAttack===attackId)return;
  const threshold=thresholds[s.style];s.lastAttack=attackId;s.poise=Math.min(threshold,s.poise+(ultimate?3:counter?2:1));s.pending=s.poise===threshold;
 }
 // Called only after an attack has ended and no hazard warning is active.
 ready(id:number,tick:number,emit:(e:BossEvent)=>void){
  const s=this.states.get(id);if(!s)return false;
  if(s.pending){s.pending=false;s.poise=0;s.exposedUntil=tick+(s.style==='bulwark'?150:s.style==='guardian'?90:s.style==='leviathan'?100:s.style==='dreadknight'||s.style==='sovereign'?105:120);emit({kind:'bossExposed',actorId:id,untilTick:s.exposedUntil});}
  return tick<s.exposedUntil;
 }
 exposedBonus(id:number,tick:number,raw:number){const s=this.states.get(id);return s&&tick<s.exposedUntil?Math.min(35,Math.floor(raw*.20)):0;}
 armor(id:number,tick:number,raw:number){const s=this.states.get(id);return (s?.style==='bulwark'||s?.style==='dreadknight'||s?.style==='leviathan')&&s.phase===1&&tick>=s.exposedUntil?Math.min(6,Math.floor(raw*.15)):0;}
 attackBonus(id:number){const s=this.states.get(id);return s?.phase===3?(s.style==='leviathan'?10:s.style==='sovereign'?9:s.style==='ravager'?8:s.style==='dreadknight'?7:s.style==='guardian'?6:3):0;}
 hazard(id:number):'guardianPulse'|'guardianRing'|null{
  const s=this.states.get(id);if(!s||s.phase===1)return null;
  if(s.style==='ravager')return s.phase===3?'guardianPulse':null;
  if(s.style==='bulwark')return null;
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
  const threshold=thresholds[s.style];
  s.gain=Math.min(2,threshold-s.poise);s.dodgeTick=tick;
  s.poise+=s.gain;s.pending=s.poise===threshold;
 }
 snapshot(tick:number){return [...this.states].map(([actorId,s])=>({actorId,dodgeGain:s.dodgeTick>=0&&tick-s.dodgeTick<60?s.gain:0,evadable:s.threat!==null,style:s.style,name:BOSS_STYLES[s.style].name,description:BOSS_STYLES[s.style].description,phase:s.phase,poise:s.poise,threshold:thresholds[s.style],pending:s.pending,exposedUntil:s.exposedUntil,exposed:tick<s.exposedUntil,enraged:s.phase===3}));}
}
