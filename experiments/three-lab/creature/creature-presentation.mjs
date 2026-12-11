import {handFloorClearance} from './animation/hand-floor-clearance.mjs';
import {playerAttackPose} from './player-attack-pose.mjs';
import {sampleAnimationDirector} from './animation/director.mjs';
import {DIRECT_MUTATION_IDS} from './animation/direct-mutations.mjs';
import {sampleOrganMotion} from './animation/organ-motion.mjs';
import {sampleMutationGrowth,applyMutationGrowth} from './animation/mutation-growth.mjs';
import {sampleLocalGrowth} from './animation/local-growth.mjs';
import {samplePilotImpactLinks} from './animation/pilot-impact-links.mjs';
import {sampleHeroCounterpose,applyHeroCounterpose} from './animation/hero-counterpose.mjs';
import {sampleHeroWeightTransfer,applyHeroWeightTransfer} from './animation/hero-weight-transfer.mjs';
import {sampleFusionResponse} from './animation/fusion-response.mjs';
import {sampleEvolutionResponse,applyEvolutionBody} from './animation/evolution-response.mjs';
import {sampleCombatStyle,applyCombatStyle} from './animation/combat-styles.mjs';
import {sampleChitinResponse,applyChitinBody} from './animation/chitin-response.mjs';
import {playerDeathPose,deathArmPose} from './player-death-pose.mjs';
import {fusionPose} from './fusion-pose.mjs';
import {blendDeathEntry} from './combat-transition.mjs';
import {sampleMutationAttachments} from './mutation-attachment.mjs';
import {secondaryMotion,applyPlayerSecondary,sampleElasticSecondary,directTissueTarget} from './secondary-motion.mjs';
import {clearAttachedGland} from './organ-clearance.mjs';
import {sampleTerminalPose} from './run-combat-details.mjs';
import {sampleAcidMorph} from './ecosystem-appearance.mjs';
// G03.B6 — unified render-only composition and object-space skin tint.
export {handFloorClearance} from './animation/hand-floor-clearance.mjs';

export function samplePlayerPresentation(previous,input={}){
 const {progression={},cues:legacyCues={},reduced=false,defeated=false,reset=false}=input;
 const old=reset?null:previous;
 const terminal=sampleTerminalPose(old?.terminal,{phase:input.runPhase,outcome:input.runOutcome,dt:input.dt,reduced,defeated,reset});
 const quiet=defeated||['settlement','victory','abandoned','defeat'].includes(input.runPhase);
 const heading=defeated&&old?.death?.active?old.heading:Number.isFinite(input.heading)?input.heading:0;
 // Opt-in authoritative snapshots. The G07 caller remains on its unchanged legacy path.
 const director=input.animation?sampleAnimationDirector(old?.director,{time:input.time,heading,progression,gait:input.gait,bounce:input.bounce,gaitRoll:input.gaitRoll,runPhase:input.runPhase,runOutcome:input.runOutcome,reduced,defeated,reset,attacks:input.animation.attacks,hit:input.animation.hit,paused:input.animation.paused,heroLocomotion:input.animation.heroLocomotion===true,directionalImpact:input.animation.directionalImpact===true}):null;
 const cues=director?director.pose.cues:legacyCues;
 const pilotLinks=director&&input.animation.pilotImpactLinks?samplePilotImpactLinks(old?.pilotLinks,{
  ...input.animation.pilotImpactLinks,attacks:input.animation.attacks,time:input.time,enabled:true,reset,
  quiet,reduced,paused:!!input.animation.paused}):null;
 const organMotion=director?sampleOrganMotion(old?.organMotion,{time:input.time,progression,cues,paused:input.animation.paused,neutral:reduced||quiet,reset}):null;
 // Existing practice-gated director route observes committed core progression only.
 // Receipt-backed pilot replaces the old inferred whole-body acknowledgment.
 const receiptPilot=input.animation?.localGrowth===true&&input.animation.mutationReceipts!==undefined;
 const growth=director&&!receiptPilot?sampleMutationGrowth(old?.growth,{time:input.time,progression,reduced,quiet,reset}):null;
 const localGrowth=director&&input.animation?.localGrowth===true?sampleLocalGrowth(old?.localGrowth,{time:input.time,progression,enabled:true,reduced,quiet,reset,mutationReceipts:input.animation.mutationReceipts,anatomicalTransition:input.animation.anatomicalTransition===true}):null;
 // Separate opt-in: receipt-only A1 hosts need not enable continuous B1 snapshots.
 const fusionResponse=input.fusionResponse?sampleFusionResponse(old?.fusionResponse,{time:input.time,heading,progression,runPhase:input.runPhase,reduced,defeated,reset,receipts:input.fusionResponse.receipts,kineticCharge:input.fusionResponse.kineticCharge,shield:input.fusionResponse.shield,maxShield:input.fusionResponse.maxShield}):null;
 const evolutionResponse=input.evolutionResponse?sampleEvolutionResponse(old?.evolutionResponse,{time:input.time,heading,progression,runPhase:input.runPhase,reduced,defeated,reset,receipts:input.evolutionResponse.receipts,shield:input.evolutionResponse.shield,maxShield:input.evolutionResponse.maxShield,homeostasisRecovery:input.evolutionResponse.homeostasisRecovery,paused:!!(input.animation?.paused||input.evolutionResponse.paused)}):null;
 const chitinResponse=input.chitinResponse?sampleChitinResponse(old?.chitinResponse,{time:input.time,progression,reduced,defeated,reset,runPhase:input.runPhase,paused:!!(input.animation?.paused||input.chitinResponse.paused),choreography:input.animation?.directChoreography===true,receipts:input.chitinResponse.receipts}):null;
 let attack=playerAttackPose(progression,cues,heading,reduced,quiet,fusionResponse?.pose);
 const finalGlandClearance=!!director&&attack.gland.visible&&attack.gland.attachment==='dominant-hand';
 const death=playerDeathPose(old?.death?.state,{defeated,dt:input.dt,reduced,heading,fatalImpact:input.fatalImpact,reset});
 // A frozen simulation clock must not strand a fused organ mid-morph after defeat.
 const fusion=fusionPose(old?.fusion,{time:input.time,shock:attack.gut.acid?0:progression.shock,charge:attack.shockCharge,release:attack.shockRelease,reduced:reduced||quiet,reset});
 const bounce=Number.isFinite(input.bounce)?input.bounce:0;
 const gaitRoll=Number.isFinite(input.gaitRoll)?input.gaitRoll:0;
 const hitTilt=Number.isFinite(input.hitTilt)?input.hitTilt:0;
 let body=death.active?{y:death.bodyY,pitch:death.pitch,roll:death.roll,scale:death.bodyScale.slice()}:
 {y:(director?director.pose.body.y:reduced||quiet?0:bounce)+attack.body.y,pitch:(director?.pose.body.pitch??0)+attack.body.pitch,roll:(director?director.pose.body.roll:reduced||quiet?0:gaitRoll+hitTilt)+attack.body.roll,scale:[1,1,1]};
 let arms=attack.arms.map((arm,i)=>death.active?deathArmPose(arm,death,i===0?-1:1):arm);
 // Mask secondary recoil by installed weapon ranks; never revive stale source cues.
 const rawSecondary=secondaryMotion({time:input.time,id:input.id,gait:input.gait,reduced,defeated:quiet,cues:{
  spitRelease:attack.gland.attachment==='body'&&attack.gland.visible?cues.spitRelease:0,
  slapReach:progression.handshake>0||progression.slappy>0||(!attack.gut.acid&&progression.slobber>0)?cues.slapReach:0,
  bubbleRelease:attack.gut.visible?cues.bubbleRelease:0,
  electricRelease:attack.antenna.visible&&!fusion.fused?cues.electricRelease:0
 }});
 // Only opted-in G08 presentation gets elastic secondary recovery.
 const signature=['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone','membrane',...DIRECT_MUTATION_IDS].map(k=>progression[k]??0).join(':');
 const tissue=director||chitinResponse?directTissueTarget(rawSecondary,{progression,cues:director?.pose.cues??{},chitinWeight:chitinResponse?.pose.weight,neutral:reduced||quiet}):rawSecondary;
 const elastic=director||fusionResponse||evolutionResponse||chitinResponse?sampleElasticSecondary(old?.elastic,{time:input.time,target:tissue,signature,neutral:reduced||quiet,reset}):null;
 const secondary=elastic?.motion??rawSecondary;
 if(!death.active){const result=applyPlayerSecondary(attack,arms,secondary);attack=result.attack;arms=result.arms;}
 // Authored additive style layer only for the authoritative director path.
 let combatStyle=director?sampleCombatStyle(director.pose.attacks,director.pose.heading,reduced||quiet,evolutionResponse?.pose,{directChoreography:input.animation?.directChoreography===true}):null;
 if(combatStyle&&!reduced&&!quiet&&!death.active){
  const styled=applyCombatStyle(attack,body,arms,combatStyle);
  attack=styled.attack;body=styled.body;arms=finalGlandClearance?styled.arms:styled.arms.map(a=>handFloorClearance(a,body).arm);
  if(!finalGlandClearance)arms=clearAttachedGland(arms,attack,body);
 }
 const heroWeightTransfer=director&&input.animation?.heroWeightTransfer===true?sampleHeroWeightTransfer({
  time:input.time,progression,attacks:director.pose.attacks,heading:director.pose.heading,
  moving:director.pose.moving,chitinWeight:chitinResponse?.pose.weight,neutral:reduced||quiet||death.active
 }):null;
 if(heroWeightTransfer?.load&&combatStyle){
  const grounded=applyHeroWeightTransfer(body,combatStyle,heroWeightTransfer);
  body=grounded.body;combatStyle=grounded.style;
  if(!finalGlandClearance)arms=clearAttachedGland(arms.map(a=>handFloorClearance(a,body).arm),attack,body);
 }
 // A2 receipt accents affect the torso only; no duplicate attacking limbs.
 if(evolutionResponse&&!reduced&&!quiet&&!death.active&&Object.values(evolutionResponse.pose.body).some(v=>v!==0)){
  body=applyEvolutionBody(body,evolutionResponse.pose);
  if(!finalGlandClearance)arms=arms.map(a=>handFloorClearance(a,body).arm);
  if(!finalGlandClearance)arms=clearAttachedGland(arms,attack,body);
 }
 if(chitinResponse?.pose.weight>0&&!reduced&&!quiet&&!death.active){
  body=applyChitinBody(body,chitinResponse.pose);
  if(!finalGlandClearance)arms=clearAttachedGland(arms.map(a=>handFloorClearance(a,body).arm),attack,body);
 }
 if(growth?.weight>0&&!death.active){
  body=applyMutationGrowth(body,growth.weight);
  if(!finalGlandClearance)arms=arms.map(a=>handFloorClearance(a,body).arm);
  if(!finalGlandClearance)arms=clearAttachedGland(arms,attack,body);
 }
 // Independently gated support-arm choreography; run before final attachment clearance.
 const heroCounterpose=director&&input.animation?.heroCounterpose===true?sampleHeroCounterpose({
  time:input.time,progression,attacks:director.pose.attacks,heading:director.pose.heading,
  moving:director.pose.moving,chitinWeight:chitinResponse?.pose.weight,neutral:reduced||quiet||death.active
 }):null;
 if(heroCounterpose?.load){
  arms=applyHeroCounterpose(arms,heroCounterpose);
  if(!finalGlandClearance)arms=[handFloorClearance(arms[0],body).arm,arms[1]];
 }
 // Capture the last visible living pose once. Do not revive attack cues during the blend.
 const entry=death.active&&!reduced&&!death.done?(old?.death?.active?old.entry:old?.lastVisual):null;
 if(entry){const blended=blendDeathEntry(entry,body,arms,death.state.elapsed);body=blended.body;arms=blended.arms;}
 if(terminal.active&&!death.active){
  body={y:terminal.bodyY,pitch:terminal.pitch,roll:terminal.roll,scale:[1,1,1]};
  arms=arms.map((a,i)=>{const side=i?1:-1;return {...a,middle:[a.middle[0]+side*terminal.armSpread*.5,a.middle[1]+terminal.armLift*.5,a.middle[2]],end:[a.end[0]+side*terminal.armSpread,a.end[1]+terminal.armLift,a.end[2]],tension:0};});
 }
 if(death.active&&!finalGlandClearance){arms=arms.map(arm=>handFloorClearance(arm,body).arm);if(!finalGlandClearance)arms=clearAttachedGland(arms,attack,body);}
 // Morph and tethers follow the final visible arm pose, after death blending and hand clearance.
 const attachment=sampleMutationAttachments(old?.attachment,{time:input.time,attack,arms,fusion,reduced,defeated:quiet,reset,...(director?{slobberRank:progression.slobber??0,glandRankScale:secondary.gland.map(v=>v*(combatStyle?.gland??1)),...(finalGlandClearance?{body,smoothHandRadius:!death.active&&attack.arms[1].handRadius===4+progression.slobber*1.2}: {})}:{})});
 if(attachment.arms)arms=attachment.arms;
 const glandPosition=attachment.glandPosition;
 attack.gland.scale=attachment.glandScale;
 const acidMorph=sampleAcidMorph(old?.acidMorph,{attack,glandPosition,time:input.time,reduced,quiet,reset});
 attack.gut.scale=acidMorph.gutScale;
 return {state:{...(pilotLinks?.state?{pilotLinks:pilotLinks.state}:{}),...(localGrowth?.state?{localGrowth:localGrowth.state}:{}),...(growth?.state?{growth:growth.state}:{}),...(elastic?{elastic:elastic.state}:{}),...(director?{director:director.state}:{}),...(organMotion?.state?{organMotion:organMotion.state}:{}),...(fusionResponse?{fusionResponse:fusionResponse.state}:{}),...(evolutionResponse?{evolutionResponse:evolutionResponse.state}:{}),...(chitinResponse?{chitinResponse:chitinResponse.state}:{}),death:{state:death.state,active:death.active},fusion:fusion.state,attachment:attachment.state,terminal:terminal.state,acidMorph:acidMorph.state,heading,entry:death.active&&death.state.elapsed<.16?entry:null,lastVisual:death.active?null:{body,arms}},...(director?{animation:director.pose,combatStyle,...(growth?.state?{mutationGrowth:{weight:growth.weight,changed:growth.changed}}:{})}:{}),...(heroWeightTransfer?{heroWeightTransfer}:{}),...(heroCounterpose?{heroCounterpose}:{}),...(pilotLinks?.links?{pilotImpactLinks:pilotLinks.links}:{}),...(organMotion?.state?{organMotion:organMotion.organs}:{}),...(localGrowth?.state?{localGrowth:localGrowth.organs}:{}),...(fusionResponse?{fusionResponse:fusionResponse.pose}:{}),...(evolutionResponse?{evolutionResponse:evolutionResponse.pose}:{}),...(chitinResponse?{chitinResponse:chitinResponse.pose}:{}),heading,attack,death,fusion,body,arms,glandPosition,attachment,secondary,terminal,acidMorph};
}

export function creatureSurfaceTint(x,y,z,kind='enemy'){
 // Object-space deterministic mottling, no UV seam, external texture or per-frame noise.
 const clamp=v=>Math.max(0,Math.min(1,v));
 const seed={player:1,enemy:2,biter:3,intern:4,reject:5,professor:6,swarm:7,armored:8,toxic:9,support:10}[kind]||2;
 if(![x,y,z].every(Number.isFinite))return [1,1,1];
 const low=Math.sin(5*x+3*y+seed)*Math.cos(5*z-2*y-seed);
 const high=Math.sin(13*x-7*z+4*y+seed)*Math.sin(9*y+5*z);
 const ridge=Math.pow(.5+.5*Math.sin(8*y+3*x-2*z+seed),8);
 const shade=.91+.065*low+.025*high-.09*ridge;
 const belly=clamp((-y+.3)*.7)*clamp((z+.4)*.65);
 return [clamp(shade+.035*belly),clamp(shade+.055*belly),clamp(shade-.035*belly)];
}
