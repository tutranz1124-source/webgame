export type LegacySkinId='conductive'|'survivor'|'predator';
export type PaidSkinId='amber-chitin'|'violet-spore'|'glacier-membrane'|'obsidian-stripe';
export type CosmeticDesign=Readonly<{id:PaidSkinId;name:string;family:'carapace'|'fungal'|'translucent'|'pigment';visualKey:PaidSkinId}>;
export type PaidCosmetic=CosmeticDesign&Readonly<{price:number}>;
export type DurableLegacyEvidence=Readonly<{durable:boolean;practice:boolean;victories:number;bestKills:number;discoveries:readonly string[]}>;
export const LEGACY_SKIN_IDS:readonly LegacySkinId[];
export const PAID_SKIN_DESIGNS:readonly CosmeticDesign[];
export function createPaidCosmeticCatalog(prices:Readonly<Partial<Record<PaidSkinId,number>>>,supportedVisuals:readonly string[]):readonly PaidCosmetic[];
export function legacySkinEntitlements(evidence:DurableLegacyEvidence|null):readonly LegacySkinId[];
