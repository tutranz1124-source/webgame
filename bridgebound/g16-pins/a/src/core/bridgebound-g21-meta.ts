// Run-local expedition choices. No browser storage or account authority in core.
export const G21_CHARMS=Object.freeze({
 none:{name:'No charm',description:'Standard expedition.',cost:0},
 wayfarer:{name:'Wayfarer Seal',description:'Dash cooldown -30 ticks; Brace absorbs 1 less damage.',cost:10},
 sentinel:{name:'Sentinel Seal',description:'Brace absorbs 2 more damage; Dash cooldown +30 ticks.',cost:10},
 ember:{name:'Ember Seal',description:'Weapon Art gains 3 first-contact damage; Art cooldown +120 ticks.',cost:15},
 pilgrim:{name:'Pilgrim Seal',description:'G21 recovery +3 HP; Weapon Art first-contact bonus -2.',cost:15},
 tempo:{name:'Chrono Seal',description:'Dash cooldown -20 ticks and Weapon Art cooldown -90 ticks; Brace absorbs 2 less damage.',cost:20},
 vanguard:{name:'Vanguard Seal',description:'All first-contact attacks gain +2 damage; Brace cooldown +90 ticks.',cost:20}
} as const);
export const G21_CONTRACTS=Object.freeze({
 standard:{name:'Standard expedition',description:'Original difficulty.',rewardPercent:100,incomingPercent:0},
 peril:{name:'Trial of Peril',description:'All incoming nominal damage +20%; Soul Shards +25%.',rewardPercent:125,incomingPercent:20},
 relentless:{name:'Relentless Siege',description:'All incoming nominal damage +35%; Soul Shards +50%.',rewardPercent:150,incomingPercent:35},
 cataclysm:{name:'Cataclysm Oath',description:'All incoming nominal damage +50%; Soul Shards +80%.',rewardPercent:180,incomingPercent:50}
} as const);
export type G21CharmId=keyof typeof G21_CHARMS;
export type G21ContractId=keyof typeof G21_CONTRACTS;
export type G21Loadout=Readonly<{charm:G21CharmId;contract:G21ContractId}>;
export const G21_DEFAULT_LOADOUT:G21Loadout=Object.freeze({charm:'none',contract:'standard'});
export function g21Loadout(value:unknown):G21Loadout{
 if(value===undefined)return G21_DEFAULT_LOADOUT;
 if(!value||typeof value!=='object')throw new RangeError('Invalid expedition loadout');
 const {charm,contract}=value as G21Loadout;
 if(!Object.hasOwn(G21_CHARMS,charm)||!Object.hasOwn(G21_CONTRACTS,contract))throw new RangeError('Invalid expedition loadout');
 return Object.freeze({charm,contract});
}
export function g21IncomingBonus(raw:number,contract:G21ContractId):number{return Math.floor(raw*G21_CONTRACTS[contract].incomingPercent/100);}
