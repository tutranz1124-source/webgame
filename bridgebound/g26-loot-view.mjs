// Bounded inventory UI. All mutations are run-scoped simulation commands.
const slots=['weapon','head','body','hands','feet','ring','amulet'];
const colors=['#d4d4d4','#80cc91','#80b8ff','#c59aee','#f2c66e','#ff9292'];
const text=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
export function createLootView(document,send){
 const by=id=>document.getElementById(id),root=by('loot-panel'),list=by('loot-items'),craft=by('loot-craft-slot'),equip=by('loot-auto-equip'),salvage=by('loot-auto-salvage'),rows=new Map();
 let notice=null;
 for(const slot of slots){const o=document.createElement('option');o.value=slot;o.textContent=slot;craft.append(o);}
 equip.onchange=()=>send({loot:{autoEquip:equip.checked}});salvage.onchange=()=>send({loot:{autoSalvage:salvage.checked}});
 by('loot-craft').onclick=()=>send({loot:{craft:craft.value}});
 function update(s,interactive){
  const x=s?.idle?.loot;root.hidden=!x;if(!x)return;
  text(by('loot-summary'),x.items.length+'/'+x.capacity+' items · '+x.materials+' materials · '+x.drops+' drops');
  text(by('loot-notice'),notice&&notice.runId===s.runId&&s.tick<=notice.until?notice.text:'');
  equip.checked=x.autoEquip;salvage.checked=x.autoSalvage;equip.disabled=salvage.disabled=craft.disabled=!interactive;
  by('loot-craft').disabled=!interactive||x.materials<x.craftCost;
  text(by('loot-craft'),'Craft · '+x.craftCost+' materials');
  text(by('loot-equipped'),x.slots.map(slot=>{const item=x.items.find(i=>i.id===slot.id);return slot.slot+': '+(item?item.name+' +'+item.rank+' ('+item.stat+' +'+item.value+(item.affixInfo?' · '+item.affixInfo.name+' '+item.affixInfo.stat+' +'+item.affixInfo.value:'')+')':'—');}).join('\n'));
  for(const [id,row] of rows)if(!x.items.some(i=>i.id===id)){row.node.remove();rows.delete(id);}
  for(const item of x.items){
   let row=rows.get(item.id);
   if(!row){
    const node=document.createElement('div'),label=document.createElement('strong'),actions=document.createElement('div');
    node.className='loot-row';node.append(label,actions);list.append(node);
    const buttons={};for(const key of ['equip','upgrade','salvage']){const b=document.createElement('button');b.type='button';b.dataset.lootAction=key;b.dataset.itemId=String(item.id);b.onclick=()=>send({loot:{[key]:item.id}});actions.append(b);buttons[key]=b;}
    row={node,label,...buttons};rows.set(item.id,row);
   }
   row.label.style.color=colors[item.rarity]??colors[0];
   text(row.label,item.name+' +'+item.rank+' · '+item.stat+' +'+item.value+' · S'+item.stage+(item.affixInfo?' · '+item.affixInfo.name+' '+item.affixInfo.stat+' +'+item.affixInfo.value:''));
   text(row.equip,item.equipped?'Equipped':'Equip');text(row.upgrade,'Upgrade '+item.upgradeCost);text(row.salvage,'Salvage +'+item.salvageValue);
   row.equip.disabled=!interactive||item.equipped;row.upgrade.disabled=!interactive||!item.canUpgrade;row.salvage.disabled=!interactive||item.equipped;
  }
 }
 function consume(s,events){if(!s?.idle?.loot)return;for(const e of events)if(e.kind==='lootDropped'||e.kind==='lootCrafted')notice={runId:s.runId,until:s.tick+240,text:(e.kind==='lootDropped'?'LOOT: ':'CRAFTED: ')+( ['Common','Uncommon','Rare','Epic','Legendary','Mythic'][e.item.rarity])+' '+e.item.slot};}
 return {update,consume,reset(){notice=null;root.hidden=true;for(const row of rows.values())row.node.remove();rows.clear();}};
}
