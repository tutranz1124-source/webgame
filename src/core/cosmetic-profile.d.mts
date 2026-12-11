import type { DurableLegacyEvidence, LegacySkinId } from './cosmetic-catalog.mjs';
import type { GoldWallet } from './gold-economy.ts';
import type { Profile, ProfileStorage, SaveStatus } from './profile-save.ts';

export type CosmeticMode='lobby'|'combat'|'paused'|'terminal'|'practice';
export type CosmeticCatalogItem=Readonly<{id:string;price:number}>;
export type CosmeticProfileV2=Readonly<{version:2;revision:number;gold:number;ownedCosmetics:readonly string[];equippedCosmetic:string}>;
export type CosmeticProfile=Profile|CosmeticProfileV2;
export type CosmeticQuote=Readonly<{id:string;price:number;revision:number}>;
declare const authorityBrand:unique symbol;
export type CosmeticAuthority=Readonly<{
  [authorityBrand]:never;
  mode:CosmeticMode;
  active:boolean;
  setMode:(mode:CosmeticMode)=>boolean;
  updateLegacyEvidence:(evidence:DurableLegacyEvidence|null)=>boolean;
  revoke:()=>void;
}>;
export type CosmeticSession=Readonly<{
  wallet:GoldWallet;
  status:SaveStatus|'lock-lost';
  mode:CosmeticMode;
  profile:CosmeticProfile;
  ownedCosmetics:readonly string[];
  legacyEntitlements:readonly LegacySkinId[];
  selectedCosmetic:string;
  renderableCosmetics:readonly string[];
  equippableCosmetics:readonly string[];
  equippedCosmetic:string;
  quote:(id:string)=>CosmeticQuote|null;
  purchase:(quote:CosmeticQuote|null)=>boolean;
  equip:(id:string)=>boolean;
  retryStorage:()=>boolean;
}>;
export type OpenCosmeticProfile=Readonly<
  {ok:true;session:CosmeticSession;migrationPending:boolean}|
  {ok:false;reason:'unavailable'|'corrupt'|'unsupported-version'|'unauthorized';raw:string|null}
>;
export function createCosmeticAuthority(initialMode:CosmeticMode):CosmeticAuthority;
export function openCosmeticProfile(storage:ProfileStorage,catalog:readonly CosmeticCatalogItem[],authority:CosmeticAuthority,key?:string,options?:Readonly<{renderableIds:readonly string[]}>):OpenCosmeticProfile;

/** Read-only preflight; an eligible projection still requires explicit locked restore. */
export type LegacyProfileRollback=Readonly<
 {ok:true;originalRaw:string;legacyRaw:string;omittedSelection:LegacySkinId|null}
 |{ok:false;reason:'missing'|'corrupt'|'unsupported-version';originalRaw:string|null}
 |{ok:false;reason:'paid-ownership';originalRaw:string;ownedCosmetics:readonly string[];selectedCosmetic:string}>;
export function prepareLegacyProfileRollback(raw:string|null):LegacyProfileRollback;
