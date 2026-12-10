// G08 XP attraction is run-local; never credits Gold or creates additional XP.
export const XP_RULES=Object.freeze({cap:96,collectRadius:32,magnetRadius:100,magnetSpeed:260,extendedRadius:320,extendedSpeed:180});
export function xpMagnetRadius(extended:boolean):number{return extended?XP_RULES.extendedRadius:XP_RULES.magnetRadius;}
export function xpAttractionSpeed(distance:number,extended:boolean):number{
 if(!Number.isFinite(distance)||distance<0)return 0;
 if(distance<=XP_RULES.magnetRadius)return XP_RULES.magnetSpeed;
 return extended&&distance<=XP_RULES.extendedRadius?XP_RULES.extendedSpeed:0;
}
