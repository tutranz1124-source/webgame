// Bounded inventory UI. All mutations are run-scoped simulation commands.
const slots=['weapon','head','body','hands','feet','ring','amulet'];
const colors=['#d4d4d4','#80cc91','#80b8ff','#c59aee','#f2c66e','#ff9292'];
const rarityNames=['Common','Uncommon','Rare','Epic','Legendary','Mythic'];
const text=(n,v)=>{if(n&&n.textContent!==v)n.textContent=v;};
export function createLootView(document,send){
 const by=id=>document.getElementById(id),root=by('loot-panel'),list=by('loot-items'),craft=by('loot-craft-slot'),equip=by('loot-auto-equip'),salvage=by('loot-auto-salvage'),rows=new Map();
 let notice=null,lastLoot=null;const policy=by('loot-gear-policy'),filter=by('loot-filter'),affix=by('loot-reforge-affix');
 const summary=root?.querySelector?.('summary'),craftBtn=by('loot-craft');
 let salvageAllBtn=null,upgradeEquippedBtn=null,fillEmptyBtn=null;
 if(typeof document.createElement==='function'&&craftBtn?.parentNode){
  fillEmptyBtn=document.createElement('button');fillEmptyBtn.type='button';fillEmptyBtn.id='g52-craft-missing';fillEmptyBtn.hidden=true;
  fillEmptyBtn.onclick=()=>send({loot:{craftMissing:true}});
  upgradeEquippedBtn=document.createElement('button');upgradeEquippedBtn.type='button';upgradeEquippedBtn.id='g50-upgrade-equipped';upgradeEquippedBtn.hidden=true;
  upgradeEquippedBtn.onclick=()=>send({loot:{upgradeEquipped:true}});
  salvageAllBtn=document.createElement('button');salvageAllBtn.type='button';salvageAllBtn.id='g48-salvage-all';salvageAllBtn.hidden=true;
  salvageAllBtn.onclick=()=>send({loot:{salvageUnlocked:true}});
  craftBtn.parentNode.insertBefore(salvageAllBtn,craftBtn.nextSibling);
  craftBtn.parentNode.insertBefore(upgradeEquippedBtn,salvageAllBtn);
  craftBtn.parentNode.insertBefore(fillEmptyBtn,upgradeEquippedBtn);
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
  setSummary(canCraft||upgradableEquipped>0);
  text(by('loot-summary'),x.items.length+'/'+x.capacity+' items · '+x.materials+' materials · '+x.drops+' drops');
  text(by('loot-notice'),notice&&notice.runId===s.runId&&s.tick<=notice.until?notice.text:'');
  equip.checked=x.autoEquip;salvage.checked=x.autoSalvage;equip.disabled=salvage.disabled=craft.disabled=!interactive;
  craftBtn.disabled=!interactive||!canCraft;craftBtn.dataset.affordable=String(canCraft);
  const legCraft=expanded&&(s.idle?.farmStage??s.idle?.stage??1)>=40;
  text(craftBtn,(legCraft?'Craft Legendary · ':'Craft · ')+x.craftCost+' materials');
  if(fillEmptyBtn){
   const canFill=emptySlots>0&&canCraft;
   fillEmptyBtn.hidden=!expanded||emptySlots===0;
   fillEmptyBtn.disabled=!interactive||!canFill;
   fillEmptyBtn.dataset.affordable=String(canFill);
   text(fillEmptyBtn,'Fill '+emptySlots+' Empty Slots');
  }
  if(upgradeEquippedBtn){
   upgradeEquippedBtn.hidden=!expanded;
   upgradeEquippedBtn.disabled=!interactive||upgradableEquipped===0;
   upgradeEquippedBtn.dataset.affordable=String(upgradableEquipped>0);
   text(upgradeEquippedBtn,upgradableEquipped>0?'Upgrade Equipped ('+upgradableEquipped+')':'Upgrade Equipped');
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
    const buttons={};for(const key of ['equip','upgrade','salvage','lock','reforge']){const b=document.createElement('button');b.type='button';b.dataset.lootAction=key;b.dataset.itemId=String(item.id);b.onclick=()=>send({loot:key==='reforge'?{reforge:{id:item.id,affix:affix.value}}:{[key]:item.id}});actions.append(b);buttons[key]=b;}
    row={node,label,...buttons};rows.set(item.id,row);
   }
   const rarityTag=rarityNames[item.rarity]??'Common';
   row.label.style.color=colors[item.rarity]??colors[0];
   text(row.label,'['+rarityTag+'] '+item.name+' +'+item.rank+' · '+item.stat+' +'+item.value+' · S'+item.stage+(item.affixInfo?' · '+item.affixInfo.name+' '+item.affixInfo.stat+' +'+item.affixInfo.value:''));
   text(row.equip,item.equipped?'Equipped':'Equip');text(row.upgrade,'Upgrade '+item.upgradeCost);text(row.salvage,'Salvage +'+item.salvageValue);
   row.equip.disabled=!interactive||item.equipped;row.upgrade.disabled=!interactive||!item.canUpgrade;row.upgrade.dataset.affordable=String(!!item.canUpgrade);row.salvage.disabled=!interactive||item.equipped||item.locked;
   row.lock.hidden=!expanded;row.reforge.hidden=!expanded||item.rarity<4;row.lock.disabled=!interactive;row.reforge.disabled=!interactive||!item.canReforge;
   text(row.lock,item.locked?'Unlock':'Protect');text(row.reforge,'Reforge '+(x.reforgeCost??0));
  }
  applyFilter();
 }
 function setSummary(ready){text(summary,ready?'Equipment & Crafting · Upgrades ready':'Equipment & Crafting');}
 function consume(s,events){if(!s?.idle?.loot)return;for(const e of events)if(e.kind==='lootInventoryFull')notice={runId:s.runId,until:s.tick+240,text:'Inventory full — all remaining items protected'};else if(e.kind==='lootReforged')notice={runId:s.runId,until:s.tick+240,text:'AFFIX REFORGED'};else if(e.kind==='lootDropped'||e.kind==='lootCrafted')notice={runId:s.runId,until:s.tick+240,text:(e.kind==='lootDropped'?'LOOT: ':'CRAFTED: ')+(rarityNames[e.item.rarity]??'Common')+' '+e.item.slot};}
 return {update,consume,reset(){notice=null;lastLoot=null;filter.value='all';root.hidden=true;for(const row of rows.values())row.node.remove();rows.clear();}};
}
