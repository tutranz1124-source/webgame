// Integration UI: render core offers, never award currency or mutate ranks.
import * as autoUpgrade from '../../../src/core/auto-upgrade.ts';
const {DEFAULT_AUTO_UPGRADE}=autoUpgrade;
import {UNSTABLE_OPTIONS,MACHINE_RULES} from '../../../src/core/unstable.ts';
import {BOSS_RULES} from '../../../src/core/boss-director.ts';
import {MAX_ACTIVE_WEAPONS,FUSION_CATALOG} from '../../../src/core/fusion.ts';
import {hudModel,renderHud,writeChanged} from './hud-model.mjs';
import {upgradeCard} from './upgrade-card.mjs';
import {specializationCards,chooseUpgrade,buyUpgrade} from './specialization-ui.mjs';
import {strategySummary} from './discovery-model.mjs';
import {createMutationTrayState} from './mutation-tray.mjs';
import {restrictGoldPolicy,stationaryPolicy} from './economy-policy.mjs';
const HUD_RULES={bossAt:BOSS_RULES.appearAt,machineAt:MACHINE_RULES.appearAt,maxSlots:MAX_ACTIVE_WEAPONS};
export function createRunUI({document, getRun, getProfile, restart, resetClock, confirm, retry, playSound,mutationTray=false,cosmeticOnlyGold=true}){
 const nodes=new Map();
 const $=id=>{if(!nodes.has(id))nodes.set(id,document.getElementById(id));return nodes.get(id);};
 const put=(id,key,value)=>writeChanged($(id),key,value);
 let lastOffer=null,lastQuotes=null,lastMachine=false,lastBlocked=null,lastResult=null,lastBalance=null,lastSim=null,initialized=false;
 const tray=createMutationTrayState(),panelHome=$('upgrade').parentNode,panelNext=$('upgrade').nextSibling;
 const current=()=>getRun()?.simulation;
 const allowed=()=>{const run=getRun(),p=getProfile();return !!run&&!!p?.active&&!run.saveBlocked&&!run.simulation.runResult&&run.simulation.runPhase!=='settlement';};
 const feedback=message=>{put('feedback','textContent',message);};
 const action=(fn)=>{if(!allowed())return;const ok=fn(current());resetClock();refresh();if(!ok)feedback('Action not available or save failed.');return ok;};
 function makeButton(name,description,fn,disabled=false,card=null){
  const button=document.createElement('button'),title=document.createElement('strong'),detail=document.createElement('small');
  title.textContent=name;detail.textContent=description;button.type='button';button.className='upgrade-card';if(card){const meta=document.createElement('span');meta.className='upgrade-meta';meta.textContent=[card.tag,card.rank].filter(Boolean).join(' · ');button.append(meta);}button.append(title,detail);if(card?.extra&&card.extra!==description){const extra=document.createElement('small');extra.textContent=card.extra;button.append(extra);}button.disabled=disabled;button.onclick=fn;return button;
 }
 const confirmFusion=(choice,card)=>choice.id!=='fusion'||confirm(card.confirmation+' Confirm irreversible fusion?');
 for(const id of ['shop','auto-gold','reserve','budget']){const node=$(id);node.disabled=cosmeticOnlyGold;if(id==='shop')node.hidden=cosmeticOnlyGold;else node.parentElement.hidden=cosmeticOnlyGold;}
 if(cosmeticOnlyGold)$('auto-gold').checked=false;
 const stationarySupported=typeof autoUpgrade.stationaryUpgradeBonus==='function',stationary=$('stationary-aware');
 stationary.parentElement.hidden=!stationarySupported;stationary.disabled=true;stationary.checked=false;
 $('stage').dataset.stationarySupported=String(stationarySupported);
 const policy=()=>{const amount=(id,fallback)=>{const raw=$(id).value,n=Number(raw);return raw.trim()!==''&&Number.isSafeInteger(n)&&n>=0?n:fallback;};return stationaryPolicy(restrictGoldPolicy({...DEFAULT_AUTO_UPGRADE,xp:$('auto-xp').checked,gold:$('auto-gold').checked,style:$('strategy').value,reserveGold:amount('reserve',60),maxGoldPerRun:amount('budget',100)},cosmeticOnlyGold),stationarySupported,stationary.checked);};
 function refresh(force=false){
  const s=current(),run=getRun(),p=getProfile();if(!s)return;
  const blocked=run.saveBlocked,ended=!!s.runResult,settling=s.runPhase==='settlement';
  put('restart','disabled',blocked);put('preset','disabled',blocked);
  put('pause','disabled',blocked||ended||settling);
  put('shop','disabled',cosmeticOnlyGold||!allowed()||(!s.shopOpen&&!s.canOpenShop));put('shop','textContent',s.shopOpen?'Close shop':'Shop');
  put('machine','disabled',!allowed()||!!s.progression.offer||!s.canOpenMachine);
  renderHud($,hudModel(s,{...HUD_RULES,cosmeticOnlyGold}));
  const pNow=policy();put('stationary-aware','disabled',!stationarySupported||!pNow.xp||!['balanced','survival'].includes(pNow.style));
  if($('stage').dataset.stationaryActive!==String(pNow.stationaryAware===true))$('stage').dataset.stationaryActive=String(pNow.stationaryAware===true);
  if($('advanced-settings').open)put('strategy-summary','textContent',strategySummary(pNow,s.gold,s.autoGoldSpent,cosmeticOnlyGold));
  const walletReason=!p.active?'ownership ended':p.session.status,archiveReason=run.archiveStatus;
  const archiveBlocked=blocked&&walletReason==='ready'&&archiveReason&&archiveReason!=='disabled';
  const reason=archiveBlocked?'run history '+archiveReason:walletReason;
  put('retry-save','hidden',!(p.active&&(walletReason==='write-failed'||(settling&&walletReason==='ready')||(archiveBlocked&&['write-failed','save-blocked','report-unavailable'].includes(archiveReason)))));
  if(blocked!==lastBlocked){if(blocked)feedback('Save blocked: '+reason+'. Uncollected rewards retained in this tab; do not reload.');else if(lastBlocked)feedback('Storage ready.');}
  const offer=allowed()&&!s.machineOpen&&!s.shopOpen?s.progression.offer:null,quotes=!cosmeticOnlyGold&&allowed()&&s.shopOpen?s.shopOffers:null,machine=allowed()&&s.machineOpen;
  if(force||!initialized||s!==lastSim||offer!==lastOffer||quotes!==lastQuotes||machine!==lastMachine||blocked!==lastBlocked||s.gold!==lastBalance&&quotes){
   const panel=$('upgrade'),overlay=mutationTray&&!!offer;tray.sync(s,overlay?offer:null);panel.replaceChildren();panel.hidden=!offer&&!quotes&&!machine;
   if(mutationTray){if(overlay){if(panel.parentNode!==$('stage'))$('stage').append(panel);panel.dataset.overlay='true';panel.dataset.collapsed=String(tray.collapsed);panel.setAttribute('role','region');panel.setAttribute('aria-label','Pending mutation choices');}else{if(panel.parentNode!==panelHome)panelHome.insertBefore(panel,panelNext);delete panel.dataset.overlay;delete panel.dataset.collapsed;panel.removeAttribute('role');panel.removeAttribute('aria-label');}}
   let choices=panel;
   if(!panel.hidden){const heading=document.createElement('h2');heading.className='upgrade-heading';heading.textContent=offer?'Choose level '+offer.level+' mutation':quotes?'Evolution shop · '+s.gold+' Gold':'Unstable mutation';if(overlay){const header=document.createElement('div');header.className='mutation-tray-header';const toggle=document.createElement('button');toggle.type='button';toggle.id='mutation-tray-toggle';toggle.textContent=tray.collapsed?'Open mutation · Lv '+offer.level:'Minimize';toggle.setAttribute('aria-expanded',String(!tray.collapsed));toggle.onclick=()=>{if(allowed()&&current()===s&&s.progression.offer===offer&&tray.toggle(s,offer)){refresh(true);$('upgrade').querySelector('#mutation-tray-toggle')?.focus({preventScroll:true});}};if(!tray.collapsed)header.append(heading);header.append(toggle);panel.append(header);if(!tray.collapsed){choices=document.createElement('div');choices.className='mutation-choices';panel.append(choices);}}else panel.append(heading);}
   if(offer&&(!overlay||!tray.collapsed)&&!tray.pending)for(const choice of offer.choices){
    const options=choice.id==='fusion'&&offer.fusionOptions?.length?offer.fusionOptions:[choice.fusion];
    for(const f of options){
     const card=upgradeCard(choice,s.progression,FUSION_CATALOG,f);
     for(const option of specializationCards(choice,card)){const c=option.card;choices.append(makeButton(c.title,c.description,()=>{if(!allowed()||current()!==s||s.machineOpen||s.shopOpen||s.progression.offer!==offer)return;if(overlay&&tray.pending)return;if(overlay&&(choice.id==='fusion'||option.id!==undefined)){if(tray.request(s,offer,choice,f?.recipe,option.id,c.confirmation+' Confirm irreversible mutation for this run?')){refresh(true);panel.querySelector('#mutation-confirm-accept')?.focus({preventScroll:true});}return;}if(!overlay&&(!confirmFusion(choice,c)||option.id!==undefined&&!confirm(c.confirmation)))return;action(x=>chooseUpgrade(x,offer,choice,f?.recipe,option.id));},false,c));}
    }
   }
   if(overlay&&tray.pending&&!tray.collapsed){const expected=tray.pending,box=document.createElement('div'),message=document.createElement('p'),yes=document.createElement('button'),no=document.createElement('button');box.className='mutation-confirm';message.textContent=expected.message;yes.type=no.type='button';yes.id='mutation-confirm-accept';yes.textContent='Confirm mutation';no.textContent='Back';yes.onclick=()=>{if(!allowed()||current()!==s||s.machineOpen||s.shopOpen||s.progression.offer!==offer||tray.pending!==expected)return;const accepted=tray.confirm(s,offer,expected,p=>action(x=>chooseUpgrade(x,p.offer,p.choice,p.recipe,p.specialization)));if(!accepted)refresh(true);};no.onclick=()=>{if(!allowed()||current()!==s||s.machineOpen||s.shopOpen||s.progression.offer!==offer||!tray.cancel(expected))return;refresh(true);panel.querySelector('.mutation-choices button')?.focus({preventScroll:true});};box.append(message,yes,no);panel.append(box);}
   if(quotes)for(const quote of quotes){const card=upgradeCard(quote,s.progression,FUSION_CATALOG);for(const option of specializationCards(quote,card)){const c=option.card;panel.append(makeButton(c.title,c.description,()=>{if(cosmeticOnlyGold||!allowed()||current()!==s||!s.shopOffers.includes(quote))return;if(!confirm(c.confirmation+' Spend '+quote.cost+' Gold? Upgrade is run-local; no refund on restart.'))return;action(x=>buyUpgrade(x,quote,option.id));},quote.cost>s.gold,c));}}
   if(machine){for(const [id,opt] of Object.entries(UNSTABLE_OPTIONS))panel.append(makeButton(opt.name,opt.gain+' / '+opt.cost,()=>{if(current()===s&&s.machineOpen)action(x=>x.chooseUnstable(id));}));panel.append(makeButton('Decline','Consume machine without mutation',()=>{if(current()===s&&s.machineOpen)action(x=>x.chooseUnstable('decline'));}));}
  }
  if(s.runResult!==lastResult||force){const el=$('result');el.hidden=!s.runResult;if(s.runResult){const r=s.runResult;el.textContent=r.outcome.toUpperCase()+' · '+r.elapsed.toFixed(1)+'s · '+r.kills+' kills · Level '+r.level+'\nXP collected '+r.xpCollected+' / pending '+r.xpPending+' · Gold collected '+r.goldCollected+' · Spent '+r.goldSpent+' (auto '+r.autoGoldSpent+')\nWallet '+r.walletBalance+' · '+(r.outcome==='victory'?'Remaining Gold settled':'Uncollected Gold forfeited: '+r.goldPending)+' · Boss '+(r.bossCleared?'cleared':'not cleared');if(!force)playSound?.(r.outcome);}}
  lastOffer=offer;lastQuotes=quotes;lastMachine=machine;lastBlocked=blocked;lastResult=s.runResult;lastBalance=s.gold;lastSim=s;initialized=true;
 }
 $('restart').onclick=()=>restart();
 $('shop').onclick=()=>{if(!cosmeticOnlyGold)return action(s=>s.shopOpen?s.closeShop():s.openShop());};
 $('machine').onclick=()=>action(s=>!s.progression.offer&&s.openMachine());
 $('retry-save').onclick=()=>{feedback(retry()?'Recovery succeeded.':'Recovery failed; save remains protected.');resetClock();refresh(true);};
 return {policy,refresh,feedback,allowed};
}
