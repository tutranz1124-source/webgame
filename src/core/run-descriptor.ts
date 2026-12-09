import { resolveRunRules, type RunOptions, type RunRules } from './challenges.ts';
import { isDifficultyId, type DifficultyId } from './difficulty.ts';
export const RULESET_VERSION=1;
export type RunDescriptor=Readonly<{version:1;difficulty:DifficultyId;experimentalFusion:boolean;advancedBoss:boolean;rules:RunRules}>;
export function createRunDescriptor(difficulty:DifficultyId='standard',experimentalFusion=false,advancedBoss=false,options:RunOptions={}):RunDescriptor {
 if(!isDifficultyId(difficulty)||typeof experimentalFusion!=='boolean'||typeof advancedBoss!=='boolean')throw new RangeError('Invalid descriptor');
 const rules=resolveRunRules(options);
 if(rules.bossLanes&&!advancedBoss)throw new RangeError('Boss lanes require advanced boss');
 return Object.freeze({version:RULESET_VERSION,difficulty,experimentalFusion,advancedBoss,rules});
}
/** Human-shareable rules, not a complete replay or security token. */
export function encodeRunDescriptor(d:RunDescriptor):string {
 if(d.version!==RULESET_VERSION)throw new RangeError('Unsupported ruleset');
 const r=createRunDescriptor(d.difficulty,d.experimentalFusion,d.advancedBoss,d.rules);
 const mask=Number(r.experimentalFusion)|Number(r.advancedBoss)<<1|Number(r.rules.exploders)<<2|Number(r.rules.synergies)<<3|Number(r.rules.bossLanes)<<4|Number(r.rules.splitters)<<5|Number(r.rules.stage==='containment')<<6|Number(r.rules.tactics)<<7;
 return 'MM1.'+r.difficulty+'.'+r.rules.challenge+'.'+r.rules.seed.toString(16).padStart(8,'0')+'.'+mask.toString(16).padStart(2,'0');
}
export function decodeRunDescriptor(code:unknown):RunDescriptor|null {
 if(typeof code!=='string'||code.length>80)return null;
 const m=/^MM1\.(standard|chaos)\.(classic|scavenger|stable|pure)\.([0-9a-f]{8})\.([0-9a-f]{2})$/.exec(code);
 if(!m||m[0]!==code)return null;
 const mask=parseInt(m[4],16);
 if(mask>255)return null;
 try{return createRunDescriptor(m[1] as DifficultyId,!!(mask&1),!!(mask&2),{challenge:m[2] as RunRules['challenge'],seed:parseInt(m[3],16),exploders:!!(mask&4),synergies:!!(mask&8),bossLanes:!!(mask&16),splitters:!!(mask&32),stage:mask&64?'containment':'laboratory',tactics:!!(mask&128)});}catch{return null;}
}
