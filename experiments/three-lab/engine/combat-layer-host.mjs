// D39: only ordinary enemy clean-base body ownership is currently established.
// Player director has embedded hit angles; never feed that body to this adapter.
import {sampleCombatLayering,applyCombatLayering} from '../creature/animation/combat-layering.mjs';
export function layerReviewEnabled(params,contactReview){return contactReview===true&&params.get('combatLayering')==='1';}
export function resetEnemyLayer(actor){actor.layerState=null;actor.layerEvidence=null;}
export function sampleEnemyLayer(actor,input,base,legacyRoll=0){
 if(input.enabled!==true||input.actorId<0||actor.kind==='player'||actor.visualKind!=='enemy'||input.ordinary!==true){resetEnemyLayer(actor);return null;}
 const layer=sampleCombatLayering(actor.layerState??null,input);actor.layerState=layer.state;
 // Existing translation/compression/flash are outside this body.
 const fallback=layer.angularMode==='replace'?0:(Number.isFinite(legacyRoll)?legacyRoll:0);
 const clean=applyCombatLayering(base,layer,{enabled:true,baseExcludesImpact:true});
 const body={...clean,roll:clean.roll+fallback};
 actor.layerEvidence={impactId:layer.impactId,contactId:layer.contactId,angularMode:layer.angularMode,accent:layer.accent,moving:layer.moving,settling:layer.settling,base:[base.y,base.pitch,base.roll],legacyRollApplied:fallback,applied:[body.y,body.pitch,body.roll]};
 return {body,accent:layer.accent};
}
