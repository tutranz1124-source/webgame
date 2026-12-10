// B owns the weighting function. D routes known actor identity once, after hit composition.
export function heavyImpactEnabled(params,g08,weight){
 return g08===true&&params.get('practice')==='1'&&params.get('heavyImpact')==='1'&&typeof weight==='function';
}
export function routeHeavyImpact(hit,{enabled=false,weight,actor,health,act,reduced=false}={}){
 if(!enabled||typeof weight!=='function'||!hit||!actor||actor.kind==='player'||reduced)return hit;
 const kind=health?.boss?'boss':actor.visualKind;
 if(!['boss','armored','reject'].includes(kind)||kind==='boss'&&!health?.boss)return hit;
 return weight(hit,{kind,phase:act?.phase,reduced});
}
