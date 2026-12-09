// Integration UI: render core offers, never award currency or mutate ranks.
import {DEFAULT_AUTO_UPGRADE} from '../../../src/core/auto-upgrade.ts';
import {UNSTABLE_OPTIONS} from '../../../src/core/unstable.ts';
export function createRunUI({document, getRun, getProfile, restart, resetClock, confirm, retry, playSound}){
 const $=id=>document.getElementById(id);
 let lastOffer=null,lastQuotes=null,lastMachine=false,lastBlocked=null,lastResult=null,lastBalance=null,initialized=false;
 const current=()=>getRun()?.simulation;
 const allowed=()=>{const run=getRun(),p=getProfile();return !!run&&!!p?.active&&!run.saveBlocked&&!run.simulation.runResult&&run.simulation.runPhase!=='settlement';};
 const feedback=message=>{$('feedback').textContent=message;};
 const action=(fn)=>{if(!allowed())return;const ok=fn(current());resetClock();refresh();if(!ok)feedback('Action not available or save failed.');return ok;};
 function makeButton(name,description,fn,disabled=false){
  const button=document.createElement('button'),title=document.createElement('strong'),detail=document.createElement('small');
  title.textContent=name;detail.textContent=description;button.append(title,detail);button.disabled=disabled;button.onclick=fn;return button;
 }
 const confirmFusion=choice=>choice.id!=='fusion'||confirm(choice.description+' Confirm irreversible fusion?');
 const policy=()=>{const amount=(id,fallback)=>{const raw=$(id).value,n=Number(raw);return raw.trim()!==''&&Number.isSafeInteger(n)&&n>=0?n:fallback;};return {...DEFAULT_AUTO_UPGRADE,xp:$('auto-xp').checked,gold:$('auto-gold').checked,style:$('strategy').value,reserveGold:amount('reserve',60),maxGoldPerRun:amount('budget',100)};};
 function refresh(force=false){
  const s=current(),run=getRun(),p=getProfile();if(!s)return;
  const blocked=run.saveBlocked,ended=!!s.runResult,settling=s.runPhase==='settlement';
  $('restart').disabled=blocked;$('preset').disabled=blocked;
  $('pause').disabled=blocked||ended||settling;
  $('shop').disabled=!allowed()||(!s.shopOpen&&!s.canOpenShop);$('shop').textContent=s.shopOpen?'Close shop':'Shop';
  $('machine').disabled=!allowed()||!s.canOpenMachine;
  $('economy').textContent='Gold '+s.gold+' · Level '+s.progression.level+' · Auto spent '+s.autoGoldSpent;
  const boss=s.bossEncounter;$('boss').textContent='Professor Blunder: '+boss.status+(boss.status==='active'||boss.status==='emerging'?' · HP '+Math.ceil(boss.hp)+'/'+boss.maxHp+' · Tier '+boss.tier:'');
  const reason=!p.active?'ownership ended':p.session.status;
  $('retry-save').hidden=!(p.active&&(reason==='write-failed'||(settling&&reason==='ready')));
  if(blocked!==lastBlocked){if(blocked)feedback('Save blocked: '+reason+'. Uncollected rewards retained in this tab; do not reload.');else if(lastBlocked)feedback('Storage ready.');}
  const offer=allowed()?s.progression.offer:null,quotes=allowed()&&s.shopOpen?s.shopOffers:null,machine=allowed()&&s.machineOpen;
  if(force||!initialized||offer!==lastOffer||quotes!==lastQuotes||machine!==lastMachine||blocked!==lastBlocked||s.gold!==lastBalance&&quotes){
   const panel=$('upgrade');panel.replaceChildren();panel.hidden=!offer&&!quotes&&!machine;
   if(offer)for(const choice of offer.choices)panel.append(makeButton(choice.name,choice.description,()=>{if(!allowed()||current()!==s||s.progression.offer!==offer||!confirmFusion(choice))return;action(x=>x.choose(offer.id,choice.id,true));}));
   if(quotes)for(const quote of quotes)panel.append(makeButton(quote.name+' · '+quote.cost+' Gold',quote.description,()=>{if(!allowed()||current()!==s||!s.shopOffers.includes(quote))return;if(!confirm(quote.description+' Spend '+quote.cost+' Gold? Upgrade is run-local; no refund on restart.'))return;action(x=>x.buyShopUpgrade(quote,true));},quote.cost>s.gold));
   if(machine){for(const [id,opt] of Object.entries(UNSTABLE_OPTIONS))panel.append(makeButton(opt.name,opt.gain+' / '+opt.cost,()=>action(x=>x.chooseUnstable(id))));panel.append(makeButton('Decline','Consume machine without mutation',()=>action(x=>x.chooseUnstable('decline'))));}
  }
  if(s.runResult!==lastResult||force){const el=$('result');el.hidden=!s.runResult;if(s.runResult){const r=s.runResult;el.textContent=r.outcome.toUpperCase()+' · '+r.elapsed.toFixed(1)+'s · '+r.kills+' kills · Level '+r.level+'\nXP collected '+r.xpCollected+' / pending '+r.xpPending+' · Gold collected '+r.goldCollected+' · Spent '+r.goldSpent+' (auto '+r.autoGoldSpent+')\nWallet '+r.walletBalance+' · '+(r.outcome==='victory'?'Remaining Gold settled':'Uncollected Gold forfeited: '+r.goldPending)+' · Boss '+(r.bossCleared?'cleared':'not cleared');if(!force)playSound?.(r.outcome);}}
  lastOffer=offer;lastQuotes=quotes;lastMachine=machine;lastBlocked=blocked;lastResult=s.runResult;lastBalance=s.gold;initialized=true;
 }
 $('restart').onclick=()=>restart();
 $('shop').onclick=()=>action(s=>s.shopOpen?s.closeShop():s.openShop());
 $('machine').onclick=()=>action(s=>s.openMachine());
 $('retry-save').onclick=()=>{feedback(retry()?'Recovery succeeded.':'Recovery failed; save remains protected.');resetClock();refresh(true);};
 return {policy,refresh,feedback,allowed};
}
