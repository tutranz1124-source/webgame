// Bounded inventory UI. All mutations are run-scoped simulation commands.
const slots=['weapon','head','body','hands','feet','ring','amulet'];
const colors=['#d4d4d4','#80cc91','#80b8ff','#c59aee','#f2c66e','#ff9292'];
const rarityNames=['Common','Uncommon','Rare','Epic','Legendary','Mythic'];
const policyAffixes={assault:['fierce','arcane'],bulwark:['stout','resolute','restoring'],fortune:['prosperous']};
const text=(n,v)=>{if(n&&n.textContent!==v)n.textContent=v;};
export function createLootView(document,send){
 const by=id=>document.getElementById(id),root=by('loot-panel'),list=by('loot-items'),craft=by('loot-craft-slot'),equip=by('loot-auto-equip'),salvage=by('loot-auto-salvage'),rows=new Map();
 let notice=null,lastLoot=null;const policy=by('loot-gear-policy'),filter=by('loot-filter'),affix=by('loot-reforge-affix');
 const summary=root?.querySelector?.('summary'),craftBtn=by('loot-craft');
 let salvageAllBtn=null,salvageLowBtn=null,salvageEpicBtn=null,salvageMythicBtn=null,salvageOffSetBtn=null,salvageUnaffixedBtn=null,salvageDupBtn=null,salvageWeakAffixBtn=null,salvageLowRankBtn=null,salvageLowStageBtn=null,salvageUnfavoredBtn=null,salvageUnawakenedBtn=null,salvageUnfavoredLegBtn=null,salvageUnfavoredEpicBtn=null,salvageUnalignedMythicBtn=null,salvageUnfavoredLowRankBtn=null,salvageUnfavoredLowStageBtn=null,salvageUnfavoredWeakAffixBtn=null,salvageUnfavoredBelowEpicBtn=null,salvageUnfavoredBelowLegBtn=null,salvageUnfavoredBelowMythicBtn=null,salvageUnalignedEpicLegBtn=null,salvageUnfavoredHighRankBtn=null,salvageUnfavoredLowStageRankBtn=null,salvageUnfavoredLowStageWeakBtn=null,salvageUnfavoredHighStageBtn=null,salvageUnfavoredLowRankWeakBtn=null,salvageUnfavoredHighRankWeakBtn=null,salvageUnfavoredLowStageHighRankBtn=null,salvageUnfavoredLowStageStrongBtn=null,salvageUnfavoredHighStageHighRankBtn=null,salvageUnfavoredHighStageWeakBtn=null,salvageUnfavoredHighStageStrongBtn=null,salvageUnfavoredHighStageLowRankBtn=null,salvageUnfavoredHighRankStrongBtn=null,salvageUnfavoredLowRankStrongBtn=null,salvageUnfavoredBelowEpicLowRankBtn=null,salvageUnfavoredBelowEpicHighRankBtn=null,salvageUnfavoredBelowLegLowRankBtn=null,salvageUnfavoredBelowLegHighRankBtn=null,salvageUnfavoredBelowMythicLowRankBtn=null,salvageUnfavoredBelowMythicHighRankBtn=null,salvageUnfavoredBelowEpicUnaffixedBtn=null,salvageUnfavoredBelowLegUnaffixedBtn=null,salvageUnfavoredBelowMythicUnaffixedBtn=null,salvageUnfavoredBelowEpicWeakBtn=null,salvageUnfavoredBelowLegWeakBtn=null,salvageUnfavoredBelowMythicWeakBtn=null,upgradeEquippedBtn=null,fillEmptyBtn=null,craftWeakestBtn=null,awakenAllBtn=null,alignSetBtn=null;
 if(typeof document.createElement==='function'&&craftBtn?.parentNode){
  fillEmptyBtn=document.createElement('button');fillEmptyBtn.type='button';fillEmptyBtn.id='g52-craft-missing';fillEmptyBtn.hidden=true;
  fillEmptyBtn.onclick=()=>send({loot:{craftMissing:true}});
  craftWeakestBtn=document.createElement('button');craftWeakestBtn.type='button';craftWeakestBtn.id='g55-craft-weakest';craftWeakestBtn.hidden=true;
  craftWeakestBtn.onclick=()=>send({loot:{craftWeakest:true}});
  upgradeEquippedBtn=document.createElement('button');upgradeEquippedBtn.type='button';upgradeEquippedBtn.id='g50-upgrade-equipped';upgradeEquippedBtn.hidden=true;
  upgradeEquippedBtn.onclick=()=>send({loot:{upgradeEquipped:true}});
  awakenAllBtn=document.createElement('button');awakenAllBtn.type='button';awakenAllBtn.id='g55-awaken-all';awakenAllBtn.hidden=true;
  awakenAllBtn.onclick=()=>send({loot:{awakenAll:true}});
  alignSetBtn=document.createElement('button');alignSetBtn.type='button';alignSetBtn.id='g54-align-set';alignSetBtn.hidden=true;
  alignSetBtn.onclick=()=>send({loot:{alignSet:true}});
  salvageUnfavoredBelowMythicWeakBtn=document.createElement('button');salvageUnfavoredBelowMythicWeakBtn.type='button';salvageUnfavoredBelowMythicWeakBtn.id='g102-salvage-unfavored-below-mythic-weak';salvageUnfavoredBelowMythicWeakBtn.hidden=true;
  salvageUnfavoredBelowMythicWeakBtn.onclick=()=>send({loot:{salvageUnfavoredBelowMythicWeakAffix:true}});
  salvageUnfavoredBelowLegWeakBtn=document.createElement('button');salvageUnfavoredBelowLegWeakBtn.type='button';salvageUnfavoredBelowLegWeakBtn.id='g101-salvage-unfavored-below-leg-weak';salvageUnfavoredBelowLegWeakBtn.hidden=true;
  salvageUnfavoredBelowLegWeakBtn.onclick=()=>send({loot:{salvageUnfavoredBelowLegendaryWeakAffix:true}});
  salvageUnfavoredBelowEpicWeakBtn=document.createElement('button');salvageUnfavoredBelowEpicWeakBtn.type='button';salvageUnfavoredBelowEpicWeakBtn.id='g100-salvage-unfavored-below-epic-weak';salvageUnfavoredBelowEpicWeakBtn.hidden=true;
  salvageUnfavoredBelowEpicWeakBtn.onclick=()=>send({loot:{salvageUnfavoredBelowEpicWeakAffix:true}});
  salvageUnfavoredBelowMythicUnaffixedBtn=document.createElement('button');salvageUnfavoredBelowMythicUnaffixedBtn.type='button';salvageUnfavoredBelowMythicUnaffixedBtn.id='g99-salvage-unfavored-below-mythic-unaffixed';salvageUnfavoredBelowMythicUnaffixedBtn.hidden=true;
  salvageUnfavoredBelowMythicUnaffixedBtn.onclick=()=>send({loot:{salvageUnfavoredBelowMythicUnaffixed:true}});
  salvageUnfavoredBelowLegUnaffixedBtn=document.createElement('button');salvageUnfavoredBelowLegUnaffixedBtn.type='button';salvageUnfavoredBelowLegUnaffixedBtn.id='g98-salvage-unfavored-below-leg-unaffixed';salvageUnfavoredBelowLegUnaffixedBtn.hidden=true;
  salvageUnfavoredBelowLegUnaffixedBtn.onclick=()=>send({loot:{salvageUnfavoredBelowLegendaryUnaffixed:true}});
  salvageUnfavoredBelowEpicUnaffixedBtn=document.createElement('button');salvageUnfavoredBelowEpicUnaffixedBtn.type='button';salvageUnfavoredBelowEpicUnaffixedBtn.id='g97-salvage-unfavored-below-epic-unaffixed';salvageUnfavoredBelowEpicUnaffixedBtn.hidden=true;
  salvageUnfavoredBelowEpicUnaffixedBtn.onclick=()=>send({loot:{salvageUnfavoredBelowEpicUnaffixed:true}});
  salvageUnfavoredBelowMythicHighRankBtn=document.createElement('button');salvageUnfavoredBelowMythicHighRankBtn.type='button';salvageUnfavoredBelowMythicHighRankBtn.id='g96-salvage-unfavored-below-mythic-high-rank';salvageUnfavoredBelowMythicHighRankBtn.hidden=true;
  salvageUnfavoredBelowMythicHighRankBtn.onclick=()=>send({loot:{salvageUnfavoredBelowMythicHighRank:true}});
  salvageUnfavoredBelowMythicLowRankBtn=document.createElement('button');salvageUnfavoredBelowMythicLowRankBtn.type='button';salvageUnfavoredBelowMythicLowRankBtn.id='g95-salvage-unfavored-below-mythic-low-rank';salvageUnfavoredBelowMythicLowRankBtn.hidden=true;
  salvageUnfavoredBelowMythicLowRankBtn.onclick=()=>send({loot:{salvageUnfavoredBelowMythicLowRank:true}});
  salvageUnfavoredBelowLegHighRankBtn=document.createElement('button');salvageUnfavoredBelowLegHighRankBtn.type='button';salvageUnfavoredBelowLegHighRankBtn.id='g94-salvage-unfavored-below-leg-high-rank';salvageUnfavoredBelowLegHighRankBtn.hidden=true;
  salvageUnfavoredBelowLegHighRankBtn.onclick=()=>send({loot:{salvageUnfavoredBelowLegendaryHighRank:true}});
  salvageUnfavoredBelowLegLowRankBtn=document.createElement('button');salvageUnfavoredBelowLegLowRankBtn.type='button';salvageUnfavoredBelowLegLowRankBtn.id='g93-salvage-unfavored-below-leg-low-rank';salvageUnfavoredBelowLegLowRankBtn.hidden=true;
  salvageUnfavoredBelowLegLowRankBtn.onclick=()=>send({loot:{salvageUnfavoredBelowLegendaryLowRank:true}});
  salvageUnfavoredBelowEpicHighRankBtn=document.createElement('button');salvageUnfavoredBelowEpicHighRankBtn.type='button';salvageUnfavoredBelowEpicHighRankBtn.id='g92-salvage-unfavored-below-epic-high-rank';salvageUnfavoredBelowEpicHighRankBtn.hidden=true;
  salvageUnfavoredBelowEpicHighRankBtn.onclick=()=>send({loot:{salvageUnfavoredBelowEpicHighRank:true}});
  salvageUnfavoredBelowEpicLowRankBtn=document.createElement('button');salvageUnfavoredBelowEpicLowRankBtn.type='button';salvageUnfavoredBelowEpicLowRankBtn.id='g91-salvage-unfavored-below-epic-low-rank';salvageUnfavoredBelowEpicLowRankBtn.hidden=true;
  salvageUnfavoredBelowEpicLowRankBtn.onclick=()=>send({loot:{salvageUnfavoredBelowEpicLowRank:true}});
  salvageUnfavoredLowRankStrongBtn=document.createElement('button');salvageUnfavoredLowRankStrongBtn.type='button';salvageUnfavoredLowRankStrongBtn.id='g90-salvage-unfavored-low-rank-strong';salvageUnfavoredLowRankStrongBtn.hidden=true;
  salvageUnfavoredLowRankStrongBtn.onclick=()=>send({loot:{salvageUnfavoredLowRankStrongAffix:true}});
  salvageUnfavoredHighRankStrongBtn=document.createElement('button');salvageUnfavoredHighRankStrongBtn.type='button';salvageUnfavoredHighRankStrongBtn.id='g89-salvage-unfavored-high-rank-strong';salvageUnfavoredHighRankStrongBtn.hidden=true;
  salvageUnfavoredHighRankStrongBtn.onclick=()=>send({loot:{salvageUnfavoredHighRankStrongAffix:true}});
  salvageUnfavoredHighStageLowRankBtn=document.createElement('button');salvageUnfavoredHighStageLowRankBtn.type='button';salvageUnfavoredHighStageLowRankBtn.id='g88-salvage-unfavored-high-stage-low-rank';salvageUnfavoredHighStageLowRankBtn.hidden=true;
  salvageUnfavoredHighStageLowRankBtn.onclick=()=>send({loot:{salvageUnfavoredHighStageLowRank:true}});
  salvageUnfavoredHighStageStrongBtn=document.createElement('button');salvageUnfavoredHighStageStrongBtn.type='button';salvageUnfavoredHighStageStrongBtn.id='g87-salvage-unfavored-high-stage-strong';salvageUnfavoredHighStageStrongBtn.hidden=true;
  salvageUnfavoredHighStageStrongBtn.onclick=()=>send({loot:{salvageUnfavoredHighStageStrongAffix:true}});
  salvageUnfavoredHighStageWeakBtn=document.createElement('button');salvageUnfavoredHighStageWeakBtn.type='button';salvageUnfavoredHighStageWeakBtn.id='g86-salvage-unfavored-high-stage-weak';salvageUnfavoredHighStageWeakBtn.hidden=true;
  salvageUnfavoredHighStageWeakBtn.onclick=()=>send({loot:{salvageUnfavoredHighStageWeakAffix:true}});
  salvageUnfavoredHighStageHighRankBtn=document.createElement('button');salvageUnfavoredHighStageHighRankBtn.type='button';salvageUnfavoredHighStageHighRankBtn.id='g85-salvage-unfavored-high-stage-high-rank';salvageUnfavoredHighStageHighRankBtn.hidden=true;
  salvageUnfavoredHighStageHighRankBtn.onclick=()=>send({loot:{salvageUnfavoredHighStageHighRank:true}});
  salvageUnfavoredLowStageStrongBtn=document.createElement('button');salvageUnfavoredLowStageStrongBtn.type='button';salvageUnfavoredLowStageStrongBtn.id='g84-salvage-unfavored-low-stage-strong';salvageUnfavoredLowStageStrongBtn.hidden=true;
  salvageUnfavoredLowStageStrongBtn.onclick=()=>send({loot:{salvageUnfavoredLowStageStrongAffix:true}});
  salvageUnfavoredLowStageHighRankBtn=document.createElement('button');salvageUnfavoredLowStageHighRankBtn.type='button';salvageUnfavoredLowStageHighRankBtn.id='g83-salvage-unfavored-low-stage-high-rank';salvageUnfavoredLowStageHighRankBtn.hidden=true;
  salvageUnfavoredLowStageHighRankBtn.onclick=()=>send({loot:{salvageUnfavoredLowStageHighRank:true}});
  salvageUnfavoredHighRankWeakBtn=document.createElement('button');salvageUnfavoredHighRankWeakBtn.type='button';salvageUnfavoredHighRankWeakBtn.id='g82-salvage-unfavored-high-rank-weak';salvageUnfavoredHighRankWeakBtn.hidden=true;
  salvageUnfavoredHighRankWeakBtn.onclick=()=>send({loot:{salvageUnfavoredHighRankWeakAffix:true}});
  salvageUnfavoredLowRankWeakBtn=document.createElement('button');salvageUnfavoredLowRankWeakBtn.type='button';salvageUnfavoredLowRankWeakBtn.id='g81-salvage-unfavored-low-rank-weak';salvageUnfavoredLowRankWeakBtn.hidden=true;
  salvageUnfavoredLowRankWeakBtn.onclick=()=>send({loot:{salvageUnfavoredLowRankWeakAffix:true}});
  salvageUnfavoredHighStageBtn=document.createElement('button');salvageUnfavoredHighStageBtn.type='button';salvageUnfavoredHighStageBtn.id='g80-salvage-unfavored-high-stage';salvageUnfavoredHighStageBtn.hidden=true;
  salvageUnfavoredHighStageBtn.onclick=()=>send({loot:{salvageUnfavoredHighStage:true}});
  salvageUnfavoredLowStageWeakBtn=document.createElement('button');salvageUnfavoredLowStageWeakBtn.type='button';salvageUnfavoredLowStageWeakBtn.id='g79-salvage-unfavored-low-stage-weak';salvageUnfavoredLowStageWeakBtn.hidden=true;
  salvageUnfavoredLowStageWeakBtn.onclick=()=>send({loot:{salvageUnfavoredLowStageWeakAffix:true}});
  salvageUnfavoredLowStageRankBtn=document.createElement('button');salvageUnfavoredLowStageRankBtn.type='button';salvageUnfavoredLowStageRankBtn.id='g78-salvage-unfavored-low-stage-rank';salvageUnfavoredLowStageRankBtn.hidden=true;
  salvageUnfavoredLowStageRankBtn.onclick=()=>send({loot:{salvageUnfavoredLowStageRank:true}});
  salvageUnfavoredHighRankBtn=document.createElement('button');salvageUnfavoredHighRankBtn.type='button';salvageUnfavoredHighRankBtn.id='g77-salvage-unfavored-high-rank';salvageUnfavoredHighRankBtn.hidden=true;
  salvageUnfavoredHighRankBtn.onclick=()=>send({loot:{salvageUnfavoredHighRank:true}});
  salvageUnalignedEpicLegBtn=document.createElement('button');salvageUnalignedEpicLegBtn.type='button';salvageUnalignedEpicLegBtn.id='g76-salvage-unaligned-epic-leg';salvageUnalignedEpicLegBtn.hidden=true;
  salvageUnalignedEpicLegBtn.onclick=()=>send({loot:{salvageUnalignedEpicLeg:true}});
  salvageUnfavoredBelowMythicBtn=document.createElement('button');salvageUnfavoredBelowMythicBtn.type='button';salvageUnfavoredBelowMythicBtn.id='g75-salvage-unfavored-below-mythic';salvageUnfavoredBelowMythicBtn.hidden=true;
  salvageUnfavoredBelowMythicBtn.onclick=()=>send({loot:{salvageUnfavoredBelowMythic:true}});
  salvageUnfavoredBelowLegBtn=document.createElement('button');salvageUnfavoredBelowLegBtn.type='button';salvageUnfavoredBelowLegBtn.id='g74-salvage-unfavored-below-leg';salvageUnfavoredBelowLegBtn.hidden=true;
  salvageUnfavoredBelowLegBtn.onclick=()=>send({loot:{salvageUnfavoredBelowLegendary:true}});
  salvageUnfavoredBelowEpicBtn=document.createElement('button');salvageUnfavoredBelowEpicBtn.type='button';salvageUnfavoredBelowEpicBtn.id='g73-salvage-unfavored-below-epic';salvageUnfavoredBelowEpicBtn.hidden=true;
  salvageUnfavoredBelowEpicBtn.onclick=()=>send({loot:{salvageUnfavoredBelowEpic:true}});
  salvageUnfavoredWeakAffixBtn=document.createElement('button');salvageUnfavoredWeakAffixBtn.type='button';salvageUnfavoredWeakAffixBtn.id='g72-salvage-unfavored-weak-affix';salvageUnfavoredWeakAffixBtn.hidden=true;
  salvageUnfavoredWeakAffixBtn.onclick=()=>send({loot:{salvageUnfavoredWeakAffix:true}});
  salvageUnfavoredLowStageBtn=document.createElement('button');salvageUnfavoredLowStageBtn.type='button';salvageUnfavoredLowStageBtn.id='g71-salvage-unfavored-low-stage';salvageUnfavoredLowStageBtn.hidden=true;
  salvageUnfavoredLowStageBtn.onclick=()=>send({loot:{salvageUnfavoredLowStage:true}});
  salvageUnfavoredLowRankBtn=document.createElement('button');salvageUnfavoredLowRankBtn.type='button';salvageUnfavoredLowRankBtn.id='g70-salvage-unfavored-low-rank';salvageUnfavoredLowRankBtn.hidden=true;
  salvageUnfavoredLowRankBtn.onclick=()=>send({loot:{salvageUnfavoredLowRank:true}});
  salvageUnalignedMythicBtn=document.createElement('button');salvageUnalignedMythicBtn.type='button';salvageUnalignedMythicBtn.id='g69-salvage-unaligned-mythic';salvageUnalignedMythicBtn.hidden=true;
  salvageUnalignedMythicBtn.onclick=()=>send({loot:{salvageUnalignedMythic:true}});
  salvageUnfavoredEpicBtn=document.createElement('button');salvageUnfavoredEpicBtn.type='button';salvageUnfavoredEpicBtn.id='g68-salvage-unfavored-epic';salvageUnfavoredEpicBtn.hidden=true;
  salvageUnfavoredEpicBtn.onclick=()=>send({loot:{salvageUnfavoredEpic:true}});
  salvageUnfavoredLegBtn=document.createElement('button');salvageUnfavoredLegBtn.type='button';salvageUnfavoredLegBtn.id='g67-salvage-unfavored-leg';salvageUnfavoredLegBtn.hidden=true;
  salvageUnfavoredLegBtn.onclick=()=>send({loot:{salvageUnfavoredLegendary:true}});
  salvageUnawakenedBtn=document.createElement('button');salvageUnawakenedBtn.type='button';salvageUnawakenedBtn.id='g66-salvage-unawakened';salvageUnawakenedBtn.hidden=true;
  salvageUnawakenedBtn.onclick=()=>send({loot:{salvageUnawakened:true}});
  salvageUnfavoredBtn=document.createElement('button');salvageUnfavoredBtn.type='button';salvageUnfavoredBtn.id='g65-salvage-unfavored';salvageUnfavoredBtn.hidden=true;
  salvageUnfavoredBtn.onclick=()=>send({loot:{salvageUnfavored:true}});
  salvageLowStageBtn=document.createElement('button');salvageLowStageBtn.type='button';salvageLowStageBtn.id='g64-salvage-low-stage';salvageLowStageBtn.hidden=true;
  salvageLowStageBtn.onclick=()=>send({loot:{salvageLowStage:true}});
  salvageLowRankBtn=document.createElement('button');salvageLowRankBtn.type='button';salvageLowRankBtn.id='g63-salvage-low-rank';salvageLowRankBtn.hidden=true;
  salvageLowRankBtn.onclick=()=>send({loot:{salvageLowRank:true}});
  salvageWeakAffixBtn=document.createElement('button');salvageWeakAffixBtn.type='button';salvageWeakAffixBtn.id='g62-salvage-weak-affix';salvageWeakAffixBtn.hidden=true;
  salvageWeakAffixBtn.onclick=()=>send({loot:{salvageWeakAffix:true}});
  salvageDupBtn=document.createElement('button');salvageDupBtn.type='button';salvageDupBtn.id='g61-salvage-dups';salvageDupBtn.hidden=true;
  salvageDupBtn.onclick=()=>send({loot:{salvageDuplicates:true}});
  salvageUnaffixedBtn=document.createElement('button');salvageUnaffixedBtn.type='button';salvageUnaffixedBtn.id='g60-salvage-unaffixed';salvageUnaffixedBtn.hidden=true;
  salvageUnaffixedBtn.onclick=()=>send({loot:{salvageUnaffixed:true}});
  salvageOffSetBtn=document.createElement('button');salvageOffSetBtn.type='button';salvageOffSetBtn.id='g59-salvage-offset';salvageOffSetBtn.hidden=true;
  salvageOffSetBtn.onclick=()=>send({loot:{salvageOffSet:true}});
  salvageMythicBtn=document.createElement('button');salvageMythicBtn.type='button';salvageMythicBtn.id='g58-salvage-mythic';salvageMythicBtn.hidden=true;
  salvageMythicBtn.onclick=()=>send({loot:{salvageBelowMythic:true}});
  salvageEpicBtn=document.createElement('button');salvageEpicBtn.type='button';salvageEpicBtn.id='g57-salvage-epic';salvageEpicBtn.hidden=true;
  salvageEpicBtn.onclick=()=>send({loot:{salvageBelowLegendary:true}});
  salvageLowBtn=document.createElement('button');salvageLowBtn.type='button';salvageLowBtn.id='g56-salvage-low';salvageLowBtn.hidden=true;
  salvageLowBtn.onclick=()=>send({loot:{salvageBelowEpic:true}});
  salvageAllBtn=document.createElement('button');salvageAllBtn.type='button';salvageAllBtn.id='g48-salvage-all';salvageAllBtn.hidden=true;
  salvageAllBtn.onclick=()=>send({loot:{salvageUnlocked:true}});
  craftBtn.parentNode.insertBefore(salvageAllBtn,craftBtn.nextSibling);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowMythicWeakBtn,salvageAllBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowLegWeakBtn,salvageUnfavoredBelowMythicWeakBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowEpicWeakBtn,salvageUnfavoredBelowLegWeakBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowMythicUnaffixedBtn,salvageUnfavoredBelowEpicWeakBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowLegUnaffixedBtn,salvageUnfavoredBelowMythicUnaffixedBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowEpicUnaffixedBtn,salvageUnfavoredBelowLegUnaffixedBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowMythicHighRankBtn,salvageUnfavoredBelowEpicUnaffixedBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowMythicLowRankBtn,salvageUnfavoredBelowMythicHighRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowLegHighRankBtn,salvageUnfavoredBelowMythicLowRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowLegLowRankBtn,salvageUnfavoredBelowLegHighRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowEpicHighRankBtn,salvageUnfavoredBelowLegLowRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowEpicLowRankBtn,salvageUnfavoredBelowEpicHighRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredLowRankStrongBtn,salvageUnfavoredBelowEpicLowRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredHighRankStrongBtn,salvageUnfavoredLowRankStrongBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredHighStageLowRankBtn,salvageUnfavoredHighRankStrongBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredHighStageStrongBtn,salvageUnfavoredHighStageLowRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredHighStageWeakBtn,salvageUnfavoredHighStageStrongBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredHighStageHighRankBtn,salvageUnfavoredHighStageWeakBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredLowStageStrongBtn,salvageUnfavoredHighStageHighRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredLowStageHighRankBtn,salvageUnfavoredLowStageStrongBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredHighRankWeakBtn,salvageUnfavoredLowStageHighRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredLowRankWeakBtn,salvageUnfavoredHighRankWeakBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredHighStageBtn,salvageUnfavoredLowRankWeakBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredLowStageWeakBtn,salvageUnfavoredHighStageBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredLowStageRankBtn,salvageUnfavoredLowStageWeakBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredHighRankBtn,salvageUnfavoredLowStageRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnalignedEpicLegBtn,salvageUnfavoredHighRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowMythicBtn,salvageUnalignedEpicLegBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowLegBtn,salvageUnfavoredBelowMythicBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBelowEpicBtn,salvageUnfavoredBelowLegBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredWeakAffixBtn,salvageUnfavoredBelowEpicBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredLowStageBtn,salvageUnfavoredWeakAffixBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredLowRankBtn,salvageUnfavoredLowStageBtn);
  craftBtn.parentNode.insertBefore(salvageUnalignedMythicBtn,salvageUnfavoredLowRankBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredEpicBtn,salvageUnalignedMythicBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredLegBtn,salvageUnfavoredEpicBtn);
  craftBtn.parentNode.insertBefore(salvageUnawakenedBtn,salvageUnfavoredLegBtn);
  craftBtn.parentNode.insertBefore(salvageUnfavoredBtn,salvageUnawakenedBtn);
  craftBtn.parentNode.insertBefore(salvageLowStageBtn,salvageUnfavoredBtn);
  craftBtn.parentNode.insertBefore(salvageLowRankBtn,salvageLowStageBtn);
  craftBtn.parentNode.insertBefore(salvageWeakAffixBtn,salvageLowRankBtn);
  craftBtn.parentNode.insertBefore(salvageDupBtn,salvageWeakAffixBtn);
  craftBtn.parentNode.insertBefore(salvageUnaffixedBtn,salvageDupBtn);
  craftBtn.parentNode.insertBefore(salvageOffSetBtn,salvageUnaffixedBtn);
  craftBtn.parentNode.insertBefore(salvageMythicBtn,salvageOffSetBtn);
  craftBtn.parentNode.insertBefore(salvageEpicBtn,salvageMythicBtn);
  craftBtn.parentNode.insertBefore(salvageLowBtn,salvageEpicBtn);
  craftBtn.parentNode.insertBefore(alignSetBtn,salvageLowBtn);
  craftBtn.parentNode.insertBefore(awakenAllBtn,alignSetBtn);
  craftBtn.parentNode.insertBefore(upgradeEquippedBtn,awakenAllBtn);
  craftBtn.parentNode.insertBefore(craftWeakestBtn,upgradeEquippedBtn);
  craftBtn.parentNode.insertBefore(fillEmptyBtn,craftWeakestBtn);
 }
 policy.onchange=()=>send({loot:{gearPolicy:policy.value}});
 function applyFilter(){for(const [id,row] of rows){const i=lastLoot?.items.find(x=>x.id===id);row.node.hidden=!!i&&!(filter.value==='all'||filter.value==='equipped'&&i.equipped||filter.value==='locked'&&i.locked||filter.value==='legendary'&&i.rarity>=4);}}
 filter.onchange=applyFilter;
 for(const slot of slots){const o=document.createElement('option');o.value=slot;o.textContent=slot;craft.append(o);}
 equip.onchange=()=>send({loot:{autoEquip:equip.checked}});salvage.onchange=()=>send({loot:{autoSalvage:salvage.checked}});
 craftBtn.onclick=()=>send({loot:{craft:craft.value}});
 function setAffixes(x){if(affix.options.length)return;for(const a of x.affixes){const o=document.createElement('option');o.value=a.id;o.textContent=a.name+' (+'+a.value+' '+a.stat+')';affix.append(o);}}
 function update(s,interactive){
  const x=s?.idle?.loot;lastLoot=x??null;root.hidden=!x;if(!x)return;
  const expanded=!!x.sets;by('loot-build-controls').hidden=!expanded;
  if(expanded){
   policy.value=x.gearPolicy;policy.disabled=!interactive;setAffixes(x);affix.disabled=!interactive;
   text(by('loot-sets'),x.sets.map(q=>q.name+' '+q.pieces+'/'+(q.active?(q.overdriveRequired??5):q.required)+(q.overdrive?' OVERDRIVE +'+q.value+' '+q.stat+(q.overdriveStat?' & +'+q.overdriveValue+' '+q.overdriveStat:''):q.active?' ACTIVE +'+q.value+' '+q.stat:'')).join(' · '));
  }
  const canCraft=x.materials>=x.craftCost;
  const emptySlots=x.slots.filter(sl=>sl.id===null).length;
  const upgradableEquipped=x.items.filter(i=>i.equipped&&i.canUpgrade).length;
  const awakableEquipped=x.items.filter(i=>i.equipped&&i.canAwaken).length;
  const awakable=x.items.filter(i=>i.canAwaken).length;
  setSummary(canCraft||upgradableEquipped>0||awakable>0);
  text(by('loot-summary'),x.items.length+'/'+x.capacity+' items · '+x.materials+' materials · '+x.drops+' drops');
  text(by('loot-notice'),notice&&notice.runId===s.runId&&s.tick<=notice.until?notice.text:'');
  equip.checked=x.autoEquip;salvage.checked=x.autoSalvage;equip.disabled=salvage.disabled=craft.disabled=!interactive;
  craftBtn.disabled=!interactive||!canCraft;craftBtn.dataset.affordable=String(canCraft);
  const activeStage=s.idle?.farmStage??s.idle?.stage??1;
  const craftTier=expanded&&activeStage>=75?'Craft Mythic · ':expanded&&activeStage>=40?'Craft Legendary · ':'Craft · ';
  text(craftBtn,craftTier+x.craftCost+' materials');
  if(fillEmptyBtn){
   const canFill=emptySlots>0&&canCraft;
   fillEmptyBtn.hidden=!expanded||emptySlots===0;
   fillEmptyBtn.disabled=!interactive||!canFill;
   fillEmptyBtn.dataset.affordable=String(canFill);
   text(fillEmptyBtn,'Fill '+emptySlots+' Empty Slots');
  }
  if(craftWeakestBtn){
   craftWeakestBtn.hidden=!expanded||emptySlots>0;
   craftWeakestBtn.disabled=!interactive||!canCraft;
   craftWeakestBtn.dataset.affordable=String(canCraft);
   text(craftWeakestBtn,'Craft Weakest Slot ('+x.craftCost+'m)');
  }
  if(upgradeEquippedBtn){
   upgradeEquippedBtn.hidden=!expanded;
   upgradeEquippedBtn.disabled=!interactive||upgradableEquipped===0;
   upgradeEquippedBtn.dataset.affordable=String(upgradableEquipped>0);
   text(upgradeEquippedBtn,upgradableEquipped>0?'Upgrade Equipped ('+upgradableEquipped+')':'Upgrade Equipped');
  }
  if(awakenAllBtn){
   awakenAllBtn.hidden=!expanded||awakableEquipped===0;
   awakenAllBtn.disabled=!interactive||awakableEquipped===0;
   awakenAllBtn.dataset.affordable=String(awakableEquipped>0);
   text(awakenAllBtn,'Awaken Equipped ('+awakableEquipped+' · '+(x.awakenCost??50)+'m)');
  }
  if(alignSetBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const misaligned=favored?x.items.filter(i=>i.equipped&&i.rarity>=4&&(!i.affix||!favored.includes(i.affix))).length:0;
   const canAlign=misaligned>0&&x.materials>=(x.reforgeCost??35);
   alignSetBtn.hidden=!expanded||!favored;
   alignSetBtn.disabled=!interactive||!canAlign;
   alignSetBtn.dataset.affordable=String(canAlign);
   text(alignSetBtn,misaligned>0?'Align Set ('+misaligned+' · '+(x.reforgeCost??35)+'m)':'Set Aligned');
  }
  if(salvageUnfavoredBelowMythicWeakBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowMythicWeakCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.affixInfo&&i.affixInfo.value<=8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredBelowMythicWeakBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowMythicWeakBtn.disabled=!interactive||unfavBelowMythicWeakCount===0;
   text(salvageUnfavoredBelowMythicWeakBtn,'Salvage Unfavored <Mythic Weak ('+unfavBelowMythicWeakCount+')');
  }
  if(salvageUnfavoredBelowLegWeakBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowLegWeakCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<4&&i.affixInfo&&i.affixInfo.value<=8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredBelowLegWeakBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowLegWeakBtn.disabled=!interactive||unfavBelowLegWeakCount===0;
   text(salvageUnfavoredBelowLegWeakBtn,'Salvage Unfavored <Leg Weak ('+unfavBelowLegWeakCount+')');
  }
  if(salvageUnfavoredBelowEpicWeakBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowEpicWeakCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<3&&i.affixInfo&&i.affixInfo.value<=8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredBelowEpicWeakBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowEpicWeakBtn.disabled=!interactive||unfavBelowEpicWeakCount===0;
   text(salvageUnfavoredBelowEpicWeakBtn,'Salvage Unfavored <Epic Weak ('+unfavBelowEpicWeakCount+')');
  }
  if(salvageUnfavoredBelowMythicUnaffixedBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowMythicUnaffixedCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&!i.affix&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowMythicUnaffixedBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowMythicUnaffixedBtn.disabled=!interactive||unfavBelowMythicUnaffixedCount===0;
   text(salvageUnfavoredBelowMythicUnaffixedBtn,'Salvage Unfavored <Mythic Unaffixed ('+unfavBelowMythicUnaffixedCount+')');
  }
  if(salvageUnfavoredBelowLegUnaffixedBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowLegUnaffixedCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<4&&!i.affix&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowLegUnaffixedBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowLegUnaffixedBtn.disabled=!interactive||unfavBelowLegUnaffixedCount===0;
   text(salvageUnfavoredBelowLegUnaffixedBtn,'Salvage Unfavored <Leg Unaffixed ('+unfavBelowLegUnaffixedCount+')');
  }
  if(salvageUnfavoredBelowEpicUnaffixedBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowEpicUnaffixedCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<3&&!i.affix&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowEpicUnaffixedBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowEpicUnaffixedBtn.disabled=!interactive||unfavBelowEpicUnaffixedCount===0;
   text(salvageUnfavoredBelowEpicUnaffixedBtn,'Salvage Unfavored <Epic Unaffixed ('+unfavBelowEpicUnaffixedCount+')');
  }
  if(salvageUnfavoredBelowMythicHighRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowMythicHighRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.rank>=3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowMythicHighRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowMythicHighRankBtn.disabled=!interactive||unfavBelowMythicHighRankCount===0;
   text(salvageUnfavoredBelowMythicHighRankBtn,'Salvage Unfavored <Mythic R>=3 ('+unfavBelowMythicHighRankCount+')');
  }
  if(salvageUnfavoredBelowMythicLowRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowMythicLowRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.rank<3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowMythicLowRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowMythicLowRankBtn.disabled=!interactive||unfavBelowMythicLowRankCount===0;
   text(salvageUnfavoredBelowMythicLowRankBtn,'Salvage Unfavored <Mythic R<3 ('+unfavBelowMythicLowRankCount+')');
  }
  if(salvageUnfavoredBelowLegHighRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowLegHighRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<4&&i.rank>=3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowLegHighRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowLegHighRankBtn.disabled=!interactive||unfavBelowLegHighRankCount===0;
   text(salvageUnfavoredBelowLegHighRankBtn,'Salvage Unfavored <Leg R>=3 ('+unfavBelowLegHighRankCount+')');
  }
  if(salvageUnfavoredBelowLegLowRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowLegLowRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<4&&i.rank<3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowLegLowRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowLegLowRankBtn.disabled=!interactive||unfavBelowLegLowRankCount===0;
   text(salvageUnfavoredBelowLegLowRankBtn,'Salvage Unfavored <Leg R<3 ('+unfavBelowLegLowRankCount+')');
  }
  if(salvageUnfavoredBelowEpicHighRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowEpicHighRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<3&&i.rank>=3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowEpicHighRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowEpicHighRankBtn.disabled=!interactive||unfavBelowEpicHighRankCount===0;
   text(salvageUnfavoredBelowEpicHighRankBtn,'Salvage Unfavored <Epic R>=3 ('+unfavBelowEpicHighRankCount+')');
  }
  if(salvageUnfavoredBelowEpicLowRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowEpicLowRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<3&&i.rank<3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowEpicLowRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowEpicLowRankBtn.disabled=!interactive||unfavBelowEpicLowRankCount===0;
   text(salvageUnfavoredBelowEpicLowRankBtn,'Salvage Unfavored <Epic R<3 ('+unfavBelowEpicLowRankCount+')');
  }
  if(salvageUnfavoredLowRankStrongBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavLowRankStrongCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.rank<3&&i.affixInfo&&i.affixInfo.value>8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredLowRankStrongBtn.hidden=!expanded||!favored;
   salvageUnfavoredLowRankStrongBtn.disabled=!interactive||unfavLowRankStrongCount===0;
   text(salvageUnfavoredLowRankStrongBtn,'Salvage Unfavored R<3 Strong ('+unfavLowRankStrongCount+')');
  }
  if(salvageUnfavoredHighRankStrongBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavHighRankStrongCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.rank>=3&&i.affixInfo&&i.affixInfo.value>8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredHighRankStrongBtn.hidden=!expanded||!favored;
   salvageUnfavoredHighRankStrongBtn.disabled=!interactive||unfavHighRankStrongCount===0;
   text(salvageUnfavoredHighRankStrongBtn,'Salvage Unfavored R>=3 Strong ('+unfavHighRankStrongCount+')');
  }
  if(salvageUnfavoredHighStageLowRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavHighStageLowRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage>=cutoff&&i.rank<3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredHighStageLowRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredHighStageLowRankBtn.disabled=!interactive||unfavHighStageLowRankCount===0;
   text(salvageUnfavoredHighStageLowRankBtn,'Salvage Unfavored S>='+cutoff+' R<3 ('+unfavHighStageLowRankCount+')');
  }
  if(salvageUnfavoredHighStageStrongBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavHighStageStrongCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage>=cutoff&&i.affixInfo&&i.affixInfo.value>8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredHighStageStrongBtn.hidden=!expanded||!favored;
   salvageUnfavoredHighStageStrongBtn.disabled=!interactive||unfavHighStageStrongCount===0;
   text(salvageUnfavoredHighStageStrongBtn,'Salvage Unfavored S>='+cutoff+' Strong ('+unfavHighStageStrongCount+')');
  }
  if(salvageUnfavoredHighStageWeakBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavHighStageWeakCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage>=cutoff&&i.affixInfo&&i.affixInfo.value<=8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredHighStageWeakBtn.hidden=!expanded||!favored;
   salvageUnfavoredHighStageWeakBtn.disabled=!interactive||unfavHighStageWeakCount===0;
   text(salvageUnfavoredHighStageWeakBtn,'Salvage Unfavored S>='+cutoff+' Weak ('+unfavHighStageWeakCount+')');
  }
  if(salvageUnfavoredHighStageHighRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavHighStageHighRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage>=cutoff&&i.rank>=3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredHighStageHighRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredHighStageHighRankBtn.disabled=!interactive||unfavHighStageHighRankCount===0;
   text(salvageUnfavoredHighStageHighRankBtn,'Salvage Unfavored S>='+cutoff+' R>=3 ('+unfavHighStageHighRankCount+')');
  }
  if(salvageUnfavoredLowStageStrongBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavLowStageStrongCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage<cutoff&&i.affixInfo&&i.affixInfo.value>8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredLowStageStrongBtn.hidden=!expanded||!favored;
   salvageUnfavoredLowStageStrongBtn.disabled=!interactive||unfavLowStageStrongCount===0;
   text(salvageUnfavoredLowStageStrongBtn,'Salvage Unfavored S<'+cutoff+' Strong ('+unfavLowStageStrongCount+')');
  }
  if(salvageUnfavoredLowStageHighRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavLowStageHighRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage<cutoff&&i.rank>=3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredLowStageHighRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredLowStageHighRankBtn.disabled=!interactive||unfavLowStageHighRankCount===0;
   text(salvageUnfavoredLowStageHighRankBtn,'Salvage Unfavored S<'+cutoff+' R>=3 ('+unfavLowStageHighRankCount+')');
  }
  if(salvageUnfavoredHighRankWeakBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavHighRankWeakCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.rank>=3&&i.affixInfo&&i.affixInfo.value<=8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredHighRankWeakBtn.hidden=!expanded||!favored;
   salvageUnfavoredHighRankWeakBtn.disabled=!interactive||unfavHighRankWeakCount===0;
   text(salvageUnfavoredHighRankWeakBtn,'Salvage Unfavored R>=3 Weak ('+unfavHighRankWeakCount+')');
  }
  if(salvageUnfavoredLowRankWeakBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavLowRankWeakCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.rank<3&&i.affixInfo&&i.affixInfo.value<=8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredLowRankWeakBtn.hidden=!expanded||!favored;
   salvageUnfavoredLowRankWeakBtn.disabled=!interactive||unfavLowRankWeakCount===0;
   text(salvageUnfavoredLowRankWeakBtn,'Salvage Unfavored R<3 Weak ('+unfavLowRankWeakCount+')');
  }
  if(salvageUnfavoredHighStageBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavHighStageCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage>=cutoff&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredHighStageBtn.hidden=!expanded||!favored;
   salvageUnfavoredHighStageBtn.disabled=!interactive||unfavHighStageCount===0;
   text(salvageUnfavoredHighStageBtn,'Salvage Unfavored S>='+cutoff+' ('+unfavHighStageCount+')');
  }
  if(salvageUnfavoredLowStageWeakBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavLowStageWeakCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage<cutoff&&i.affixInfo&&i.affixInfo.value<=8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredLowStageWeakBtn.hidden=!expanded||!favored;
   salvageUnfavoredLowStageWeakBtn.disabled=!interactive||unfavLowStageWeakCount===0;
   text(salvageUnfavoredLowStageWeakBtn,'Salvage Unfavored S<'+cutoff+' Weak ('+unfavLowStageWeakCount+')');
  }
  if(salvageUnfavoredLowStageRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavLowStageRankCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage<cutoff&&i.rank<3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredLowStageRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredLowStageRankBtn.disabled=!interactive||unfavLowStageRankCount===0;
   text(salvageUnfavoredLowStageRankBtn,'Salvage Unfavored S<'+cutoff+' R<3 ('+unfavLowStageRankCount+')');
  }
  if(salvageUnfavoredHighRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavHighCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.rank>=3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredHighRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredHighRankBtn.disabled=!interactive||unfavHighCount===0;
   text(salvageUnfavoredHighRankBtn,'Salvage Unfavored R>=3 ('+unfavHighCount+')');
  }
  if(salvageUnalignedEpicLegBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unalignedEpicLegCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&(i.rarity===3||i.rarity===4)&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnalignedEpicLegBtn.hidden=!expanded||!favored;
   salvageUnalignedEpicLegBtn.disabled=!interactive||unalignedEpicLegCount===0;
   text(salvageUnalignedEpicLegBtn,'Salvage Unaligned Epic/Leg ('+unalignedEpicLegCount+')');
  }
  if(salvageUnfavoredBelowMythicBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowMythicCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowMythicBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowMythicBtn.disabled=!interactive||unfavBelowMythicCount===0;
   text(salvageUnfavoredBelowMythicBtn,'Salvage Unfavored <Mythic ('+unfavBelowMythicCount+')');
  }
  if(salvageUnfavoredBelowLegBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavBelowLegCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<4&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowLegBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowLegBtn.disabled=!interactive||unfavBelowLegCount===0;
   text(salvageUnfavoredBelowLegBtn,'Salvage Unfavored <Leg ('+unfavBelowLegCount+')');
  }
  if(salvageUnfavoredBelowEpicBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavLowRarityCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBelowEpicBtn.hidden=!expanded||!favored;
   salvageUnfavoredBelowEpicBtn.disabled=!interactive||unfavLowRarityCount===0;
   text(salvageUnfavoredBelowEpicBtn,'Salvage Unfavored <Epic ('+unfavLowRarityCount+')');
  }
  if(salvageUnfavoredWeakAffixBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavWeakCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.affixInfo&&i.affixInfo.value<=8&&!favored.includes(i.affix)).length:0;
   salvageUnfavoredWeakAffixBtn.hidden=!expanded||!favored;
   salvageUnfavoredWeakAffixBtn.disabled=!interactive||unfavWeakCount===0;
   text(salvageUnfavoredWeakAffixBtn,'Salvage Unfavored Weak ('+unfavWeakCount+')');
  }
  if(salvageUnfavoredLowStageBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const cutoff=Math.max(1,activeStage-15);
   const unfavLowStageCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage<cutoff&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredLowStageBtn.hidden=!expanded||!favored;
   salvageUnfavoredLowStageBtn.disabled=!interactive||unfavLowStageCount===0;
   text(salvageUnfavoredLowStageBtn,'Salvage Unfavored S<'+cutoff+' ('+unfavLowStageCount+')');
  }
  if(salvageUnfavoredLowRankBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavLowCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.rank<3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredLowRankBtn.hidden=!expanded||!favored;
   salvageUnfavoredLowRankBtn.disabled=!interactive||unfavLowCount===0;
   text(salvageUnfavoredLowRankBtn,'Salvage Unfavored R<3 ('+unfavLowCount+')');
  }
  if(salvageUnalignedMythicBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unalignedMythicCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity===5&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnalignedMythicBtn.hidden=!expanded||!favored;
   salvageUnalignedMythicBtn.disabled=!interactive||unalignedMythicCount===0;
   text(salvageUnalignedMythicBtn,'Salvage Unaligned Mythic ('+unalignedMythicCount+')');
  }
  if(salvageUnfavoredEpicBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavEpicCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity===3&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredEpicBtn.hidden=!expanded||!favored;
   salvageUnfavoredEpicBtn.disabled=!interactive||unfavEpicCount===0;
   text(salvageUnfavoredEpicBtn,'Salvage Unfavored Epic ('+unfavEpicCount+')');
  }
  if(salvageUnfavoredLegBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavLegCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity===4&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredLegBtn.hidden=!expanded||!favored;
   salvageUnfavoredLegBtn.disabled=!interactive||unfavLegCount===0;
   text(salvageUnfavoredLegBtn,'Salvage Unfavored Leg ('+unfavLegCount+')');
  }
  if(salvageUnawakenedBtn){
   const unawakCount=x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<4&&!(i.rarity===3&&i.rank>=5)).length;
   salvageUnawakenedBtn.hidden=!expanded;
   salvageUnawakenedBtn.disabled=!interactive||unawakCount===0;
   text(salvageUnawakenedBtn,'Salvage Unawakened ('+unawakCount+')');
  }
  if(salvageUnfavoredBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const unfavCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageUnfavoredBtn.hidden=!expanded||!favored;
   salvageUnfavoredBtn.disabled=!interactive||unfavCount===0;
   text(salvageUnfavoredBtn,'Salvage Unfavored ('+unfavCount+')');
  }
  if(salvageLowStageBtn){
   const cutoff=Math.max(1,activeStage-15);
   const lowStageCount=x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.stage<cutoff).length;
   salvageLowStageBtn.hidden=!expanded;
   salvageLowStageBtn.disabled=!interactive||lowStageCount===0;
   text(salvageLowStageBtn,'Salvage Stage <'+cutoff+' ('+lowStageCount+')');
  }
  if(salvageLowRankBtn){
   const lowRankCount=x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.rank<3).length;
   salvageLowRankBtn.hidden=!expanded;
   salvageLowRankBtn.disabled=!interactive||lowRankCount===0;
   text(salvageLowRankBtn,'Salvage Rank <3 ('+lowRankCount+')');
  }
  if(salvageWeakAffixBtn){
   const weakCount=x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5&&i.affixInfo&&i.affixInfo.value<=8).length;
   salvageWeakAffixBtn.hidden=!expanded;
   salvageWeakAffixBtn.disabled=!interactive||weakCount===0;
   text(salvageWeakAffixBtn,'Salvage Weak Affix ('+weakCount+')');
  }
  if(salvageDupBtn){
   const dupCount=x.items.filter(i=>{if(i.equipped||i.locked)return false;const eq=x.items.find(e=>e.equipped&&e.slot===i.slot);return !!eq&&(i.rarity+i.rank)<=(eq.rarity+eq.rank);}).length;
   salvageDupBtn.hidden=!expanded;
   salvageDupBtn.disabled=!interactive||dupCount===0;
   text(salvageDupBtn,'Salvage Duplicates ('+dupCount+')');
  }
  if(salvageUnaffixedBtn){
   const unaffixedCount=x.items.filter(i=>!i.equipped&&!i.locked&&!i.affix).length;
   salvageUnaffixedBtn.hidden=!expanded;
   salvageUnaffixedBtn.disabled=!interactive||unaffixedCount===0;
   text(salvageUnaffixedBtn,'Salvage Unaffixed ('+unaffixedCount+')');
  }
  if(salvageOffSetBtn){
   const favored=policyAffixes[x.gearPolicy]??null;
   const offCount=favored?x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity>=4&&(!i.affix||!favored.includes(i.affix))).length:0;
   salvageOffSetBtn.hidden=!expanded||!favored;
   salvageOffSetBtn.disabled=!interactive||offCount===0;
   text(salvageOffSetBtn,'Salvage Off-Set ('+offCount+')');
  }
  if(salvageLowBtn){
   const lowCount=x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<3).length;
   salvageLowBtn.hidden=!expanded;
   salvageLowBtn.disabled=!interactive||lowCount===0;
   text(salvageLowBtn,'Salvage <Epic ('+lowCount+')');
  }
  if(salvageEpicBtn){
   const epicCount=x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<4).length;
   salvageEpicBtn.hidden=!expanded;
   salvageEpicBtn.disabled=!interactive||epicCount===0;
   text(salvageEpicBtn,'Salvage <Legendary ('+epicCount+')');
  }
  if(salvageMythicBtn){
   const mythicCount=x.items.filter(i=>!i.equipped&&!i.locked&&i.rarity<5).length;
   salvageMythicBtn.hidden=!expanded;
   salvageMythicBtn.disabled=!interactive||mythicCount===0;
   text(salvageMythicBtn,'Salvage <Mythic ('+mythicCount+')');
  }
  if(salvageAllBtn){
   const salvageable=x.items.filter(i=>!i.equipped&&!i.locked).length;
   salvageAllBtn.hidden=!expanded;
   salvageAllBtn.disabled=!interactive||salvageable===0;
   text(salvageAllBtn,'Salvage Unprotected ('+salvageable+')');
  }
  text(by('loot-equipped'),x.slots.map(slot=>{const item=x.items.find(i=>i.id===slot.id);return slot.slot+': '+(item?item.name+' +'+item.rank+' ('+item.stat+' +'+item.value+(item.affixInfo?' · '+item.affixInfo.name+' '+item.affixInfo.stat+' +'+item.affixInfo.value:'')+')':'—');}).join('\n'));
  for(const [id,row] of rows)if(!x.items.some(i=>i.id===id)){row.node.remove();rows.delete(id);}
  for(const item of x.items){
   let row=rows.get(item.id);
   if(!row){
    const node=document.createElement('div'),label=document.createElement('strong'),actions=document.createElement('div');
    node.className='loot-row';node.append(label,actions);list.append(node);
    const buttons={};for(const key of ['equip','upgrade','awaken','salvage','lock','reforge']){const b=document.createElement('button');b.type='button';b.dataset.lootAction=key;b.dataset.itemId=String(item.id);b.onclick=()=>send({loot:key==='reforge'?{reforge:{id:item.id,affix:affix.value}}:{[key]:item.id}});actions.append(b);buttons[key]=b;}
    row={node,label,...buttons};rows.set(item.id,row);
   }
   const rarityTag=rarityNames[item.rarity]??'Common';
   row.label.style.color=colors[item.rarity]??colors[0];
   text(row.label,'['+rarityTag+'] '+item.name+' +'+item.rank+' · '+item.stat+' +'+item.value+' · S'+item.stage+(item.affixInfo?' · '+item.affixInfo.name+' '+item.affixInfo.stat+' +'+item.affixInfo.value:''));
   text(row.equip,item.equipped?'Equipped':'Equip');text(row.upgrade,'Upgrade '+item.upgradeCost);text(row.salvage,'Salvage +'+item.salvageValue);
   row.equip.disabled=!interactive||item.equipped;row.upgrade.disabled=!interactive||!item.canUpgrade;row.upgrade.dataset.affordable=String(!!item.canUpgrade);row.salvage.disabled=!interactive||item.equipped||item.locked;
   const showAwaken=expanded&&item.rank>=5&&item.rarity>=3&&item.rarity<5;
   row.awaken.hidden=!showAwaken;row.awaken.disabled=!interactive||!item.canAwaken;row.awaken.dataset.affordable=String(!!item.canAwaken);
   text(row.awaken,'Awaken '+(x.awakenCost??50));
   row.lock.hidden=!expanded;row.reforge.hidden=!expanded||item.rarity<4;row.lock.disabled=!interactive;row.reforge.disabled=!interactive||!item.canReforge;
   text(row.lock,item.locked?'Unlock':'Protect');text(row.reforge,'Reforge '+(x.reforgeCost??0));
  }
  applyFilter();
 }
 function setSummary(ready){text(summary,ready?'Equipment & Crafting · Upgrades ready':'Equipment & Crafting');}
 function consume(s,events){if(!s?.idle?.loot)return;for(const e of events)if(e.kind==='lootInventoryFull')notice={runId:s.runId,until:s.tick+240,text:'Inventory full — all remaining items protected'};else if(e.kind==='lootAwakened')notice={runId:s.runId,until:s.tick+240,text:'GEAR AWAKENED → '+(rarityNames[e.rarity]??'Mythic')};else if(e.kind==='lootReforged')notice={runId:s.runId,until:s.tick+240,text:'AFFIX REFORGED'};else if(e.kind==='lootDropped'||e.kind==='lootCrafted')notice={runId:s.runId,until:s.tick+240,text:(e.kind==='lootDropped'?'LOOT: ':'CRAFTED: ')+(rarityNames[e.item.rarity]??'Common')+' '+e.item.slot};}
 return {update,consume,reset(){notice=null;lastLoot=null;filter.value='all';root.hidden=true;for(const row of rows.values())row.node.remove();rows.clear();}};
}
