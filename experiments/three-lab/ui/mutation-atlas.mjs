import {recipeEnabled} from './upgrade-card.mjs';
// Read-only encyclopedia: status is not purchase/upgrade eligibility.
const base=[
 ['spit','Spit Gland','weapon',5,'A ranged secretion organ.'],
 ['slappy','Slappy Arm','weapon',5,'A muscular sweeping limb.'],
 ['bubble','Bubble Gut','weapon',5,'A sac that releases bursting bubbles.'],
 ['wiring','Bad Wiring','weapon',5,'Conductive sensory branches.'],
 ['health','Thick Skin','passive',3,'Reinforced torso tissue and higher maximum HP.'],
 ['speed','Spring Legs','passive',3,'Tapered legs and increased movement speed.'],
 ['attack','Hyper Nerves','passive',3,'Nerve ridges and faster attacks.']
];
export function mutationAtlas(progression,catalog=[],experimental=false,g08=false){
 const owned=new Map(),rank=id=>Number.isInteger(progression?.[id])&&progression[id]>=0?progression[id]:0;
 for(const recipe of catalog)if(rank(recipe.result)>0)for(const source of recipe.inputs)owned.set(source,recipe.name);
 const rows=base.map(([id,name,type,cap,description])=>{
  const value=rank(id);
  return {id,name,type,rank:value,cap,description,status:owned.has(id)?'Consumed by '+owned.get(id):value>=cap?'Max rank':value?'Equipped':'Not equipped'};
 });
 const names=Object.fromEntries(base.map(([id,name])=>[id,name]));
 for(const recipe of catalog){
  const value=rank(recipe.result);
  rows.push({id:recipe.result,name:recipe.name,type:'fusion',rank:value,cap:5,
   description:'Consumes '+recipe.inputs.map(id=>names[id]||id).join(' + ')+'.'+(recipe.description?' '+recipe.description:''),
   status:!recipeEnabled(recipe,experimental,g08)&&!value?(recipe.g08?'Integration pending':'Practice only'):value>=5?'Max rank':value?'Equipped':'Not equipped'});
 }
 return rows;
}
export function atlasText(rows){
 return rows.map(r=>r.name+' · '+r.type+' · '+r.rank+'/'+r.cap+' · '+r.status+'\n'+r.description).join('\n\n');
}
