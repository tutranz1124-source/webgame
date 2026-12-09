import { VisualCombat } from './visual-combat.ts';
import { GoldWallet } from './gold-economy.ts';
import { openReplay, type ReplaySession } from './replay-driver.ts';
/** No live wallet, storage, archive or reward settlement outside this sandbox. */
export function createCombatReplay(input:unknown):ReplaySession|null {
 return openReplay(input,(d,gold)=>new VisualCombat(true,new GoldWallet(gold),d.experimentalFusion,d.difficulty,d.advancedBoss,d.rules));
}
