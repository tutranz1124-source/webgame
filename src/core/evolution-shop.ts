import type { Upgrade } from './progression.ts';

export const SHOP_BASE_PRICES=Object.freeze({spit:10,slappy:18,bubble:24,wiring:24,shock:30,attack:20,speed:15,health:18,fusion:60});
export type ShopUpgradeId=keyof typeof SHOP_BASE_PRICES;
export type ShopQuote=Readonly<Upgrade & {id:ShopUpgradeId;fromRank:number;toRank:number;cost:number}>;

export function shopPrice(id:ShopUpgradeId,toRank:number):number {
  if(!Object.hasOwn(SHOP_BASE_PRICES,id)||!Number.isInteger(toRank)||toRank<1||toRank>5)return Infinity;
  return id==='fusion'?SHOP_BASE_PRICES.fusion:SHOP_BASE_PRICES[id]*toRank;
}
