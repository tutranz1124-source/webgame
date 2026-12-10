// Gold is reserved for cosmetics in ordinary play. Legacy purchase tests are
// explicitly unsaved G08 practice only; a URL cannot enable them in a real save.
export function cosmeticOnlyGoldPolicy(params,practice,g08){
 return !(practice===true&&g08===true&&params.get('legacyGold')==='1');
}
export function restrictGoldPolicy(policy,cosmeticOnlyGold){
 return cosmeticOnlyGold?{...policy,gold:false,reserveGold:0,maxGoldPerRun:0}:policy;
}

// Optional core feature. Explicit preference only; never infer from Auto Move or input.
export function stationaryPolicy(policy,supported,checked){
 return supported===true&&checked===true&&policy.xp===true&&['balanced','survival'].includes(policy.style)?{...policy,stationaryAware:true}:policy;
}
