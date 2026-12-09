import { isStageId, type StageId } from './stages.ts';
/** Opt-in rules; default preserves standard gameplay and anchor order. */
export const CHALLENGES=Object.freeze({
 classic:Object.freeze({name:'Classic',shop:true,machine:true}),
 scavenger:Object.freeze({name:'Scavenger',shop:false,machine:true}),
 stable:Object.freeze({name:'Stable Genome',shop:true,machine:false}),
 pure:Object.freeze({name:'Pure Survival',shop:false,machine:false})
});
export type ChallengeId=keyof typeof CHALLENGES;
export type RunOptions=Readonly<{challenge?:ChallengeId;seed?:number;synergies?:boolean;exploders?:boolean;bossLanes?:boolean;splitters?:boolean;tactics?:boolean;stage?:StageId}>;
export type RunRules=Readonly<{challenge:ChallengeId;seed:number;synergies:boolean;exploders:boolean;bossLanes:boolean;splitters:boolean;tactics:boolean;stage:StageId}>;
export function resolveRunRules(options:RunOptions={}):RunRules {
 const {challenge='classic',seed=0,synergies=false,exploders=false,bossLanes=false,splitters=false,tactics=false,stage='laboratory'}=options;
 if(!Object.hasOwn(CHALLENGES,challenge)||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff||typeof synergies!=='boolean'||typeof exploders!=='boolean'||typeof bossLanes!=='boolean'||typeof splitters!=='boolean'||typeof tactics!=='boolean'||!isStageId(stage))throw new RangeError('Invalid run options');
 return Object.freeze({challenge,seed,synergies,exploders,bossLanes,splitters,tactics,stage});
}
/** A seeded permutation of all sixteen spawn anchors. Seed zero is legacy order. */
export function spawnAnchor(index:number,seed:number):number {
 if(seed===0)return index%16;
 let hash=Math.imul(seed^0x9e3779b9,0x85ebca6b);hash^=hash>>>16;
 const stride=((hash>>>4)&14)|1;
 return ((index%16)*stride+(hash&15))%16;
}
