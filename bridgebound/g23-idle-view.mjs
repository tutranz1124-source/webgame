// Idle progression HUD: all purchases and policies go through run-scoped core commands.
const stats={attack:'first-contact attack',hp:'max HP',regen:'regen units (0.2 HP/s each)',armor:'armor',gold:'% gold',xp:'% XP',heal:'% level-up recovery',brace:'Brace mitigation',dash:'ticks off Dash cooldown',art:'Art damage',execute:'execute damage',boss:'boss damage'};
const set=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value;};
export const IDLE_LOADOUT_PRESETS=Object.freeze({
 speedFarm:Object.freeze({push:false,preset:'attack',skillPolicy:'economy',autoCast:true,autoDraft:true}),
 bossMelt:Object.freeze({push:true,preset:'balanced',skillPolicy:'combat',autoCast:true,autoDraft:true}),
 balancedAuto:Object.freeze({push:true,adaptiveFarm:true,preset:'balanced',skillPolicy:'survival',autoCast:true,autoDraft:true})
});
function multiBuyCost(baseCost,count,rank,cap){
 const steps=Math.min(count,Math.max(0,cap-rank));
 let sum=0,c=baseCost;
 for(let i=0;i<steps;i++){sum+=Math.ceil(c);c*=1.18;}
 return {steps,sum};
}
export function createIdleView(document,send){
 const by=id=>document.getElementById(id),root=by('idle-panel'),workshop=by('idle-workshop'),skills=by('idle-skills'),preset=by('idle-preset'),push=by('idle-push'),cast=by('idle-auto-cast'),draft=by('idle-auto-draft');
 const shopButtons=new Map(),skillButtons=new Map(),branches=new Map();let notice=null,buyCount=1;
 const farmControls=by('idle-farm-controls');
 const farm=by('idle-farm-stage'),skillPolicy=by('idle-skill-policy'),adaptive=by('idle-adaptive-farm'),bounty=by('idle-bounty');
 adaptive.onchange=()=>send({adaptiveFarm:adaptive.checked});bounty.onchange=()=>send({bounty:bounty.value});let farmMax=0,bountyKeys='';
 farm.onchange=()=>send({farmStage:Number(farm.value)});skillPolicy.onchange=()=>send({skillPolicy:skillPolicy.value});
 let speedFarmBtn=null,bossMeltBtn=null,afkAutoBtn=null,challengeBossBtn=null,spendAllBtn=null,spendSkillsBtn=null;
 const buyModeBtns=[];
 if(typeof document.createElement==='function'&&farmControls?.insertBefore){
  const bar=document.createElement('div');bar.className='g46-presets';
  speedFarmBtn=document.createElement('button');speedFarmBtn.type='button';speedFarmBtn.id='g46-preset-farm';speedFarmBtn.textContent='Speed Farm';
  speedFarmBtn.onclick=()=>send({...IDLE_LOADOUT_PRESETS.speedFarm});
  bossMeltBtn=document.createElement('button');bossMeltBtn.type='button';bossMeltBtn.id='g46-preset-boss';bossMeltBtn.textContent='Boss Push';
  bossMeltBtn.onclick=()=>send({...IDLE_LOADOUT_PRESETS.bossMelt});
  afkAutoBtn=document.createElement('button');afkAutoBtn.type='button';afkAutoBtn.id='g55-preset-afk';afkAutoBtn.textContent='AFK Climb (Adaptive)';
  afkAutoBtn.onclick=()=>send({...IDLE_LOADOUT_PRESETS.balancedAuto});
  challengeBossBtn=document.createElement('button');challengeBossBtn.type='button';challengeBossBtn.id='g49-challenge-boss';challengeBossBtn.textContent='Rush Frontier / Boss';
  challengeBossBtn.onclick=()=>send({challengeBoss:true});
  bar.append(speedFarmBtn,bossMeltBtn,afkAutoBtn,challengeBossBtn);
  farmControls.insertBefore(bar,farmControls.firstChild);
 }
 if(typeof document.createElement==='function'&&workshop?.append){
  const multBar=document.createElement('div');multBar.className='g55-buy-mult';
  for(const n of [1,5,10]){
   const mb=document.createElement('button');mb.type='button';mb.textContent='Buy x'+n;mb.dataset.active=String(n===1);
   mb.onclick=()=>{buyCount=n;for(const b of buyModeBtns)b.dataset.active=String(Number(b.dataset.mult)===n);};
   mb.dataset.mult=String(n);multBar.append(mb);buyModeBtns.push(mb);
  }
  workshop.append(multBar);
  spendAllBtn=document.createElement('button');spendAllBtn.type='button';spendAllBtn.id='g49-spend-all';spendAllBtn.textContent='Smart Spend Gold';
  spendAllBtn.onclick=()=>send({spendAll:true});
  workshop.append(spendAllBtn);
 }
 if(typeof document.createElement==='function'&&skills?.append){
  spendSkillsBtn=document.createElement('button');spendSkillsBtn.type='button';spendSkillsBtn.id='g53-spend-skills';spendSkillsBtn.textContent='Smart Spend SP';
  spendSkillsBtn.onclick=()=>send({spendSkills:true});
  skills.append(spendSkillsBtn);
 }
 function button(parent,collection,id,key){
  let b=collection.get(id);if(!b){b=document.createElement('button');b.type='button';b.dataset[key]=id;b.onclick=()=>send(key==='buy'&&buyCount>1?{buy:id,buyCount}:{[key]:id});parent.append(b);collection.set(id,b);}return b;
 }
 preset.onchange=()=>send({preset:preset.value});push.onchange=()=>send({push:push.checked});cast.onchange=()=>send({autoCast:cast.checked});draft.onchange=()=>send({autoDraft:draft.checked});
 const workshopSummary=workshop?.querySelector?.('summary'),skillsSummary=skills?.querySelector?.('summary');
 function update(s,interactive){
  const x=s?.idle;root.hidden=!x;if(!x)return;
  set(by('idle-stage'),'Stage '+x.stage+(x.endless?'/'+x.maxStage:'')+' · '+(x.boss?'Boss gate':'Skirmish')+' · '+x.progress+'/'+x.quota+' kills');
  set(by('idle-resources'),'Lv. '+x.level+' · '+s.xp+(x.nextXp===null?' XP':' / '+x.nextXp+' XP')+' · '+x.gold+' Gold · '+x.availablePoints+' SP');
  set(by('idle-notice'),notice&&notice.runId===s.runId&&s.tick<=notice.until?notice.text:'');
  farmControls.hidden=!x.endless;
  if(x.endless){
   if(farmMax!==x.stage){farmMax=x.stage;farm.replaceChildren();for(let n=1;n<=x.stage;n++){const o=document.createElement('option');o.value=String(n);o.textContent='Stage '+n+(n===x.stage?' (frontier)':'');farm.append(o);}}
   const nextBountyKeys=x.bounties.options.map(o=>o.id).join('|');
   if(nextBountyKeys!==bountyKeys&&typeof document.createElement==='function'&&bounty?.replaceChildren){
    bountyKeys=nextBountyKeys;bounty.replaceChildren();
    const noneOpt=document.createElement('option');noneOpt.value='none';noneOpt.textContent='None';bounty.append(noneOpt);
    for(const o of x.bounties.options){const el=document.createElement('option');el.value=o.id;el.textContent=o.name;bounty.append(el);}
   }
   farm.value=String(x.farmStage??x.stage);farm.disabled=!interactive;skillPolicy.value=x.skillPolicy;skillPolicy.disabled=!interactive;
   adaptive.checked=x.adaptiveFarm;adaptive.disabled=!interactive;bounty.value=x.bounties.active;bounty.disabled=!interactive;
   if(speedFarmBtn&&bossMeltBtn){
    speedFarmBtn.disabled=bossMeltBtn.disabled=!interactive;
    speedFarmBtn.dataset.active=String(!x.push&&x.skillPolicy==='economy');
    bossMeltBtn.dataset.active=String(x.push&&!x.adaptiveFarm&&x.skillPolicy==='combat');
   }
   if(afkAutoBtn){
    afkAutoBtn.disabled=!interactive;
    afkAutoBtn.dataset.active=String(x.push&&x.adaptiveFarm&&x.skillPolicy==='survival');
   }
   if(challengeBossBtn){
    const canRush=x.farmStage!=null||!x.push||x.retryTick>s.tick||x.adaptiveUntil>0;
    challengeBossBtn.disabled=!interactive||!canRush;
    challengeBossBtn.dataset.affordable=String(canRush);
    set(challengeBossBtn,x.boss?'Boss S'+x.stage+' Now':'Rush S'+x.stage);
   }
   set(by('idle-adaptive-status'),x.adaptiveUntil?('Adaptive recovery · Stage '+x.farmStage+' · retry in '+Math.max(0,Math.ceil((x.adaptiveUntil-s.tick)/60))+'s; requires 65% HP'):(x.adaptiveFarm?'Adaptive farming ready':'Manual recovery'));
   const b=x.bounties.options.find(o=>o.id===x.bounties.active);set(by('idle-bounty-status'),b?b.name+' · Tier '+(b.tier+1)+' · '+b.progress+'/'+b.goal+' · '+b.description:'Choose a contract; progress is retained when switching.');
  }
  const progress=by('idle-progress');progress.max=x.quota;progress.value=x.progress;
  set(by('idle-status'),x.retryTick>s.tick?'Recovering / farming · retry in '+Math.ceil((x.retryTick-s.tick)/60)+'s':x.bossDue?'Boss challenge ready':x.push?'Auto push enabled':'Farming stage '+(x.farmStage??x.stage)+' · frontier '+x.stage);
  preset.value=x.preset;push.checked=x.push;cast.checked=x.autoCast;draft.checked=x.autoDraft;
  for(const control of [preset,push,cast,draft])control.disabled=!interactive;
  const shopCap=x.endless?80:40;
  let shopReady=0;
  for(const item of x.workshop){
   const b=button(workshop,shopButtons,item.id,'buy');b.disabled=!interactive||!item.available;
   b.dataset.affordable=String(!!item.available);if(item.available)shopReady++;
   const mult=x.endless&&buyCount>1?multiBuyCost(item.cost,buyCount,item.rank,shopCap):null;
   set(b,item.name+' · R'+item.rank+' · '+item.effect+' · '+(mult&&mult.steps>1?'x'+mult.steps+' ('+mult.sum.toLocaleString()+' G)':item.cost+' G'));
  }
  if(spendAllBtn){
   spendAllBtn.hidden=!x.endless;
   spendAllBtn.disabled=!interactive||shopReady===0;
   spendAllBtn.dataset.affordable=String(shopReady>0);
   set(spendAllBtn,shopReady>0?'Smart Spend Gold ('+x.gold.toLocaleString()+' G)':'Smart Spend Gold');
  }
  set(workshopSummary,shopReady>0?'Gold Workshop · '+shopReady+' ready':'Gold Workshop');
  let skillsReady=0;
  for(const item of x.skills){
   let group=branches.get(item.branch);if(!group){group=document.createElement('details');const title=document.createElement('summary');title.textContent=item.branch;group.append(title);skills.append(group);branches.set(item.branch,group);}
   const b=button(group,skillButtons,item.id,'skill');b.disabled=!interactive||!item.available;
   b.dataset.affordable=String(!!item.available);if(item.available)skillsReady++;
   set(b,item.name+' · R'+item.rank+'/3 · +'+item.value+' '+stats[item.stat]+' · '+item.nextCost+' SP · Lv'+item.level+(item.requires?' · requires '+item.requires:'')+(x.endless?({step:' · +0.25s combo time per rank',focus:' · Weapon Art counts twice from rank 1',guard:' · Counters count twice from rank 1 (innate for Impact)'}[item.id]??''):''));
  }
  if(spendSkillsBtn){
   spendSkillsBtn.hidden=!x.endless;
   spendSkillsBtn.disabled=!interactive||skillsReady===0;
   spendSkillsBtn.dataset.affordable=String(skillsReady>0);
   set(spendSkillsBtn,skillsReady>0?'Smart Spend SP ('+x.availablePoints+' SP)':'Smart Spend SP');
  }
  set(skillsSummary,x.availablePoints>0?'Skill Tree · 36 nodes · '+x.availablePoints+' SP':'Skill Tree · 36 nodes');
 }
 function consume(s,events){
  if(!s.idle)return;
  for(const e of events){
   let text=null;
   if(e.kind==='idleGilded')text='GILDED JACKPOT · +'+e.gold+' Gold · +'+e.materials+' Materials';
   if(e.kind==='idleBossCache')text='BOSS CACHE · Stage '+e.stage+' · +'+e.materials+' Materials';
   if(e.kind==='idleLevelUp')text='LEVEL UP '+e.level+' · +5 Max HP · +'+e.actualHeal+' HP restored';
   if(e.kind==='idleStage')text='STAGE '+e.cleared+' CLEARED · +'+e.reward+' Gold'+(e.boss?' · Boss defeated':'');
   if(e.kind==='bountyCompleted')text='CONTRACT COMPLETE · +'+e.gold+' Gold · +'+e.materials+' Materials';
   if(e.kind==='idleAdaptive')text=e.state==='farming'?'ADAPTIVE FARM · Stage '+e.stage:e.state==='retrying'?'RETRY · Stage '+e.stage:'Adaptive retry cancelled';
   if(e.kind==='idleRetreat')text='RETREAT · Farming stage '+e.stage+' · +'+e.actualHeal+' HP recovered';
   if(text)notice={runId:s.runId,text,until:s.tick+240};
  }
 }
 return {update,consume,reset(){root.hidden=true;notice=null;}};
}
