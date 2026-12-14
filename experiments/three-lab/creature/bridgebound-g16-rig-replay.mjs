// C-only diagnostic; actual G16 A and B review pins installed in CI worktree only.
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import * as g16Rules from '../../../src/core/bridgebound-g16.ts';
import {WEAPON_SKILL_TRIAL,weaponSkillRules} from '../../../src/core/bridgebound-weapon-skills.ts';
import {buildRenaissanceSkillVariants} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-renaissance-contract.mjs';
import {sampleArsenalKinematics as arsenal} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-arsenal-kinematics.mjs';
import {sampleBridgeboundGauntletFrame as gauntlet} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {sampleBridgeboundCrawler as crawler} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {sampleBridgeboundIngress as ingress} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
import {grandCrossingSnapshotInput} from '../world/bridgebound-grand-crossing-snapshot.mjs';
import {grandCrossingLayout} from '../world/bridgebound-grand-crossing.mjs';
export function replayGrandCrossingRig({id,seed=0,reduced=false,horizon=18000,earned=false,compareCrawlerCompact=false,profile='grandCrossing',compareContactAlignment=false,compareHammerSideCarry=false,heldoutManual=false,heldoutSurvival=false,compareCrawlerContinuous=false,feelFirstPreview=false,compareFeelFirst=false},visit){
 if(compareFeelFirst&&(!feelFirstPreview||!compareCrawlerContinuous||!['warGauntlets','dualBlades','claws'].includes(id)||compareContactAlignment||compareHammerSideCarry))throw RangeError('Feel First needs exact reference starter paired replay');
 if(compareHammerSideCarry&&(id!=='warhammer'||compareContactAlignment))throw RangeError('Side carry is an exclusive hammer comparison');
 if(heldoutManual&&(!earned||profile!=='grandCrossingHammerTrial'||seed!==1))throw RangeError('Exact held-out seed1 earned manual profile required');
 if(heldoutSurvival&&(!earned||profile!=='grandCrossingHammerTrial'||seed!==7||heldoutManual))throw RangeError('Exact held-out seed7 earned survival profile required');
 if(compareCrawlerContinuous&&(!compareCrawlerCompact||!heldoutManual&&!heldoutSurvival&&!feelFirstPreview))throw RangeError('Continuous comparison requires paired held-out gait replay');
 if(feelFirstPreview&&(!earned||!['grandCrossingHammerTrial','g17OpenCrossing'].includes(profile)||heldoutManual||heldoutSurvival))throw RangeError('Invalid Feel First preview');
 // Rank-one art diagnostic: no purchases, forced HP/XP or guardian.
 if(!['grandCrossing','grandCrossingHammerTrial','g17OpenCrossing'].includes(profile)||profile!=='grandCrossing'&&typeof g16Rules.g16WeaponSkillRules!=='function')throw RangeError('Unsupported exact G16 profile');
 const ruleFactory=profile!=='grandCrossing'?(id,owned,opening,choice)=>g16Rules.g16WeaponSkillRules(id,owned,opening,choice,profile):weaponSkillRules;
 const g=id==='warGauntlets',runId='c-g16-'+id+'-'+seed+(earned?'-earned':'');
 const run=earned?new BridgeboundRun(runId,seed,'breach','riposte','viabilityTrial','momentumTrial','none',id,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',profile,heldoutManual?'manual':heldoutSurvival?'survival':'balanced'):new BridgeboundRun(runId,seed,'steady','classic','baseline','baseline','none',id,'none','baseline','none',profile,'balanced');
 const variants=earned&&!g?buildRenaissanceSkillVariants({weaponId:id,catalog:WEAPON_SKILL_TRIAL,ruleFactory,opening:'midgameTrial',specializationProfile:'specializationTrial'}):null;
 if(earned&&!g&&!variants?.length)throw Error('Missing historical legal variants');
 const start=run.snapshot(),world=grandCrossingSnapshotInput(start),layout=grandCrossingLayout(world.bounds,world.anchors,{style:world.style??'grandCrossing'}),anchors=bridgeboundWarriorAnchors();
 if(layout.area!==(profile==='g17OpenCrossing'?151200:96000))throw Error('Actual G16 arena required');
 let previous=null,feelPrevious=null,alignedPrevious=null,rx=null,enemies=new Map(),compactEnemies=new Map(),prior=start;
 for(let i=0;i<horizon;i++){
  let input=i<240?{autoEngage:false,movement:{x:Math.cos(Math.floor(i/60)*Math.PI/2),y:Math.sin(Math.floor(i/60)*Math.PI/2)}}:{autoEngage:true};
  if(earned){const skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>prior.skills.some(s=>s.id===k&&s.available)):prior.weaponSkills?.find(s=>s.available)?.id;
   input={autoEngage:true,...(skill?(g?{purchase:{runId,skillId:skill}}:{weaponPurchase:{runId,skillId:skill}}):{}),...(g&&prior.attunementAvailable?{attune:{runId,element:'fire'}}:{}),...(prior.weaponSpecialization?.available?{specialize:{runId,specialization:'resolve'}}:{})};}
  if(heldoutManual||heldoutSurvival){const moving=i%600<120,angle=(Math.floor(i/600)%4)*Math.PI/2;input.autoEngage=!moving;if(moving)input.movement={x:Math.cos(angle),y:Math.sin(angle)};const offer=prior.g16.blessings.offer;if(heldoutManual&&offer&&offer.sequence%2===1)input.blessing={runId,sequence:offer.sequence,choice:prior.player.hp<=65?'vitality':'fortitude'};}
  if(feelFirstPreview&&i<240){const angle=[0,Math.PI/2,Math.PI,Math.PI*1.5][Math.floor(i/60)];input.autoEngage=false;input.movement={x:Math.cos(angle),y:Math.sin(angle)};}
  const events=run.step(input),snapshot=run.snapshot(),r=reactions(rx,snapshot,events);
  if(!r||r.gap)throw Error('Incomplete actual receipts');rx=r.state;
  if(snapshot.status!=='running')return {snapshot,events};
  const args={snapshot,roster,rules,joints,anchors,reactionState:rx,reduced,renaissanceMotion:true};
  const q=id==='warGauntlets'?gauntlet(previous,{...args,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,guardedGait:true}):arsenal(previous,earned?{...args,skillChoreography:true,g16SkillVariants:variants}:args);
  if(!q)throw Error('Rejected hero pose '+id+' '+snapshot.tick);previous=q.state;
  const frame=id==='warGauntlets'?{...q.frame,weaponId:id,root:[snapshot.player.position.x,0,snapshot.player.position.y]}:q.frame;
  let aligned=null,authored=null;
  if(compareFeelFirst){const alt=id==='warGauntlets'?gauntlet(feelPrevious,{...args,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,guardedGait:true,feelFirst:true}):arsenal(feelPrevious,{...args,skillChoreography:true,g16SkillVariants:variants,feelFirst:true});if(!alt||alt.state.feelFirst!==true)throw Error('Rejected authored hero '+id+' '+snapshot.tick);feelPrevious=alt.state;authored=id==='warGauntlets'?{...alt.frame,weaponId:id,root:[snapshot.player.position.x,0,snapshot.player.position.y]}:alt.frame;}
  if(compareContactAlignment){if(!['warhammer','spear'].includes(id))throw RangeError('Unsupported paired contact weapon');const alt=arsenal(alignedPrevious,{...args,...(earned?{skillChoreography:true,g16SkillVariants:variants}:{}),renaissanceContactAlignment:true});if(!alt||alt.state.renaissanceContactAlignment!==true)throw Error('Rejected exact alignment candidate');alignedPrevious=alt.state;aligned=alt.frame;}
  if(compareHammerSideCarry){const alt=arsenal(alignedPrevious,{...args,...(earned?{skillChoreography:true,g16SkillVariants:variants}:{}),renaissanceHammerSideCarry:true});if(!alt||alt.state.renaissanceHammerSideCarry!==true)throw Error('Rejected exact hammer side carry');alignedPrevious=alt.state;aligned=alt.frame;}
  const actors=[],next=new Map(),compactNext=new Map();
  for(const a of snapshot.creatures.filter(a=>a.species==='abyssCrawler')){
   if(a.state==='queued')continue;
   if(a.state==='active'){
    const p=crawler(enemies.get(a.id),{snapshot,actorId:a.id,rules,reactionState:rx,reduced,renaissanceMotion:true,...(compareCrawlerContinuous?{renaissanceCrawlerCompactGait:true}:{}) ,...(compareFeelFirst?{renaissanceCrawlerContinuousGait:true}:{})});
    if(!p)throw Error('Rejected active crawler '+a.id+' '+snapshot.tick);next.set(a.id,p.state);let compact=null;
    if(compareCrawlerCompact){const alt=crawler(compactEnemies.get(a.id),{snapshot,actorId:a.id,rules,reactionState:rx,reduced,renaissanceMotion:true,renaissanceCrawlerCompactGait:true,...(compareCrawlerContinuous?{renaissanceCrawlerContinuousGait:true}:{}) ,...(compareFeelFirst?{feelFirst:true}:{})});if(!alt||compareCrawlerContinuous&&alt.state.renaissanceCrawlerContinuousGait!==true)throw Error('Rejected compact crawler '+a.id+' '+snapshot.tick);compactNext.set(a.id,alt.state);compact=alt.frame;}
    actors.push({actor:a,frame:p.frame,compact,...(heldoutManual||heldoutSurvival?{feet:p.state.feet.feet,compactFeet:compactNext.get(a.id)?.feet.feet}: {})});
   }else{
    const entry=layout.entries.find(e=>e.index===a.anchor),p=ingress(snapshot,a.id,entry,{reduced});
    if(!p)throw Error('Rejected ingress '+a.id+' '+snapshot.tick);actors.push({actor:a,frame:p});
   }
  }
  enemies=next;compactEnemies=compactNext;
  if(visit({snapshot,events,frame,aligned,authored,actors,layout,prior})===false)return {snapshot,events};
  prior=snapshot;
 }
 return {snapshot:run.snapshot(),events:[]};
}
