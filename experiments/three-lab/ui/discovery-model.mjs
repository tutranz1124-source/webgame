// Read-only discovery and strategy UX; no new purchase rules.
import {mutationName} from './upgrade-card.mjs';
const descriptions=Object.freeze({balanced:'Balances damage, survivability and available weapon slots.',survival:'Prioritizes health and movement under pressure.','fusion-prep':'Prioritizes Bubble Gut and Bad Wiring for Shock Bubbles.','slobber-prep':'Prioritizes Spit Gland and Slappy Arm for Slobber Slapper.'});
export function strategySummary(policy,balance,spent,cosmeticOnlyGold=false){
 const safe=n=>Number.isSafeInteger(n)&&n>=0?n:0;
 const reserve=safe(policy.reserveGold),cap=safe(policy.maxGoldPerRun);
 const remaining=Math.max(0,Math.min(safe(balance)-reserve,cap-safe(spent)));
 const stationary=policy.stationaryAware===true?' Stationary preference: prioritize ranged coverage and projectile interception.':'';
 const description=typeof policy.style==='string'&&Object.hasOwn(descriptions,policy.style)?descriptions[policy.style]:descriptions.balanced;
 if(cosmeticOnlyGold)return description+stationary+' Auto XP '+(policy.xp?'on':'off')+'. Gold is reserved for cosmetics. Fusion always requires confirmation.';
 return description+stationary+' Auto XP '+(policy.xp?'on':'off')+' · Auto Gold '+(policy.gold?'on':'off')+'. '+(policy.gold?'Auto spend headroom: '+remaining+' Gold (reserve and run cap).':'No automatic Gold spending.')+' Fusion always requires confirmation.';
}
export function discoveryModel(guide,discoveries=[],filter='all'){
 const known=new Set(discoveries),rows=guide.map(r=>({
  id:r.recipe,name:r.name,status:r.status,discovered:known.has(r.recipe),
  inputs:r.ranks.map(x=>({name:mutationName(x.id),rank:x.rank})),
  result:r.resultRank>0?'Equipped rank '+r.resultRank:r.preview?'Result rank '+r.preview.result.rank+' · slots '+r.preview.slotsBefore+' → '+r.preview.slotsAfter:''
 }));
 return {discovered:rows.filter(r=>r.discovered).length,total:rows.length,rows:rows.filter(r=>filter==='discovered'?r.discovered:filter==='undiscovered'?!r.discovered:filter==='ready'?r.status==='ready':true)};
}
export function renderDiscovery(document,container,model){
 const fragment=document.createDocumentFragment();
 if(!model.rows.length){const empty=document.createElement('p');empty.textContent='No recipes match this filter.';fragment.append(empty);}
 for(const r of model.rows){
  const card=document.createElement('article');card.className='recipe-card';card.dataset.status=r.status;
  const title=document.createElement('strong');title.textContent=r.name;
  const status=document.createElement('small');status.textContent=r.status+' · '+(r.discovered?'Discovered':'Not yet discovered');
  const inputs=document.createElement('div');inputs.className='recipe-inputs';
  for(const [i,input] of r.inputs.entries()){
   if(i){const plus=document.createElement('span');plus.textContent='+';inputs.append(plus);}
   const node=document.createElement('span');node.className='recipe-source';node.textContent=input.name+' '+input.rank+'/3';inputs.append(node);
  }
  const result=document.createElement('small');result.textContent=r.result;
  card.append(title,status,inputs,result);fragment.append(card);
 }
 container.replaceChildren(fragment);
}
