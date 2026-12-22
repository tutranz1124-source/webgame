// G35/G48/G52/G55: opt-in repeatable expedition contracts, based only on authoritative kill/clear receipts.
import {saveRecord,saveInt,saveEnum} from './bridgebound-checkpoint.ts';
export const BOUNTIES={
 hunt:{name:'Hunter Guild',description:'Defeat enemies, including while farming.'},
 siege:{name:'Siege Breaker',description:'Defeat stage bosses.'},
 expedition:{name:'Pathfinder',description:'Clear new frontier stages.'},
 frenzy:{name:'Frenzy Rush',description:'Rapidly defeat enemies for bonus crafting materials.'},
 vanguard:{name:'Vanguard Mastery',description:'Defeat enemies (+1) and bosses (+5) for high gold and material payouts.'},
 relic:{name:'Relic Hunter',description:'Defeat enemies (+1) and bosses (+3) for concentrated crafting material caches.'}
} as const;
export type BountyId=keyof typeof BOUNTIES;
export type BountyChoice=BountyId|'none';
const ids=Object.keys(BOUNTIES) as BountyId[];
export type BountyEvent=
 | {kind:'bountySelected';id:BountyChoice}
 | {kind:'bountyCompleted';id:BountyId;tier:number;gold:number;materials:number}
 | {kind:'contractClaimed';slot:number;contractKind:ContractKind;tier:number;gold:number;materials:number};
export const CONTRACT_KINDS=['kills','bosses','stages','counters','chains','gilded'] as const;
export type ContractKind=typeof CONTRACT_KINDS[number];
type LiveContract={slot:number;kind:ContractKind;tier:number;progress:number};
function mix32(n:number){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;}
function contractMeta(kind:ContractKind,tier:number){
 const goal=kind==='kills'?15+tier*5:kind==='bosses'?1+Math.floor(tier/2):kind==='stages'?2+Math.floor(tier/2):kind==='counters'?3+tier:kind==='chains'?8+tier*3:1+Math.floor(tier/2);
 const gold=(kind==='kills'?55:kind==='bosses'?120:kind==='stages'?95:kind==='counters'?80:kind==='chains'?70:110)+tier*25;
 const materials=(kind==='kills'?6:kind==='bosses'?14:kind==='stages'?10:kind==='counters'?9:kind==='chains'?8:12)+tier*2;
 const name=kind==='kills'?'Skirmish Quota':kind==='bosses'?'Titan Slayer':kind==='stages'?'Bridge Stride':kind==='counters'?'Iron Riposte':kind==='chains'?'Chain Tempo':'Gilded Pursuit';
 const description=kind==='kills'?`Defeat ${goal} enemies`:kind==='bosses'?`Defeat ${goal} boss${goal===1?'':'es'}`:kind==='stages'?`Clear ${goal} new stages`:kind==='counters'?`Land ${goal} timed counters`:kind==='chains'?`Complete ${goal} weapon chains`:`Slay ${goal} gilded crawler${goal===1?'':'s'}`;
 return {goal,gold,materials,name,description};
}
function rollContractKind(seed:number,slot:number,tier:number):ContractKind{
 if(tier===0)return CONTRACT_KINDS[(mix32((seed|0)^0x517cc1b7)+slot)%CONTRACT_KINDS.length]!;
 return CONTRACT_KINDS[mix32((seed|0)^Math.imul(slot+1,0x9e3779b1)^Math.imul(tier,0x85ebca6b))%CONTRACT_KINDS.length]!;
}
function freshContracts(seed:number):LiveContract[]{
 return [0,1,2].map(slot=>({slot,kind:rollContractKind(seed,slot,0),tier:0,progress:0}));
}
type Track={tier:number;progress:number};
const fresh=():Record<BountyId,Track>=>({hunt:{tier:0,progress:0},siege:{tier:0,progress:0},expedition:{tier:0,progress:0},frenzy:{tier:0,progress:0},vanguard:{tier:0,progress:0},relic:{tier:0,progress:0}});
export function bountyGoal(id:BountyId,tier:number){return id==='hunt'?25+Math.min(75,tier*5):id==='frenzy'?15+Math.min(45,tier*5):id==='vanguard'?30+Math.min(90,tier*6):id==='relic'?12+Math.min(36,tier*4):id==='siege'?3+Math.min(7,Math.floor(tier/2)):5+Math.min(10,tier);}
export class ExpeditionBounties{
 private active:BountyChoice='none';
 private tracks:Record<BountyId,Track>=fresh();
 private seed=0;
 private contracts:LiveContract[]=freshContracts(0);
 setSeed(seed:number){this.seed=seed|0;this.contracts=freshContracts(this.seed);}
 choose(id:BountyChoice,emit:(e:BountyEvent)=>void){
  if(id!=='none'&&!Object.hasOwn(BOUNTIES,id)||id===this.active)return;
  this.active=id;emit({kind:'bountySelected',id});
 }
 private credit(id:BountyId,stage:number,emit:(e:BountyEvent)=>void,reward:(gold:number,materials:number)=>void,step=1){
  if(this.active!==id)return;
  const track=this.tracks[id];if(track.tier>=1000)return;
  track.progress+=step;
  const goal=bountyGoal(id,track.tier);
  if(track.progress<goal)return;
  track.progress=0;track.tier++;
  const gold=(id==='hunt'?70:id==='siege'?120:id==='frenzy'?50:id==='vanguard'?140:id==='relic'?45:100)+Math.min(260,stage*(id==='vanguard'?4:3));
  const materials=id==='hunt'?5:id==='siege'?12:id==='frenzy'?10:id==='vanguard'?9:id==='relic'?14:8;
  reward(gold,materials);emit({kind:'bountyCompleted',id,tier:track.tier,gold,materials});
 }
 progressContract(kind:ContractKind,step:number,doubleReward:boolean,stage:number,emit:(e:BountyEvent)=>void,reward:(gold:number,materials:number)=>void){
  for(const c of this.contracts){
   if(c.kind!==kind)continue;
   const meta=contractMeta(c.kind,c.tier);
   c.progress=Math.min(meta.goal,c.progress+step);
   if(doubleReward&&c.progress>=meta.goal)this.claimContract(c.slot,true,stage,emit,reward);
  }
 }
 claimContract(slot:number,doubleReward:boolean,stage:number,emit:(e:BountyEvent)=>void,reward:(gold:number,materials:number)=>void):boolean{
  const c=this.contracts[slot];if(!c||slot<0||slot>2)return false;
  const meta=contractMeta(c.kind,c.tier);
  if(c.progress<meta.goal)return false;
  const mult=doubleReward?2:1;
  const gold=(meta.gold+Math.min(180,stage*2))*mult;
  const materials=meta.materials*mult;
  const claimedTier=c.tier,claimedKind=c.kind;
  reward(gold,materials);
  const nextTier=Math.min(1000,c.tier+1);
  this.contracts[slot]={slot,kind:rollContractKind(this.seed,slot,nextTier),tier:nextTier,progress:0};
  emit({kind:'contractClaimed',slot,contractKind:claimedKind,tier:claimedTier+1,gold,materials});
  return true;
 }
 kill(stage:number,boss:boolean,emit:(e:BountyEvent)=>void,reward:(gold:number,materials:number)=>void){
  this.credit('hunt',stage,emit,reward);this.credit('frenzy',stage,emit,reward);this.credit('vanguard',stage,emit,reward,boss?5:1);this.credit('relic',stage,emit,reward,boss?3:1);if(boss)this.credit('siege',stage,emit,reward);
 }
 clear(stage:number,emit:(e:BountyEvent)=>void,reward:(gold:number,materials:number)=>void){this.credit('expedition',stage,emit,reward);}
 checkpoint(){return {active:this.active,tracks:Object.fromEntries(ids.map(id=>[id,{...this.tracks[id]}])),contracts:this.contracts.map(c=>({...c}))};}
 restore(value:unknown){
  if(value===undefined)return;
  const s=saveRecord(value,'bounties'),tracks=saveRecord(s.tracks,'bounty tracks'),next=fresh();
  for(const id of ids){
   if(tracks[id]===undefined&&(id==='frenzy'||id==='vanguard'||id==='relic')){next[id]={tier:0,progress:0};continue;}
   const t=saveRecord(tracks[id],id),tier=saveInt(t.tier,0,1000,'bounty tier');
   next[id]={tier,progress:saveInt(t.progress,0,tier===1000?0:bountyGoal(id,tier)-1,'bounty progress')};
  }
  this.active=saveEnum(s.active,['none',...ids] as const);this.tracks=next;
  if(s.contracts===undefined){
   this.contracts=freshContracts(this.seed);
  }else{
   if(!Array.isArray(s.contracts)||s.contracts.length!==3)throw new RangeError('Invalid checkpoint contracts');
   this.contracts=s.contracts.map((v,idx)=>{
    const r=saveRecord(v,'contract');
    const kind=saveEnum(r.kind,CONTRACT_KINDS,'contract kind');
    const tier=saveInt(r.tier,0,1000,'contract tier');
    const progress=saveInt(r.progress,0,100000,'contract progress');
    return {slot:idx,kind,tier,progress:Math.min(contractMeta(kind,tier).goal,progress)};
   });
  }
 }
 snapshot(doubleReward=false){
  const mult=doubleReward?2:1;
  return {active:this.active,options:ids.map(id=>({id,...BOUNTIES[id],...this.tracks[id],goal:bountyGoal(id,this.tracks[id].tier),complete:this.tracks[id].tier>=1000})),
   contracts:this.contracts.map(c=>{const meta=contractMeta(c.kind,c.tier);return {id:`c${c.slot}-${c.kind}-${c.tier}`,slot:c.slot,kind:c.kind,tier:c.tier,name:meta.name,description:meta.description,progress:c.progress,goal:meta.goal,gold:meta.gold*mult,materials:meta.materials*mult,ready:c.progress>=meta.goal,doubled:doubleReward};})};
 }
}
