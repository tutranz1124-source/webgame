// D-owned read models only. Blessing port is intentionally NOT an A wire schema.
const POLICIES=['balanced','survival','aggressive','manual'];
export function blessingView(view,tick,running){
 if(view==null)return {available:false,label:'Not enabled in this G15 control',choices:[],canChoose:false};
 if(!Number.isSafeInteger(tick)||!Number.isSafeInteger(view.nextTick)||view.nextTick<0||!POLICIES.includes(view.policy))throw RangeError('Invalid normalized blessing view');
 const offer=view.offer??null;
 if(offer&&(!Number.isSafeInteger(offer.expiryTick)||typeof offer.token!=='string'||!offer.token||!Array.isArray(offer.choices)||new Set(offer.choices.map(c=>c.id)).size!==offer.choices.length||offer.choices.some(c=>typeof c.id!=='string'||typeof c.label!=='string')))throw RangeError('Invalid normalized offer');
 const canChoose=!!(running&&view.policy==='manual'&&offer&&tick<offer.expiryTick);
 return {available:true,policy:view.policy,nextTicks:Math.max(0,view.nextTick-tick),active:view.active??null,lastReceipt:view.lastReceipt??null,token:canChoose?offer.token:null,canChoose,choices:canChoose?offer.choices.map(c=>({id:c.id,label:c.label})):[]};
}
// Use only authoritative eligibility and explicit current run token. No grants or local countdown.
export function blessingIntent(view,runId,choice){
 return view?.canChoose&&typeof runId==='string'&&runId&&view.choices.some(c=>c.id===choice)?{runId,token:view.token,choice}:null;
}
export function createRenaissanceReport(){
 let data=null;
 function reset(s){data={runId:s.runId,tick:s.tick,cursor:0,firstPointTick:null,contactsOut:0,contactsIn:0,damageOut:0,damageIn:0,mitigated:0,purchases:0,firstAttunementTick:null,checkpoints:[],lastHit:null,hp:s.player.hp,xp:s.xp,status:s.status,kills:s.kills};}
 function consume(s,events){
  if(!data||s.runId!==data.runId)throw Error('Report run mismatch');
  if(s.tick===data.tick){if(events.some(e=>e.runId!==s.runId||e.eventId>data.cursor))throw Error('Report replay mismatch');return;}
  if(s.tick!==data.tick+1)throw Error('Report tick gap');
  let cursor=data.cursor;for(const e of events)if(e.runId!==s.runId||e.tick!==s.tick||e.eventId!==++cursor)throw Error('Report receipt gap');
  for(const e of events){
   if(e.kind==='contact'&&e.hpDamage>0){if(e.sourceId===0){data.contactsOut++;data.damageOut+=e.hpDamage;}if(e.targetId===0){data.contactsIn++;data.damageIn+=e.hpDamage;data.lastHit={tick:s.tick,amount:e.hpDamage,eventId:e.eventId};}}
   if(e.kind==='contact'&&e.targetId===0)data.mitigated+=(e.guardMitigation??0)+(e.earthMitigation??0);
   if(e.kind==='skillPurchased')data.purchases++;
  }
  if(data.firstPointTick===null&&s.earnedSkillPoints>0)data.firstPointTick=s.tick;
  if(data.firstAttunementTick===null&&s.element)data.firstAttunementTick=s.tick;
  data.tick=s.tick;data.cursor=cursor;data.hp=s.player.hp;data.xp=s.xp;data.kills=s.kills;data.status=s.status;
  if([3600,7200,18000].includes(s.tick))data.checkpoints.push({tick:s.tick,hp:s.player.hp,xp:s.xp,kills:s.kills,status:s.status,contactsOut:data.contactsOut,contactsIn:data.contactsIn});
 }
 return {reset,consume,read:()=>data?JSON.parse(JSON.stringify(data)):null};
}
