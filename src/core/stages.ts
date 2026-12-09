import { encounterBand } from './encounters.ts';
import { BOSS_RULES } from './boss-director.ts';
/** Alternate encounter profile, not an authored 3D environment. */
export const STAGES=Object.freeze({
 laboratory:Object.freeze({name:'Research Laboratory',boss:'Professor Blunder',bossAppearAt:BOSS_RULES.appearAt,bossHp:BOSS_RULES.hp,pacing:1,threat:1,specialShift:0}),
 containment:Object.freeze({name:'Containment Wing',boss:'Containment Overseer',bossAppearAt:420,bossHp:540,pacing:.85,threat:1.1,specialShift:30})
});
export type StageId=keyof typeof STAGES;
export function isStageId(id:unknown):id is StageId{return id==='laboratory'||id==='containment';}
export function stageRules(id:StageId){if(!isStageId(id))throw new RangeError('Unknown stage');return STAGES[id];}
export function stageEncounter(id:StageId,elapsed:number){
 const s=stageRules(id),base=encounterBand(elapsed+s.specialShift);
 return {...base,interval:base.interval*s.pacing,threat:Math.floor(base.threat*s.threat)};
}
