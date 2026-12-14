import {BRIDGEBOUND_SKILLS} from './bridgebound.ts';
import {weaponSpec,type WeaponId} from './bridgebound-weapon-roster.ts';
export * from './bridgebound-weapon-roster.ts';

// Skill graphs remain proposals for non-gauntlets. Runtime weapon selection does not grant draft skills.
export type SkillBranch='technique'|'mastery'|'element';
export type SkillEffect='followup'|'guard'|'counter'|'signature'|'cleave'|'tempo'|'bleed'|'poise'|'spacing'|'pierce';
export type SkillNode=Readonly<{id:string;branch:SkillBranch;cost:number;requires:readonly string[];effect:SkillEffect;level:number;requiresElement:boolean;status:'implemented'|'draft'}>;
const node=(id:string,branch:SkillBranch,effect:SkillEffect,requires:readonly string[]=[],cost=1,level=1,requiresElement=false,status:SkillNode['status']='draft'):SkillNode=>Object.freeze({id,branch,effect,requires:Object.freeze([...requires]),cost,level,requiresElement,status});
const draftTree=(tech:string,techEffect:SkillEffect,master:string,masterEffect:SkillEffect,advanced:string,advancedEffect:SkillEffect,signature:string):readonly SkillNode[]=>Object.freeze([
 node(tech,'technique',techEffect),node(master,'mastery',masterEffect),node(advanced,'mastery',advancedEffect,[master]),node(signature,'element','signature',[],2,5,true)
]);
export const BRIDGEBOUND_WEAPON_SKILLS=Object.freeze({
 warGauntlets:Object.freeze([
 node('doubleStrike','technique','followup',[],BRIDGEBOUND_SKILLS.doubleStrike.cost,1,false,'implemented'),
 node('ironGuard','mastery','guard',[],BRIDGEBOUND_SKILLS.ironGuard.cost,1,false,'implemented'),
 node('counterPunch','mastery','counter',[BRIDGEBOUND_SKILLS.counterPunch.prerequisite],BRIDGEBOUND_SKILLS.counterPunch.cost,1,false,'implemented'),
 node('resonantImpact','element','signature',[],BRIDGEBOUND_SKILLS.resonantImpact.cost,BRIDGEBOUND_SKILLS.resonantImpact.requiredLevel,true,'implemented')
 ]),
 dualBlades:draftTree('crossCut','cleave','flow','tempo','perfectTempo','tempo','resonantCleave'),
 claws:draftTree('twinRake','followup','predatorStep','tempo','deepWounds','bleed','resonantRend'),
 warhammer:draftTree('overheadCrush','cleave','bracedStance','poise','crushingMomentum','poise','resonantSlam'),
 chainWhip:draftTree('arcLash','cleave','spacing','spacing','hookControl','spacing','resonantSweep'),
 spear:draftTree('doubleThrust','followup','footwork','spacing','brace','guard','resonantThrust')
} satisfies Record<WeaponId,readonly SkillNode[]>);
// Validate a graph before using it for a preview. No draft skill grants gameplay power.
export function validateWeaponSkillGraph(nodes:readonly SkillNode[]):void {
 const index=new Map<string,SkillNode>();
 for(const n of nodes){
  if(!/^[a-z][a-zA-Z0-9]*$/.test(n.id)||index.has(n.id)||!Number.isSafeInteger(n.cost)||n.cost<1||!Number.isSafeInteger(n.level)||n.level<1)throw new RangeError('Invalid skill node');
  if(!['technique','mastery','element'].includes(n.branch)||!['followup','guard','counter','signature','cleave','tempo','bleed','poise','spacing','pierce'].includes(n.effect)||!['implemented','draft'].includes(n.status)||typeof n.requiresElement!=='boolean')throw new RangeError('Invalid skill metadata');
  if(new Set(n.requires).size!==n.requires.length)throw new RangeError('Duplicate prerequisite');
  index.set(n.id,n);
 }
 const visiting=new Set<string>(),done=new Set<string>();
 const visit=(id:string)=>{
  if(visiting.has(id))throw new RangeError('Skill dependency cycle');
  if(done.has(id))return;
  const n=index.get(id);if(!n)throw new RangeError('Unknown prerequisite');
  visiting.add(id);for(const p of n.requires)visit(p);visiting.delete(id);done.add(id);
 };
 for(const id of index.keys())visit(id);
}
export function previewSkillAvailability(id:WeaponId,owned:readonly string[],points:number,level:number,attuned:boolean){
 const graph=BRIDGEBOUND_WEAPON_SKILLS[weaponSpec(id).id],index=new Map(graph.map(n=>[n.id,n])),set=new Set(owned);
 if(set.size!==owned.length||!Number.isSafeInteger(points)||points<0||!Number.isSafeInteger(level)||level<1||typeof attuned!=='boolean')throw new RangeError('Invalid skill preview context');
 for(const key of set){const n=index.get(key);if(!n||n.requires.some(p=>!set.has(p))||level<n.level||(n.requiresElement&&!attuned))throw new RangeError('Invalid owned skill preview');}
 return graph.map(n=>Object.freeze({...n,owned:set.has(n.id),eligible:!set.has(n.id)&&points>=n.cost&&level>=n.level&&(!n.requiresElement||attuned)&&n.requires.every(p=>set.has(p)),runtimeImplemented:n.status==='implemented'}));
}
