export type EncounterVariant='swarm'|'armored'|'toxic'|'support';
export type VariantPhase='approach'|'windup'|'recovery';
export type VariantState={phase:VariantPhase;remaining:number};
type BaseRule=Readonly<{hp:number;speed:number;damage:number;threat:number;cap:number}>;
export const VARIANT_RULES:Readonly<{swarm:BaseRule;armored:BaseRule;toxic:BaseRule&Readonly<{range:number;radius:number;windup:number;recovery:number}>;support:BaseRule&Readonly<{range:number;heal:number;interval:number}>}>;
type Candidate={id:number;x:number;y:number;hp:number;variant?:EncounterVariant;emergesAt?:number;boss?:unknown;elite?:unknown;shooter?:unknown;charger?:unknown};
export function selectVariant(elapsed:number,spawned:number,budget:number,enemies:readonly Candidate[]):EncounterVariant|null;
export function toxicStep(state:VariantState,dt:number,distance:number):VariantState&{pulse:boolean};
export function supportTarget<T extends Candidate>(self:Candidate,enemies:readonly T[],elapsed:number):T|null;
