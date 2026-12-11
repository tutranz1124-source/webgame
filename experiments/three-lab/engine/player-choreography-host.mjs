// Player-only G13 B2 pilot. Do not affect combat, enemy rigs or ordinary play.
export function playerChoreographyRequested(params,g08,director){
 return params.get('practice')==='1'&&g08===true&&director===true&&params.get('playerChoreography')==='1';
}
export function playerChoreographyActive(requested,progression,reduced){
 if(!requested||reduced||!progression)return false;
 const installed=id=>Number.isInteger(progression[id])&&progression[id]>0&&progression[id]<=5;
 // B2 contains other direct cast profiles; restrict the experiment to the two pilot organs.
 return (installed('chitinBlades')||installed('bioelectricHorn'))&&
  !['acidTrail','parasiteSeeds','toxicGlands'].some(id=>Number(progression[id]??0)!==0);
}
