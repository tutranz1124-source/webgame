// G03.B18–B20: read-only terminal, contact and boss presentation contracts.
import {bossFormWeight} from './animation/boss-accent.mjs';
export function sampleTerminalPose(previous,input={}){
 const {outcome,phase,reduced=false,reset=false}=input;
 // Only immutable victory receipt authorizes celebration, never boss HP or settlement alone.
 const won=outcome==='victory'&&phase==='victory'&&!input.defeated;
 const old=reset?null:previous;
 const neutral={active:false,done:false,progress:0,bodyY:0,pitch:0,roll:0,armLift:0,armSpread:0,eyeOpen:1};
 if(!won)return {...neutral,state:null};
 const dt=Number.isFinite(input.dt)?Math.max(0,Math.min(.1,input.dt)):0;
 const elapsed=reduced?1.2:old?.active?Math.min(1.2,old.elapsed+dt):0;
 const u=elapsed/1.2,s=u===1?0:Math.sin(Math.PI*u),k=u*u*(3-2*u);
 return {active:true,done:u>=1,progress:u,state:{active:true,elapsed},bodyY:reduced?0:1.8*s,pitch:reduced?0:-.09*s,roll:0,armLift:reduced?3:3*k+7*s,armSpread:reduced?2:2*k+3*s,eyeOpen:1};
}

export function sampleSweepContact(sweep,now){
 // Read existing authoritative sweep. Direction is world heading, not projected screen heading.
 if(!sweep||![sweep.born,sweep.angle,sweep.x,sweep.y,now].every(Number.isFinite)||now<sweep.born||now-sweep.born>=.18)return null;
 const age=now-sweep.born,u=Math.max(0,Math.min(1,age/.18));
 return {born:sweep.born,origin:[sweep.x,sweep.y],heading:Math.atan2(Math.cos(sweep.angle),Math.sin(sweep.angle)),age,contactEnvelope:Math.max(0,1-age/.055),sweepProgress:u};
}

export function sampleBossDetails(boss,act={},reduced=false,metamorph=null){
 const active=!!boss&&[1,2,3].includes(boss.tier);
 if(!active)return {active:false,tier:0,cranialScale:1,crestScale:1,eyeOpen:1,tintStrength:0};
 // Locked attack tier, not current HP tier, controls active attack expression.
 const tier=boss.tier,attackTier=[1,2,3].includes(boss.attackTier)?boss.attackTier:[1,2,3].includes(act.attackTier)?act.attackTier:tier;
 const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
 const wind=!reduced&&!act.emerging&&act.phase==='windup'?clamp(act.wind):0;
 const recovery=!reduced&&!act.emerging&&act.phase==='recovery'?clamp(act.recovery):0;
 const weight=bossFormWeight(tier,reduced?null:metamorph);
 return {active:true,tier,cranialScale:1+.045*weight,crestScale:1+.16*weight+.15*wind*(attackTier-1),eyeOpen:1-.22*wind-.08*recovery,tintStrength:.13*weight};
}
