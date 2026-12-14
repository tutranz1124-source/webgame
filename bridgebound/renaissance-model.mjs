import {g16DefenseReceipt} from './g16-defense-receipt.mjs';
// G16 D read adapter against the published A candidate v1 contract. No core authority.
const POLICIES=['balanced','survival','aggressive','manual'],OPTIONS={vitality:'Vitality · heal',fury:'Fury · melee damage',fortitude:'Fortitude · mitigation'};
export function blessingView(view,tick,running){
 if(view==null)return {available:false,label:'Not enabled in this G15 control',choices:[],canChoose:false};
 if(!Number.isSafeInteger(tick)||!Number.isSafeInteger(view.nextTick)||view.nextTick<0||!POLICIES.includes(view.policy))throw RangeError('Invalid blessing snapshot');
 const offer=view.offer??null,buff=view.buff??null;
 if(offer&&(!Number.isSafeInteger(offer.sequence)||offer.sequence<1||!Number.isSafeInteger(offer.expiresTick)||!Number.isSafeInteger(offer.offeredTick)||offer.expiresTick<=offer.offeredTick||!Array.isArray(offer.options)||new Set(offer.options).size!==offer.options.length||offer.options.some(c=>!Object.hasOwn(OPTIONS,c))))throw RangeError('Invalid blessing offer');
 if(buff&&(!['fury','fortitude'].includes(buff.id)||!Number.isSafeInteger(buff.startTick)||!Number.isSafeInteger(buff.endTick)||buff.endTick<=buff.startTick))throw RangeError('Invalid blessing buff');
 const canChoose=!!(running&&view.policy==='manual'&&offer&&tick>=offer.offeredTick&&tick<offer.expiresTick);
 return {available:true,policy:view.policy,nextTicks:Math.max(0,view.nextTick-tick),active:buff&&tick<buff.endTick?{id:buff.id,remainingTicks:buff.endTick-tick}:null,sequence:canChoose?offer.sequence:null,offerTicks:canChoose?offer.expiresTick-tick:0,canChoose,choices:canChoose?offer.options.map(id=>({id,label:OPTIONS[id]})):[]};
}
export function blessingIntent(view,runId,choice){
 return view?.canChoose&&typeof runId==='string'&&runId&&view.choices.some(c=>c.id===choice)?{runId,sequence:view.sequence,choice}:null;
}
export function policyIntent(view,runId,policy,running){
 return view?.available&&running&&typeof runId==='string'&&runId&&POLICIES.includes(policy)?{runId,policy}:null;
}
export function createRenaissanceReport(){
 let data=null;
 function reset(s){data={runId:s.runId,tick:s.tick,cursor:0,firstPointTick:null,contactsOut:0,contactsIn:0,damageOut:0,damageIn:0,mitigated:0,totalMitigated:0,purchases:0,blessings:{offered:0,chosen:0,healed:0,requested:0,fortitude:0,grace:0,choices:{vitality:0,fury:0,fortitude:0},last:null},firstAttunementTick:null,checkpoints:[],lastHit:null,hp:s.player.hp,xp:s.xp,status:s.status,kills:s.kills};}
 function consume(s,events){
  if(!data||s.runId!==data.runId)throw Error('Report run mismatch');
  if(s.tick===data.tick){if(events.some(e=>e.runId!==s.runId||e.eventId>data.cursor))throw Error('Report replay mismatch');return;}
  if(s.tick!==data.tick+1)throw Error('Report tick gap');
  let cursor=data.cursor;for(const e of events)if(e.runId!==s.runId||e.tick!==s.tick||e.eventId!==++cursor)throw Error('Report receipt gap');
  for(const e of events){
   if(e.kind==='g21HazardDamage'){data.contactsIn++;data.damageIn+=e.hpDamage;data.totalMitigated+=e.mitigatedDamage;data.mitigated+=e.g21BraceMitigation;data.lastHit={tick:s.tick,amount:e.hpDamage,eventId:e.eventId,defense:null};}
   if(e.kind==='contact'&&e.hpDamage>0){if(e.sourceId===0){data.contactsOut++;data.damageOut+=e.hpDamage;}if(e.targetId===0){data.contactsIn++;data.damageIn+=e.hpDamage;data.lastHit={tick:s.tick,amount:e.hpDamage,eventId:e.eventId,defense:g16DefenseReceipt(e)};}}
   if(e.kind==='contact'&&e.targetId===0){data.mitigated+=(e.guardMitigation??0)+(e.earthMitigation??0);data.totalMitigated+=(g16DefenseReceipt(e)?.total??((e.guardMitigation??0)+(e.earthMitigation??0)));}
   if(e.kind==='skillPurchased'||e.kind==='weaponSkillPurchased')data.purchases++;
   if(e.kind==='contact'&&e.targetId===0){data.blessings.fortitude+=e.g16?.blessingMitigation??0;data.blessings.grace+=e.g16?.graceMitigation??0;}
   if(e.kind==='blessingOffered')data.blessings.offered++;
   if(e.kind==='blessingChosen'&&Object.hasOwn(data.blessings.choices,e.choice)){const b=data.blessings;b.chosen++;b.choices[e.choice]++;b.healed+=e.actualHeal;b.requested+=e.requestedHeal;b.last={tick:s.tick,eventId:e.eventId,choice:e.choice,actualHeal:e.actualHeal,source:e.source};}
  }
  if(data.firstPointTick===null&&s.earnedSkillPoints>0)data.firstPointTick=s.tick;
  if(data.firstAttunementTick===null&&s.element)data.firstAttunementTick=s.tick;
  data.tick=s.tick;data.cursor=cursor;data.hp=s.player.hp;data.xp=s.xp;data.kills=s.kills;data.status=s.status;
  if([3600,7200,18000].includes(s.tick))data.checkpoints.push({tick:s.tick,hp:s.player.hp,xp:s.xp,kills:s.kills,status:s.status,contactsOut:data.contactsOut,contactsIn:data.contactsIn});
 }
 return {reset,consume,read:()=>data?JSON.parse(JSON.stringify(data)):null};
}
