// Explicit alternatives from the actual immutable core offer/quote.
export function specializationCards(choice,card){
 const options=choice.specializationOptions;
 if(options===undefined)return [{card,id:undefined}];
 if(!Array.isArray(options)||!options.length)return [];
 const seen=new Set(),out=[];
 for(const option of options){
  if(!option||typeof option.id!=='string'||!option.id||seen.has(option.id)||typeof option.name!=='string'||typeof option.description!=='string')continue;
  seen.add(option.id);out.push({id:option.id,card:{...card,title:option.name+(Number.isFinite(choice.cost)?' · '+choice.cost+' Gold':''),tag:card.tag+' · Specialization',description:option.description,extra:card.description,confirmation:card.confirmation+' '+option.name+': '+option.description+' Permanent for this run.'}});
 }
 return out;
}
export function chooseUpgrade(sim,offer,choice,recipe,id){
 if(sim.progression.offer!==offer||!offer.choices.includes(choice)||!matches(choice,id))return false;
 return sim.choose(offer.id,choice.id,true,recipe,id);
}
export function buyUpgrade(sim,quote,id){
 if(!sim.shopOpen||!sim.shopOffers.includes(quote)||!matches(quote,id))return false;
 return sim.buyShopUpgrade(quote,true,id);
}
function matches(choice,id){return choice.specializationOptions===undefined?id===undefined:typeof id==='string'&&Array.isArray(choice.specializationOptions)&&choice.specializationOptions.some(o=>o?.id===id);}
