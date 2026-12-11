import {enabledXpWeaponRanks,type XpWeaponRanks} from './xp-weapon-registry.ts';
import type { RunResult } from './run-lifecycle.ts';
import { snapshotSpeciesKills, type SpeciesKills } from './species.ts';
import { resolveRunRules, type RunRules } from './challenges.ts';
import {LATE_HARD_PRESSURE_ID,type DifficultyId} from './difficulty.ts';
import {BOSS_CADENCE_EXPERIMENT,BOSS_ARMOR_EXPERIMENT} from './boss-director.ts';
import type { Progression } from './progression.ts';
import type { ImpactKind } from './visual-combat.ts';
import type { GoldEnemy } from './gold-economy.ts';

export type RunBuild=Readonly<Pick<Progression,'spit'|'slappy'|'bubble'|'wiring'|'shock'|'slobber'|'acid'|'handshake'|'neural'|'kinetic'|'fortress'|'tendril'|'bone'|'membrane'|'regeneration'|'attack'|'speed'|'health'|'maxHp'|'unstableId'|'fusionHistory'|'specializations'>&XpWeaponRanks&{serratedTissue?:number;adaptiveMembrane?:number}>;
export type DamageBreakdown=Readonly<Partial<Record<ImpactKind,number>>>;
export type KillBreakdown=Readonly<Record<GoldEnemy,number>>;
export const STARTER_OFFER_EXPERIMENT='g14-starter-offer-v1' as const;
export const DIVERSE_STARTER_OFFER_EXPERIMENT='g14-starter-offer-v2' as const;
export type RunReport=Readonly<{experiment?:typeof STARTER_OFFER_EXPERIMENT|typeof DIVERSE_STARTER_OFFER_EXPERIMENT;difficultyExperiment?:typeof LATE_HARD_PRESSURE_ID;bossExperiment?:typeof BOSS_CADENCE_EXPERIMENT;bossArmorExperiment?:typeof BOSS_ARMOR_EXPERIMENT;result:RunResult;difficulty:DifficultyId;advancedBoss:boolean;rules:RunRules;build:RunBuild;finalHp:number;damageTaken:number;damageByKind:DamageBreakdown;killsByType:KillBreakdown;bossAttackStarts:number;speciesKills?:SpeciesKills}>;
/** Terminal snapshot only; no persistence or reward authority. */
export function makeRunReport(result:RunResult,difficulty:DifficultyId,advancedBoss:boolean,p:Progression,finalHp:number,damageByKind:DamageBreakdown,killsByType:KillBreakdown,bossAttackStarts:number,rules:RunRules=resolveRunRules(),speciesKills?:SpeciesKills,difficultyExperiment?:typeof LATE_HARD_PRESSURE_ID,bossExperiment?:typeof BOSS_CADENCE_EXPERIMENT,bossArmorExperiment?:typeof BOSS_ARMOR_EXPERIMENT):RunReport {
  const build:RunBuild=Object.freeze({spit:p.spit,slappy:p.slappy,bubble:p.bubble,wiring:p.wiring,shock:p.shock,slobber:p.slobber,acid:p.acid,handshake:p.handshake,neural:p.neural,kinetic:p.kinetic,fortress:p.fortress,tendril:p.tendril,bone:p.bone,membrane:p.membrane,regeneration:p.regeneration,attack:p.attack,speed:p.speed,health:p.health,maxHp:p.maxHp,unstableId:p.unstableId,fusionHistory:Object.freeze([...p.fusionHistory]),specializations:p.specializations,...enabledXpWeaponRanks(p),...(p.serratedTissueEnabled?{serratedTissue:p.serratedTissue}:{}),...(p.adaptiveMembraneEnabled?{adaptiveMembrane:p.adaptiveMembrane}:{})});
  return Object.freeze({...(bossArmorExperiment!==undefined?{bossArmorExperiment}:{}),...(bossExperiment!==undefined?{bossExperiment}:{}),...(difficultyExperiment!==undefined?{difficultyExperiment}:{}),...(p.starterOfferEnabled?{experiment:p.starterOfferDiverseEnabled?DIVERSE_STARTER_OFFER_EXPERIMENT:STARTER_OFFER_EXPERIMENT}:{}),result,difficulty,advancedBoss,rules:Object.freeze({...rules}),build,finalHp,damageTaken:Object.values(damageByKind).reduce((sum,n)=>sum+(n??0),0),damageByKind:Object.freeze({...damageByKind}),killsByType:Object.freeze({...killsByType}),bossAttackStarts,...(speciesKills?{speciesKills:snapshotSpeciesKills(speciesKills)}:{})});
}
