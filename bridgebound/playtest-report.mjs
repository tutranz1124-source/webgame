// Bounded, read-only observations. No storage, network, reward or clock authority.
export function createPlaytestReport(tickSeconds){
 if(!Number.isFinite(tickSeconds)||tickSeconds<=0)throw RangeError('Invalid tick duration');
 let id=null,tick=0,cursor=0,valid=true,latest=null,emptyTicks=0,marks={},damage={},purchases=[];
 function reset(s=null){
  id=s?.runId??null;tick=0;cursor=0;valid=!s||s.tick===0;latest=s;emptyTicks=0;
  marks={climb:null,admission:null,firstHit:null,firstDamageTaken:null,firstKill:null,firstPoint:null,elementAvailable:null,elementSelected:null,firstSignature:null,defeat:null};
  damage={direct:0,element:0,signature:0,taken:0};purchases=[];
 }
 function consume(s,events){
  if(!valid||!s||s.runId!==id||s.tick!==tick+1||!Array.isArray(events)){valid=false;return false;}
  let next=cursor;
  for(const e of events)if(e.runId!==id||e.tick!==s.tick||e.eventId!==++next){valid=false;return false;}
  const at=(key)=>{if(marks[key]===null)marks[key]=s.tick;};
  for(const e of events){
   if(e.kind==='ingress'&&e.state==='climb')at('climb');
   if(e.kind==='ingress'&&e.state==='active')at('admission');
   if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0){at('firstHit');damage.direct+=e.hpDamage;}
   if(e.kind==='contact'&&e.targetId===0&&e.hpDamage>0){at('firstDamageTaken');damage.taken+=e.hpDamage;}
   if(e.kind==='elementDamage'&&e.sourceId===0)damage.element+=e.hpDamage;
   if(e.kind==='signatureDamage'&&e.sourceId===0)damage.signature+=e.hpDamage;
   if(e.kind==='kill')at('firstKill');
   if(e.kind==='skillPurchased')purchases.push({tick:s.tick,skillId:e.skillId,cost:e.cost});
   if(e.kind==='elementSelected')at('elementSelected');
   if(e.kind==='signatureReleased')at('firstSignature');
   if(e.kind==='defeat')at('defeat');
  }
  if(s.availableSkillPoints>0)at('firstPoint');
  if(s.attunementAvailable)at('elementAvailable');
  if(s.creatures.length===0)emptyTicks++;
  tick=s.tick;cursor=next;latest=s;return true;
 }
 function read(){
  if(!id||!valid||!latest)return null;
  return {schemaVersion:1,mode:'p2-gauntlets-review',seed:0,runId:id,tick,cursor,status:latest.status,simulationSeconds:tick*tickSeconds,
   hp:latest.player.hp,xp:latest.xp,level:latest.level,kills:latest.kills,element:latest.element,ownedSkills:latest.skills.filter(x=>x.owned).map(x=>x.id),
   milestones:Object.fromEntries(Object.entries(marks).map(([k,t])=>[k,t===null?null:{tick:t,seconds:t*tickSeconds}])),
   damage:{...damage,total:damage.direct+damage.element+damage.signature},purchases:purchases.map(p=>({...p})),
   noCreatureTicks:emptyTicks,noCreatureFraction:tick?emptyTicks/tick:0};
 }
 reset();return Object.freeze({reset,consume,read});
}
