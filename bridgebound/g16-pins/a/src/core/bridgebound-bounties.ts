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
 | {kind:'bountyCompleted';id:BountyId;tier:number;gold:number;materials:number};
type Track={tier:number;progress:number};
const fresh=():Record<BountyId,Track>=>({hunt:{tier:0,progress:0},siege:{tier:0,progress:0},expedition:{tier:0,progress:0},frenzy:{tier:0,progress:0},vanguard:{tier:0,progress:0},relic:{tier:0,progress:0}});
export function bountyGoal(id:BountyId,tier:number){return id==='hunt'?25+Math.min(75,tier*5):id==='frenzy'?15+Math.min(45,tier*5):id==='vanguard'?30+Math.min(90,tier*6):id==='relic'?12+Math.min(36,tier*4):id==='siege'?3+Math.min(7,Math.floor(tier/2)):5+Math.min(10,tier);}
export class ExpeditionBounties{
 private active:BountyChoice='none';
 private tracks:Record<BountyId,Track>=fresh();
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
 kill(stage:number,boss:boolean,emit:(e:BountyEvent)=>void,reward:(gold:number,materials:number)=>void){
  this.credit('hunt',stage,emit,reward);this.credit('frenzy',stage,emit,reward);this.credit('vanguard',stage,emit,reward,boss?5:1);this.credit('relic',stage,emit,reward,boss?3:1);if(boss)this.credit('siege',stage,emit,reward);
 }
 clear(stage:number,emit:(e:BountyEvent)=>void,reward:(gold:number,materials:number)=>void){this.credit('expedition',stage,emit,reward);}
 checkpoint(){return {active:this.active,tracks:Object.fromEntries(ids.map(id=>[id,{...this.tracks[id]}]))};}
 restore(value:unknown){
  if(value===undefined)return;
  const s=saveRecord(value,'bounties'),tracks=saveRecord(s.tracks,'bounty tracks'),next=fresh();
  for(const id of ids){
   if(tracks[id]===undefined&&(id==='frenzy'||id==='vanguard'||id==='relic')){next[id]={tier:0,progress:0};continue;}
   const t=saveRecord(tracks[id],id),tier=saveInt(t.tier,0,1000,'bounty tier');
   next[id]={tier,progress:saveInt(t.progress,0,tier===1000?0:bountyGoal(id,tier)-1,'bounty progress')};
  }
  this.active=saveEnum(s.active,['none',...ids] as const);this.tracks=next;
 }
 snapshot(){return {active:this.active,options:ids.map(id=>({id,...BOUNTIES[id],...this.tracks[id],goal:bountyGoal(id,this.tracks[id].tier),complete:this.tracks[id].tier>=1000}))};}
}
