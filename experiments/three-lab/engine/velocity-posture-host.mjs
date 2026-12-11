// D38: isolated visual inertia pilot. No movement, gait or gameplay ownership.
import {sampleVelocityPosture} from '../creature/animation/velocity-posture.mjs';
export function velocityReviewEnabled(params,{bridge,profile,biped,arms}={}){
 return bridge===true&&profile===true&&biped===true&&arms===true&&params.get('velocityPosture')==='1';
}
export function sampleLiveVelocity(actor,input){
 const result=sampleVelocityPosture(actor.velocityState??null,{...input,quiet:!!input.quiet||!!input.combatPriority});
 actor.velocityState=result.state;
 actor.velocityEvidence=input.enabled===true?{actorId:input.actorId,sampledAt:input.snapshot?.sampledAt??null,speed:input.snapshot?.speed??null,combatPriority:!!input.combatPriority,...result.pose}:null;
 return result.pose;
}
export function resetLiveVelocity(actor){actor.velocityState=null;actor.velocityEvidence=null;}
