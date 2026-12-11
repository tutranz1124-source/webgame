// Retaliation requires accepted HP damage from an actual melee attacker.
export const CARAPACE_RULES=Object.freeze({name:'Reactive Carapace',maxRank:5,damage:34,rankDamage:9,interval:1.5,visualWindow:.28});
export function carapaceDamage(rank:number):number{
 return Number.isInteger(rank)&&rank>=1&&rank<=CARAPACE_RULES.maxRank?CARAPACE_RULES.damage+(rank-1)*CARAPACE_RULES.rankDamage:0;
}
export function isCarapaceContact(source:unknown):boolean{
 return source==='contact'||source==='variant-contact'||source==='tank-contact'||source==='charger';
}
