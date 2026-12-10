// G08A3: one explicit, permanent, run-local choice per mutation.
export const SPECIALIZATION_CATALOG=Object.freeze({
 tendril:Object.freeze([
  Object.freeze({id:'long-tendril',name:'Long Tendril',description:'Radius 160, at most 2 targets instead of 3.',radius:160,targets:2}),
  Object.freeze({id:'forked-tendril',name:'Forked Tendril',description:'Up to 5 targets, radius 112 instead of 128.',radius:112,targets:5})
 ]),
 bone:Object.freeze([
  Object.freeze({id:'dense-spikes',name:'Dense Spikes',description:'+25% damage, radius 80 instead of 96.',radius:80,damageFactor:1.25}),
  Object.freeze({id:'expanding-spikes',name:'Expanding Spikes',description:'Radius 120, −20% damage.',radius:120,damageFactor:.8})
 ]),
 membrane:Object.freeze([
  Object.freeze({id:'thick-membrane',name:'Thick Membrane',description:'+8 shield capacity, recharge 2/s instead of 3/s.',capacityBonus:8,rechargeRate:2}),
  Object.freeze({id:'quick-membrane',name:'Quick Membrane',description:'Recharge 5/s, −4 shield capacity.',capacityBonus:-4,rechargeRate:5})
 ]),
 regeneration:Object.freeze([
  Object.freeze({id:'deep-recovery',name:'Deep Recovery',description:'+25% healing rate, 6s quiet delay instead of 4s.',rateFactor:1.25,delay:6}),
  Object.freeze({id:'fast-recovery',name:'Fast Recovery',description:'2s quiet delay, −30% healing rate.',rateFactor:.7,delay:2})
 ])
} as const);
export type SpecializableId=keyof typeof SPECIALIZATION_CATALOG;
export type SpecializationId=typeof SPECIALIZATION_CATALOG[SpecializableId][number]['id'];
export type SpecializationSnapshot=Readonly<Partial<Record<SpecializableId,SpecializationId>>>;
export const SPECIALIZABLE_IDS=Object.freeze(['tendril','bone','membrane','regeneration'] as const);
export function specializationOptions(id:string){return Object.hasOwn(SPECIALIZATION_CATALOG,id)?SPECIALIZATION_CATALOG[id as SpecializableId]:undefined;}
export function validSpecialization(id:string,choice:unknown):choice is SpecializationId{return typeof choice==='string'&&!!specializationOptions(id)?.some(q=>q.id===choice);}
export function validSpecializations(snapshot:unknown,ranks:Readonly<Partial<Record<SpecializableId,number>>>):snapshot is SpecializationSnapshot{
 if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))return false;
 return Object.entries(snapshot).every(([id,choice])=>validSpecialization(id,choice)&&(ranks[id as SpecializableId]??0)>=3);
}
export function specializationOption(id:SpecializableId,choice:SpecializationId|undefined){
 return specializationOptions(id)?.find(q=>q.id===choice);
}
export function specializedWeapon(id:'tendril'|'bone',choice?:SpecializationId){
 const option=specializationOption(id,choice);
 return {radius:option&&'radius' in option?option.radius:id==='tendril'?128:96,targets:option&&'targets' in option?option.targets:id==='tendril'?3:Infinity,damageFactor:option&&'damageFactor' in option?option.damageFactor:1};
}
export function specializedMembrane(choice?:SpecializationId){
 const o=specializationOption('membrane',choice);
 return {capacityBonus:o&&'capacityBonus' in o?o.capacityBonus:0,rechargeRate:o&&'rechargeRate' in o?o.rechargeRate:3};
}
export function specializedRegeneration(choice?:SpecializationId){
 const o=specializationOption('regeneration',choice);
 return {rateFactor:o&&'rateFactor' in o?o.rateFactor:1,delay:o&&'delay' in o?o.delay:4};
}
