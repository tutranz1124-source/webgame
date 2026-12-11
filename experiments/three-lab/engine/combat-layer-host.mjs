// D39: only ordinary enemy clean-base body ownership is currently established.
// Player director has embedded hit angles; never feed that body to this adapter.
import {sampleCombatLayering,applyCombatLayering} from '../creature/animation/combat-layering.mjs';
export function layerReviewEnabled(params,contactReview){return contactReview===true&&params.get('combatLayering')==='1';}
export function resetEnemyLayer(actor){actor.layerState=null;actor.layerEvidence=null;}
export function sampleEnemyLayer(actor,input,base,legacyRoll=0){
 if(input.enabled!==true||input.actorId<0||actor.kind==='player'||actor.visualKind!=='enemy'||input.ordinary!==true){resetEnemyLayer(actor);return null;}
 const layer=sampleCombatLayering(actor.layerState??null,input);actor.layerState=layer.state;
 // Existing translation/compression/flash are outside this body.
 const clean=layer.angularMode==='replace'?base:{...base,roll:base.roll+(Number.isFinite(legacyRoll)?legacyRoll:0)};
 const body=applyCombatLayering(clean,layer,{enabled:true,baseExcludesImpact:true});
 actor.layerEvidence={impactId:layer.impactId,contactId:layer.contactId,angularMode:layer.angularMode,accent:layer.accent,moving:layer.moving,settling:layer.settling,base:[base.y,base.pitch,base.roll],legacyRollApplied:clean.roll-base.roll,applied:[body.y,body.pitch,body.roll]};
 return {body,accent:layer.accent};
}
