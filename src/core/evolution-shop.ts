import {EVOLUTION_CATALOG} from './evolution.ts';
import type { Upgrade } from './progression.ts';

export const SHOP_BASE_PRICES=Object.freeze({spit:10,slappy:18,bubble:24,wiring:24,shock:30,slobber:30,acid:30,handshake:30,neural:30,kinetic:30,fortress:30,tendril:EVOLUTION_CATALOG.tendril.price,bone:EVOLUTION_CATALOG.bone.price,membrane:EVOLUTION_CATALOG.membrane.price,regeneration:EVOLUTION_CATALOG.regeneration.price,attack:20,speed:15,health:18,fusion:60});
export type ShopUpgradeId=keyof typeof SHOP_BASE_PRICES;
export type ShopQuote=Readonly<Upgrade & {id:ShopUpgradeId;fromRank:number;toRank:number;cost:number}>;

export function shopPrice(id:ShopUpgradeId,toRank:number):number {
  const maxRank=id==='health'||id==='speed'||id==='attack'||id==='fusion'||id==='membrane'||id==='regeneration'?3:5;
  if(!Object.hasOwn(SHOP_BASE_PRICES,id)||!Number.isInteger(toRank)||toRank<1||toRank>maxRank)return Infinity;
  return id==='fusion'?SHOP_BASE_PRICES.fusion:SHOP_BASE_PRICES[id]*toRank;
}
