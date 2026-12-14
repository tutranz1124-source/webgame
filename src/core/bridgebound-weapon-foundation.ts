import {BRIDGEBOUND_V1, BRIDGEBOUND_SKILLS} from './bridgebound.ts';

// A28 isolated contract. Only gauntlets are implemented in BridgeboundRun.
// Other entries are executable geometry/timing proposals, NOT selectable runtime weapons.
export type WeaponId='warGauntlets'|'dualBlades'|'claws'|'warhammer'|'chainWhip'|'spear';
export type WeaponSpec=Readonly<{id:WeaponId;name:string;attackId:string;rank:1;reach:number;arcCos:number;damage:number;windup:number;followThrough:number;duration:number;maxTargets:number;status:'implemented'|'draft'}>;
const weapon=(w:WeaponSpec):WeaponSpec=>Object.freeze(w);
export const BRIDGEBOUND_WEAPON_ROSTER=Object.freeze({
 warGauntlets:weapon({...BRIDGEBOUND_V1.weapon,maxTargets:1,status:'implemented'}),
 dualBlades:weapon({id:'dualBlades',name:'Dual Blades',attackId:'bladeCrossCut',rank:1,reach:44,arcCos:0,damage:14,windup:14,followThrough:10,duration:52,maxTargets:2,status:'draft'}),
 claws:weapon({id:'claws',name:'Claws',attackId:'clawRake',rank:1,reach:34,arcCos:0.5,damage:16,windup:12,followThrough:9,duration:44,maxTargets:1,status:'draft'}),
 warhammer:weapon({id:'warhammer',name:'Warhammer',attackId:'hammerCrush',rank:1,reach:48,arcCos:-0.25,damage:32,windup:32,followThrough:18,duration:100,maxTargets:3,status:'draft'}),
 chainWhip:weapon({id:'chainWhip',name:'Chain Whip',attackId:'chainArcLash',rank:1,reach:68,arcCos:0.25,damage:12,windup:24,followThrough:15,duration:78,maxTargets:3,status:'draft'}),
 spear:weapon({id:'spear',name:'Spear',attackId:'spearThrust',rank:1,reach:60,arcCos:0.9,damage:22,windup:20,followThrough:12,duration:70,maxTargets:1,status:'draft'})
} satisfies Record<WeaponId,WeaponSpec>);
export function weaponSpec(id:unknown):WeaponSpec {
 if(typeof id!=='string'||!Object.hasOwn(BRIDGEBOUND_WEAPON_ROSTER,id))throw new RangeError('Unknown bridgebound weapon');
 return BRIDGEBOUND_WEAPON_ROSTER[id as WeaponId];
}
type Point=Readonly<{x:number;y:number}>;
type Candidate=Readonly<{id:number;position:Point;active:boolean;hp:number}>;
const finite=(p:Point)=>Number.isFinite(p.x)&&Number.isFinite(p.y);
export type WeaponCommitment=Readonly<{weaponId:WeaponId;attackId:string;startTick:number;contactTick:number;followThroughEnd:number;endTick:number;heading:Point;origin:Point}>;
export function previewWeaponCommitment(id:WeaponId,startTick:number,origin:Point,heading:Point):WeaponCommitment {
 const w=weaponSpec(id),length=Math.hypot(heading.x,heading.y);
 if(!Number.isSafeInteger(startTick)||startTick<0||startTick>Number.MAX_SAFE_INTEGER-w.duration||!finite(origin)||!finite(heading)||!Number.isFinite(length)||length===0)throw new RangeError('Invalid commitment');
 return Object.freeze({weaponId:id,attackId:w.attackId,startTick,contactTick:startTick+w.windup,followThroughEnd:startTick+w.windup+w.followThrough,endTick:startTick+w.duration,origin:Object.freeze({...origin}),heading:Object.freeze({x:heading.x/length,y:heading.y/length})});
}
// Pure contact preview, no actor mutation, XP, event emission or runtime authority.
// Current origin is passed separately so committed heading does not imply root lock.
export function previewWeaponTargets(commit:WeaponCommitment,tick:number,origin:Point,candidates:readonly Candidate[],preferredId?:number):readonly number[] {
 const w=weaponSpec(commit.weaponId);
 if(tick!==commit.contactTick||!finite(origin))return Object.freeze([]);
 const ids=new Set<number>(),eligible:{id:number;distance:number}[]=[];
 for(const a of candidates){
  if(!Number.isSafeInteger(a.id)||a.id<=0||ids.has(a.id))throw new RangeError('Invalid or duplicate actor identity');
  ids.add(a.id);
  if(!a.active||!Number.isFinite(a.hp)||a.hp<=0||!finite(a.position))continue;
  const dx=a.position.x-origin.x,dy=a.position.y-origin.y,distance=Math.hypot(dx,dy);
  if(distance<=w.reach&&(distance===0||(dx*commit.heading.x+dy*commit.heading.y)/distance>=w.arcCos))eligible.push({id:a.id,distance});
 }
 eligible.sort((a,b)=>Number(b.id===preferredId)-Number(a.id===preferredId)||a.distance-b.distance||a.id-b.id);
 return Object.freeze(eligible.slice(0,w.maxTargets).map(a=>a.id));
}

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
