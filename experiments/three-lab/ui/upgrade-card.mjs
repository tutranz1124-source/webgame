// Presentation of existing offers/quotes. Core remains the sole eligibility/transaction authority.
const labels=Object.freeze({spit:'Spit Gland',slappy:'Slappy Arm',bubble:'Bubble Gut',wiring:'Bad Wiring',speed:'Spring Legs',health:'Thick Skin',attack:'Hyper Nerves',shock:'Shock Bubbles',slobber:'Slobber Slapper',acid:'Acid Pop',acidTrail:'Acid Trail',parasiteSeeds:'Parasite Seeds',chitinBlades:'Chitin Blades',toxicGlands:'Toxic Glands',bioelectricHorn:'Bioelectric Horn',serratedTissue:'Serrated Tissue',adaptiveMembrane:'Adaptive Membrane',handshake:'Shocking Handshake',neural:'Neural Venom',kinetic:'Kinetic Slam',fortress:'Living Fortress',tendril:'Tendril Lash',bone:'Bone Spikes',membrane:'Reinforced Membrane',regeneration:'Regeneration'});
export function mutationName(id){return typeof id==='string'&&Object.hasOwn(labels,id)?labels[id]:String(id);}
export function recipeEnabled(recipe,experimental=false,g08=false){
 return (!recipe.experimental||experimental)&&(!recipe.g08||experimental&&g08);
}
export function fusionDescription(f){
 return 'Consume '+f.inputs.map(q=>mutationName(q.id)+' rank '+q.rank).join(' + ')+'; gain '+mutationName(f.result.id)+' rank '+f.result.rank+'; weapon slots '+f.slotsBefore+' → '+f.slotsAfter+'.';
}
export function upgradeCard(choice,progression={},catalog=[],fusion=choice.fusion){
 const paid=Number.isFinite(choice.cost),rank=progression[choice.id];
 const title=choice.name+(paid?' · '+choice.cost+' Gold':'');
 if(fusion){
  const recipe=catalog.find(q=>q.recipe===fusion.recipe);
  // Never reuse the first offer's attack description for an alternate recipe.
  const ownDescription=choice.fusion?.recipe===fusion.recipe?choice.description:'';
  return {title:(recipe?.name??mutationName(fusion.result.id))+(paid?' · '+choice.cost+' Gold':''),tag:'Fusion · irreversible',rank:'Result rank '+fusion.result.rank,description:fusionDescription(fusion),extra:recipe?.description??ownDescription,confirmation:fusionDescription(fusion)};
 }
 const from=paid?choice.fromRank:rank,to=paid?choice.toRank:Number.isSafeInteger(rank)?rank+1:undefined;
 const rankText=Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&from>=0&&to>from?'Rank '+from+' → '+to:'';
 return {title,tag:paid?'Gold upgrade':choice.id==='recover'?'Recovery':['serratedTissue','adaptiveMembrane'].includes(choice.id)?'Passive · XP only':['acidTrail','parasiteSeeds','chitinBlades','toxicGlands','bioelectricHorn'].includes(choice.id)?'Weapon · XP only':'XP upgrade',rank:rankText,description:choice.description,extra:'',confirmation:choice.description};
}
