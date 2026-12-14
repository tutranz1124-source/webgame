// C-only diagnostic; actual G16 A and B review pins installed in CI worktree only.
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {sampleArsenalKinematics as arsenal} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-arsenal-kinematics.mjs';
import {sampleBridgeboundGauntletFrame as gauntlet} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {sampleBridgeboundCrawler as crawler} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {sampleBridgeboundIngress as ingress} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
import {grandCrossingSnapshotInput} from '../world/bridgebound-grand-crossing-snapshot.mjs';
import {grandCrossingLayout} from '../world/bridgebound-grand-crossing.mjs';
export function replayGrandCrossingRig({id,seed=0,reduced=false,horizon=18000},visit){
 // Rank-one art diagnostic: no purchases, forced HP/XP or guardian.
 const run=new BridgeboundRun('c-g16-'+id+'-'+seed,seed,'steady','classic','baseline','baseline','none',id,'none','baseline','none','grandCrossing','balanced');
 const start=run.snapshot(),world=grandCrossingSnapshotInput(start),layout=grandCrossingLayout(world.bounds,world.anchors),anchors=bridgeboundWarriorAnchors();
 if(layout.area!==96000)throw Error('Actual G16 arena required');
 let previous=null,rx=null,enemies=new Map(),prior=start;
 for(let i=0;i<horizon;i++){
  const input=i<240?{autoEngage:false,movement:{x:Math.cos(Math.floor(i/60)*Math.PI/2),y:Math.sin(Math.floor(i/60)*Math.PI/2)}}:{autoEngage:true};
  const events=run.step(input),snapshot=run.snapshot(),r=reactions(rx,snapshot,events);
  if(!r||r.gap)throw Error('Incomplete actual receipts');rx=r.state;
  if(snapshot.status!=='running')return {snapshot,events};
  const args={snapshot,roster,rules,joints,anchors,reactionState:rx,reduced,renaissanceMotion:true};
  const q=id==='warGauntlets'?gauntlet(previous,{...args,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,guardedGait:true}):arsenal(previous,args);
  if(!q)throw Error('Rejected hero pose '+id+' '+snapshot.tick);previous=q.state;
  const frame=id==='warGauntlets'?{...q.frame,weaponId:id,root:[snapshot.player.position.x,0,snapshot.player.position.y]}:q.frame;
  const actors=[],next=new Map();
  for(const a of snapshot.creatures.filter(a=>a.species==='abyssCrawler')){
   if(a.state==='queued')continue;
   if(a.state==='active'){
    const p=crawler(enemies.get(a.id),{snapshot,actorId:a.id,rules,reactionState:rx,reduced,renaissanceMotion:true});
    if(!p)throw Error('Rejected active crawler '+a.id+' '+snapshot.tick);next.set(a.id,p.state);actors.push({actor:a,frame:p.frame});
   }else{
    const entry=layout.entries.find(e=>e.index===a.anchor),p=ingress(snapshot,a.id,entry,{reduced});
    if(!p)throw Error('Rejected ingress '+a.id+' '+snapshot.tick);actors.push({actor:a,frame:p});
   }
  }
  enemies=next;
  if(visit({snapshot,events,frame,actors,layout,prior})===false)return {snapshot,events};
  prior=snapshot;
 }
 return {snapshot:run.snapshot(),events:[]};
}
