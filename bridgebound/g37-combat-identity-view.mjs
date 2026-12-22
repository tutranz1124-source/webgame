// Bounded presentation only. Snapshot coordinates and warning receipts remain authoritative.
import {readIdleTelemetry,readIdleEffects,formatCompactNumber} from './g45-idle-telemetry.mjs';
const palette={bulwark:0xd6b475,ravager:0xf07949,hexlord:0xc59aff,dreadknight:0xe65c7a,sovereign:0x5ee8ff,leviathan:0x3de8b0,guardian:0xf2db91,stalker:0x6ddbe8,ironbound:0xd4ae66,hexcaster:0xbd86ff};
const lootRarityColor={epic:0x9e82ff,legendary:0xffc857,mythic:0xf26bff};
const burstColors={gilded:0xffdc52,ultimate:0xfff0a8,fever:0xff7b3d,bossBreak:0x7ef5c9,counter:0xffe494,chain:0x79e2ff,burst:0xffa352,normal:0xffc07a};
const numericRarityNames=['common','uncommon','rare','epic','legendary','mythic'];
export function normalizeLootRarity(rarity){
 if(typeof rarity==='number'&&Number.isInteger(rarity))return numericRarityNames[rarity]??null;
 if(typeof rarity==='string'){const key=rarity.toLowerCase();return Object.hasOwn(lootRarityColor,key)?key:null;}
 return null;
}
function computeCombatPower(s){
 const x=s?.idle;if(!x)return 0;
 let p=100+(x.level??1)*18;
 for(const w of x.workshop??[])p+=(w.rank??0)*14;
 for(const sk of x.skills??[])p+=(sk.rank??0)*22;
 for(const i of x.loot?.items??[])if(i.equipped)p+=12+(i.rarity??0)*18+(i.rank??0)*10+(i.affix?24:0);
 for(const st of x.loot?.sets??[])if(st.overdrive)p+=160;else if(st.active)p+=75;
 if(s.contentProgression?.evolution)p+=110;
 if(s.legend)p+=140;
 return Math.round(p);
}
const text=(n,v)=>{if(n&&n.textContent!==v)n.textContent=v;};
function injectIdleStyles(document){
 if(typeof document.createElement!=='function'||!document.head||document.getElementById('g45-idle-ux'))return;
 const style=document.createElement('style');style.id='g45-idle-ux';
 style.textContent='#g45-dps{color:#7ee6c4;font-weight:700}'+
  '#g45-loot-toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:3;pointer-events:none;padding:7px 14px;border-radius:999px;background:#141d29eb;border:1px solid #e7bd7c;color:#f9e7be;font:700 12px system-ui;box-shadow:0 6px 24px #0009;letter-spacing:.02em}'+
  '#g45-loot-toast[data-rarity=mythic]{border-color:#f26bff;color:#ffd4ff}'+
  '#g45-loot-toast[data-rarity=epic]{border-color:#9e82ff;color:#e0d6ff}'+
  '#g45-loot-toast[data-rarity=gilded]{border-color:#ffd84d;background:#261f0ef2;color:#fff0a8;box-shadow:0 0 22px #ffcc3366}'+
  '#g54-stage-banner{position:fixed;top:52px;left:50%;transform:translateX(-50%);z-index:2;pointer-events:none;padding:6px 16px;border-radius:999px;background:#13212ced;border:1px solid #81d1ad;color:#d6ffeb;font:800 12px system-ui;letter-spacing:.08em;box-shadow:0 6px 22px #0008}'+
  '#g54-stage-banner[data-kind=phase]{top:118px;border-color:#ff6a4d;background:#2a1216ee;color:#ffd2c2;box-shadow:0 0 24px #ff543d66}'+
  '#g47-streak-pill{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2;pointer-events:none;padding:5px 13px;border-radius:999px;background:#1a151ce6;border:1px solid #f0b254;color:#ffe4a3;font:800 12px system-ui;letter-spacing:.06em;box-shadow:0 4px 18px #0008}'+
  '#g47-streak-pill[data-tier=rampage]{border-color:#ff7b47;color:#ffd2b3;box-shadow:0 0 18px #ff6b3d66}'+
  '#g47-streak-pill[data-tier=unstoppable]{border-color:#e96bff;color:#ffd9ff;box-shadow:0 0 22px #d95eff88}'+
  '#g47-streak-pill[data-tier=fever]{border-color:#ffdf73;background:#2b1628ee;color:#fff2b3;box-shadow:0 0 26px #ff963899}'+
  '#g47-burst-flash{position:fixed;inset:0;z-index:1;pointer-events:none;opacity:0;transition:opacity .12s ease}'+
  '#g47-burst-flash[data-kind=ultimate]{opacity:.45;box-shadow:inset 0 0 90px #ffd86b88}'+
  '#g47-burst-flash[data-kind=bossBreak]{opacity:.42;box-shadow:inset 0 0 90px #7ef5c988}'+
  '#g47-burst-flash[data-kind=bossPhase]{opacity:.44;box-shadow:inset 0 0 95px #ff4f3d88}'+
  '#g47-burst-flash[data-kind=counter]{opacity:.34;box-shadow:inset 0 0 70px #ffe8a366}'+
  '#g47-burst-flash[data-kind=fever]{opacity:.48;box-shadow:inset 0 0 110px #ff7e3d99}'+
  '@media(prefers-reduced-motion:reduce){#g47-burst-flash{display:none!important}}'+
  '#g51-auto-ult,#g53-hud-rush{flex-shrink:0;white-space:nowrap;font-size:11px;font-weight:700;margin:0;padding:5px 7px;min-height:30px;border-radius:5px}'+
  '#g51-auto-ult{border:1px solid #8a6ca8;background:#362848;color:#f4dfff}'+
  '#g51-auto-ult[aria-pressed=false]{border-color:#5a6975;background:#202b35;color:#aebdc7}'+
  '#g53-hud-rush{border:1px solid #e7bd7c;background:#402d1d;color:#ffe6ad;box-shadow:0 0 10px #e7bd7c44}'+
  '#ultimate-panel[data-draft-ready=true]{border:1px solid #f0c36d!important;border-radius:8px;padding:4px!important;box-shadow:0 0 18px #f0c36d44}'+
  '#g46-build-analytics{margin:8px 0;padding:8px 10px;border:1px solid #485966;border-radius:8px;background:#111b24;display:grid;gap:5px;font-size:11px;color:#d8e3ec}'+
  '#g46-build-analytics .g46-row{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}'+
  '#g46-build-analytics strong{color:#84e8c4;font-size:12px}'+
  '#g54-power-badge{color:#f7d598;font-weight:800;font-size:11px}'+
  '#g55-dps-sparkline{display:grid;grid-template-columns:repeat(12,1fr);align-items:end;gap:2px;height:20px;padding:2px 0}'+
  '#g55-dps-sparkline span{display:block;min-height:2px;border-radius:2px;background:#42b89a;opacity:.72;transition:height .15s ease}'+
  '#g55-dps-sparkline[data-fever=true] span{background:linear-gradient(180deg,#ffd466,#ff6a42);opacity:.95}'+
  '#g55-dps-sparkline span[data-peak=true]{background:#ffe184;opacity:1}'+
  '.g55-buy-mult{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:4px 0}'+
  '.g55-buy-mult button{min-height:28px!important;padding:3px 4px;font-size:10px;font-weight:700;border-radius:5px;background:#1e2c38;border:1px solid #526472;color:#cfe0ec;text-align:center!important}'+
  '.g55-buy-mult button[data-active=true]{border-color:#e7bd7c;background:#3a3226;color:#f7d598}'+
  '#g51-synergy-line{color:#e7c88a;font-size:10px;font-weight:600}'+
  '#g51-quick-actions{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:2px}'+
  '#g51-quick-actions button{min-height:32px!important;padding:4px 6px;font-size:10px;font-weight:700;border-radius:6px;background:#223240;border:1px solid #5c7282;color:#eef4f8}'+
  '#g51-quick-actions button[data-active=true]{border-color:#81d1ad!important;background:#1d3933;color:#aef7d5}'+
  '#g46-burst-bar,#g49-fever-bar{height:5px;border-radius:999px;background:#2e4150;overflow:hidden}'+
  '#g46-burst-fill{height:100%;width:0%;background:linear-gradient(90deg,#f5b95b,#ff6b57);transition:width .18s ease}'+
  '#g49-fever-fill{height:100%;width:0%;background:linear-gradient(90deg,#ff9e42,#f26bff);transition:width .18s ease}'+
  '#management-toggle[data-ready=true]{border-color:#e7bd7c!important;color:#f7d598!important;box-shadow:0 0 12px #e7bd7c44}'+
  '#management-panel button[data-affordable=true]{border-color:#e7bd7c!important;box-shadow:inset 0 0 0 1px #e7bd7c44}'+
  '.g46-presets{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}'+
  '.g46-presets button{border:1px solid #6b7f8d;background:#243442;color:#f0f5f8;font-weight:700;border-radius:6px;padding:6px 8px}'+
  '.g46-presets button[data-active=true]{border-color:#e7bd7c;color:#f7d598;background:#3a3226}'+
  '#g46-offline-banner{position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:5;display:flex;align-items:center;gap:10px;padding:9px 14px;border-radius:10px;background:#16222ef5;border:1px solid #e7bd7c;color:#f5efe0;font:600 12px system-ui;box-shadow:0 10px 32px #000b}'+
  '#g46-offline-banner button{margin:0;padding:5px 10px;min-height:30px;background:#d8ad72;color:#121820;border:0;border-radius:6px;font-weight:700;cursor:pointer}'+
  '@media(min-width:1024px){main[data-identity=true] #management-panel{top:64px;bottom:14px;right:14px;left:auto;transform:none;width:min(410px,34vw);max-height:none;border-color:#697c88;box-shadow:-8px 0 36px #000a}main[data-identity=true][data-management-open=true] .tray{right:calc(min(410px,34vw) + 24px)}}'+
  '@media(max-width:780px),(max-height:500px){#g45-dps,#g47-streak-pill,#g54-stage-banner{display:none}#g51-auto-ult,#g53-hud-rush{font-size:10px;padding:4px}}';
 document.head.append(style);
}
export function bossPresentation(s){
 const boss=s?.bossMechanics?.find(b=>s.creatures.some(a=>a.id===b.actorId&&a.state==='active'));
 if(!boss||s.status!=='running')return null;
 const a=s.creatures.find(a=>a.id===boss.actorId),warning=s.contentProgression?.hazards?.find(h=>h.sourceId===a.id&&h.phase==='warning');
 const remaining=until=>Number.isFinite(until-s.tick)?' · '+(Math.max(0,Math.ceil((until-s.tick)/6))/10).toFixed(1)+'s':'';
 const melee=a.attack?.phase==='windup'&&a.attack.targetId===0;
 const cue=warning?.kind==='guardianRing'?'RING — move outside':warning?.kind==='guardianPulse'?'PULSE — leave circle':null;
 const instruction=cue?cue+remaining(warning.releaseTick)+(boss.evadable&&!boss.pending?' · Dodge for Break':''):boss.exposed?'EXPOSED — attack now'+remaining(boss.exposedUntil):boss.pending?'Break ready · waiting for commitment to end':melee?'STRIKE'+remaining(a.attack.contactTick)+' · Brace or move':boss.enraged?'ENRAGED — stronger attacks':boss.description;
 return {...boss,hp:a.hp,maxHp:a.maxHp,instruction,warning:warning?.kind??(melee?'melee':null)};
}
export function createCombatIdentityHud(document,toggleCast=()=>{}){
 injectIdleStyles(document);
 const by=id=>document.getElementById(id),root=by('boss-hud'),summary=by('expedition-quick'),detail=by('progression-details'),toggle=by('progression-toggle'),shell=document.querySelector('main');
 const combatMode=by('combat-mode'),cast=by('quick-cast'),counter=by('counter-status');cast.onclick=()=>toggleCast();
 const progressionPanel=by('g21-panel'),managementPanel=by('management-panel'),managementToggle=by('management-toggle');
 const ultimatePanel=by('ultimate-panel'),ultimateUse=by('ultimate-use');
 let dpsNode=by('g45-dps'),toastNode=by('g45-loot-toast'),streakNode=by('g47-streak-pill'),stageBanner=by('g54-stage-banner'),flashNode=by('g47-burst-flash'),analytics=by('g46-build-analytics'),autoUltBtn=by('g51-auto-ult'),hudRushBtn=by('g53-hud-rush');
 let analyticsDps=null,powerBadge=null,analyticsStats=null,sparkline=null,sparkBars=[],burstFill=null,feverLabel=null,feverFill=null,synergyLine=null,quickSpendBtn=null,quickSkillBtn=null,quickGearBtn=null,autoGearBtn=null;
 let autoUlt=true,autoGear=false,lastAutoUltTick=-100,lastAutoGearTick=-100,gildedKills=0,hudActive=false,lastCleared=0,stageBannerUntil=-1,stageBannerText='',stageBannerKind='stage',lastBossPhaseTick=-1;
 if(typeof document.createElement==='function'){
  const resourceLine=summary?.querySelector?.('.resource-line');
  if(resourceLine&&!dpsNode){dpsNode=document.createElement('span');dpsNode.id='g45-dps';resourceLine.append(dpsNode);}
  if(combatMode?.append&&!autoUltBtn){
   autoUltBtn=document.createElement('button');autoUltBtn.type='button';autoUltBtn.id='g51-auto-ult';
   autoUltBtn.setAttribute('aria-pressed','true');autoUltBtn.title='Toggle automatic Ultimate casting when charged';
   autoUltBtn.textContent='Auto Ult';
   autoUltBtn.onclick=()=>{autoUlt=!autoUlt;autoUltBtn.setAttribute('aria-pressed',String(autoUlt));text(autoUltBtn,autoUlt?'Auto Ult':'Hold Ult');};
   combatMode.append(autoUltBtn);
  }
  if(combatMode?.append&&!hudRushBtn){
   hudRushBtn=document.createElement('button');hudRushBtn.type='button';hudRushBtn.id='g53-hud-rush';hudRushBtn.hidden=true;
   hudRushBtn.textContent='Rush Boss';hudRushBtn.title='Return immediately to frontier stage / Boss Gate';
   hudRushBtn.onclick=()=>{const b=by('g49-challenge-boss');if(b&&!b.disabled)b.click();};
   combatMode.append(hudRushBtn);
  }
  if(shell?.append&&!toastNode){toastNode=document.createElement('div');toastNode.id='g45-loot-toast';toastNode.hidden=true;shell.append(toastNode);}
  if(shell?.append&&!streakNode){streakNode=document.createElement('div');streakNode.id='g47-streak-pill';streakNode.hidden=true;shell.append(streakNode);}
  if(shell?.append&&!stageBanner){stageBanner=document.createElement('div');stageBanner.id='g54-stage-banner';stageBanner.hidden=true;shell.append(stageBanner);}
  if(shell?.append&&!flashNode){flashNode=document.createElement('div');flashNode.id='g47-burst-flash';flashNode.setAttribute?.('aria-hidden','true');shell.append(flashNode);}
  if(managementPanel?.insertBefore&&!analytics){
   analytics=document.createElement('div');analytics.id='g46-build-analytics';
   const row=document.createElement('div');row.className='g46-row';
   analyticsDps=document.createElement('strong');powerBadge=document.createElement('span');powerBadge.id='g54-power-badge';
   row.append(analyticsDps,powerBadge);
   const statRow=document.createElement('div');statRow.className='g46-row';
   analyticsStats=document.createElement('span');statRow.append(analyticsStats);
   sparkline=document.createElement('div');sparkline.id='g55-dps-sparkline';sparkline.setAttribute('aria-hidden','true');
   sparkBars=Array.from({length:12},()=>{const s=document.createElement('span');s.style.height='2px';sparkline.append(s);return s;});
   const bar=document.createElement('div');bar.id='g46-burst-bar';
   burstFill=document.createElement('div');burstFill.id='g46-burst-fill';bar.append(burstFill);
   const feverRow=document.createElement('div');feverRow.className='g46-row';
   feverLabel=document.createElement('span');synergyLine=document.createElement('span');synergyLine.id='g51-synergy-line';
   feverRow.append(feverLabel,synergyLine);
   const fBar=document.createElement('div');fBar.id='g49-fever-bar';
   feverFill=document.createElement('div');feverFill.id='g49-fever-fill';fBar.append(feverFill);
   const qa=document.createElement('div');qa.id='g51-quick-actions';
   quickSpendBtn=document.createElement('button');quickSpendBtn.type='button';quickSpendBtn.textContent='Spend Gold (G)';
   quickSpendBtn.onclick=()=>{const b=by('g49-spend-all');if(b&&!b.disabled)b.click();};
   quickSkillBtn=document.createElement('button');quickSkillBtn.type='button';quickSkillBtn.textContent='Spend SP (S)';
   quickSkillBtn.onclick=()=>{const b=by('g53-spend-skills');if(b&&!b.disabled)b.click();};
   quickGearBtn=document.createElement('button');quickGearBtn.type='button';quickGearBtn.textContent='Gear+ (U)';
   quickGearBtn.onclick=()=>{const b=by('g50-upgrade-equipped');if(b&&!b.disabled)b.click();};
   autoGearBtn=document.createElement('button');autoGearBtn.type='button';autoGearBtn.id='g52-auto-gear';autoGearBtn.textContent='Auto Gear: OFF';
   autoGearBtn.dataset.active='false';
   autoGearBtn.title='Automatically upgrade equipped gear when excess materials (>32) are banked';
   autoGearBtn.onclick=()=>{autoGear=!autoGear;autoGearBtn.dataset.active=String(autoGear);text(autoGearBtn,autoGear?'Auto Gear: ON':'Auto Gear: OFF');};
   qa.append(quickSpendBtn,quickSkillBtn,quickGearBtn,autoGearBtn);
   analytics.append(row,statRow,sparkline,bar,feverRow,fBar,qa);
   const header=managementPanel.querySelector?.('.build-header');
   managementPanel.insertBefore(analytics,header?header.nextSibling:managementPanel.firstChild);
  }
 }
 let expanded=false,management=false,seenRun=null,seenLoot=new Set(),seenGilded=new Set(),toastUntil=-1,toastText='',toastRarity='';
 function setManagement(value){management=value;managementPanel.hidden=!value;managementToggle.setAttribute('aria-expanded',String(value));text(managementToggle,value?'Close build':'Build');shell.dataset.managementOpen=String(value);}
 managementToggle.onclick=()=>{if(!management)setExpanded(false);setManagement(!management);};by('management-close').onclick=()=>setManagement(false);
 function setExpanded(value){expanded=value;detail.hidden=!value;shell.dataset.progressionExpanded=String(value);toggle.setAttribute('aria-expanded',String(value));text(toggle,value?'Close run':'Run details');}
 toggle.onclick=()=>{if(!expanded)setManagement(false);setExpanded(!expanded);};
 // G53 desktop keyboard shortcuts for fast Idle RPG management: B (Build), G (Gold), U (Gear+), S (SP).
 const docWin=document.defaultView;
 if(typeof docWin?.addEventListener==='function'&&!document._g53HotkeysBound){
  document._g53HotkeysBound=true;
  docWin.addEventListener('keydown',e=>{
   if(!hudActive||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
   if(['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
   const k=e.key?.toLowerCase?.();
   if(k==='b'){e.preventDefault();managementToggle.onclick?.();}
   else if(k==='g'){const b=by('g49-spend-all');if(b&&!b.disabled){e.preventDefault();b.click();}}
   else if(k==='u'){const b=by('g50-upgrade-equipped');if(b&&!b.disabled){e.preventDefault();b.click();}}
   else if(k==='s'&&!managementToggle.hidden){const b=by('g53-spend-skills');if(b&&!b.disabled&&management){e.preventDefault();b.click();}}
  });
 }
 function update(s){
  const enabled=!!s?.idle?.endless&&s.status==='running';hudActive=enabled&&!s.paused;
  shell.dataset.identity=String(enabled);summary.hidden=!enabled;combatMode.hidden=!enabled;toggle.hidden=!enabled;managementToggle.hidden=!enabled;managementPanel.hidden=enabled&&!management;
  if(!enabled){detail.hidden=false;root.hidden=true;if(toastNode)toastNode.hidden=true;if(streakNode)streakNode.hidden=true;if(stageBanner)stageBanner.hidden=true;if(hudRushBtn)hudRushBtn.hidden=true;if(flashNode)delete flashNode.dataset.kind;return;}
  const effects=readIdleEffects(s.runId,s.tick);
  if(s.runId!==seenRun){
   seenRun=s.runId;seenLoot=new Set((s.idle.loot?.items??[]).map(i=>i.id));seenGilded=new Set();toastUntil=-1;lastAutoUltTick=-100;lastAutoGearTick=-100;gildedKills=0;lastCleared=s.idle.cleared??0;stageBannerUntil=-1;lastBossPhaseTick=-1;
  }else{
   if((s.idle.cleared??0)>lastCleared){
    lastCleared=s.idle.cleared;
    stageBannerKind='stage';
    stageBannerText=(lastCleared%5===0?'BOSS STAGE '+lastCleared+' CONQUERED':'STAGE '+lastCleared+' CLEARED');
    stageBannerUntil=s.tick+150;
   }else if(effects.bossPhase&&effects.bossPhase.tick!==lastBossPhaseTick){
    lastBossPhaseTick=effects.bossPhase.tick;
    stageBannerKind='phase';
    stageBannerText=effects.bossPhase.phase===3?'BOSS ENRAGED · PHASE 3':'BOSS PHASE 2 · HAZARD SHIFT';
    stageBannerUntil=s.tick+135;
   }
   const liveIds=new Set((s.creatures??[]).filter(a=>a.state==='active'&&!a.idleBoss&&a.id%10===0).map(a=>a.id));
   for(const id of [...seenGilded]){
    if(!liveIds.has(id)){
     seenGilded.delete(id);gildedKills++;
     toastRarity='gilded';toastText='GILDED JACKPOT · 3x Gold + 3 Materials';toastUntil=s.tick+180;
    }
   }
   for(const id of liveIds)seenGilded.add(id);
   if(s.idle.loot?.items){
    for(const item of s.idle.loot.items){
     if(seenLoot.has(item.id))continue;
     seenLoot.add(item.id);
     const rarityKey=normalizeLootRarity(item.rarity);
     if(rarityKey&&Object.hasOwn(lootRarityColor,rarityKey)){
      toastRarity=rarityKey;toastText=rarityKey.toUpperCase()+' DROP · '+(item.name??item.slot);toastUntil=s.tick+210;
     }
    }
   }
  }
  if(toastNode){
   const showToast=s.tick<toastUntil;toastNode.hidden=!showToast;
   if(showToast){toastNode.dataset.rarity=toastRarity;text(toastNode,toastText);}
  }
  detail.hidden=!expanded;
  progressionPanel.dataset.objective=String(!!s.contentProgression?.objective);
  if(!expanded)text(toggle,s.expedition?.merchant?.inRange?'Merchant':'Run details');
  const metrics=readIdleTelemetry(s.runId,s.tick,s.kills);
  const inFever=!!s.weaponChain?.fever||metrics.feverActive;
  const feverSec=Math.max(0,Math.ceil(Math.max(s.weaponChain?.feverRemaining??0,metrics.feverRemaining)/60));
  const x=s.idle;
  // G51 Auto-Ultimate: fire ready Ultimate through the existing authoritative button handler when enemies are present.
  if(autoUlt&&x.autoCast&&!s.paused&&s.ultimate?.ready&&s.tick-lastAutoUltTick>=30&&ultimateUse&&!ultimateUse.disabled&&typeof ultimateUse.click==='function'){
   if((s.creatures??[]).some(a=>a.state==='active')){
    lastAutoUltTick=s.tick;ultimateUse.click();
   }
  }
  // G52 Opt-in Auto Gear+: automatically upgrades equipped gear when excess materials (> craftCost + 12) are banked.
  const upgradableEquipped=x.loot?x.loot.items.filter(i=>i.equipped&&i.canUpgrade).length:0;
  if(autoGear&&!s.paused&&upgradableEquipped>0&&(x.loot?.materials??0)>=((x.loot?.craftCost??20)+12)&&s.tick-lastAutoGearTick>=90){
   const upBtn=by('g50-upgrade-equipped');
   if(upBtn&&!upBtn.disabled&&typeof upBtn.click==='function'){lastAutoGearTick=s.tick;upBtn.click();}
  }
  if(ultimatePanel?.dataset)ultimatePanel.dataset.draftReady=String(!!s.legendOffer?.length);
  if(autoUltBtn)autoUltBtn.disabled=!!s.paused;
  if(hudRushBtn){
   const canRush=x.farmStage!=null||!x.push||x.retryTick>s.tick||x.adaptiveUntil>0;
   hudRushBtn.hidden=!canRush;hudRushBtn.disabled=!!s.paused;
   text(hudRushBtn,x.boss?'Boss S'+x.stage:'Push S'+x.stage);
  }
  if(dpsNode){
   text(dpsNode,metrics.dps>0?'DPS '+formatCompactNumber(metrics.dps)+'/s':'DPS —');
   dpsNode.title=metrics.dps>0?'Peak '+formatCompactNumber(metrics.peakHit)+' · Burst '+metrics.burstShare+'% · '+formatCompactNumber(metrics.gpm)+' G/m · '+metrics.kpm.toFixed(1)+' kills/min':'Rolling 10s DPS';
  }
  if(analyticsDps&&analyticsStats&&burstFill){
   text(analyticsDps,metrics.dps>0?'DPS '+formatCompactNumber(metrics.dps)+'/s'+(metrics.gpm>0?' · '+formatCompactNumber(metrics.gpm)+' G/m':''):'Live DPS —');
   if(powerBadge)text(powerBadge,'PWR '+formatCompactNumber(computeCombatPower(s)));
   text(analyticsStats,'Peak '+formatCompactNumber(metrics.peakHit)+' · Burst '+metrics.burstShare+'% · Best x'+metrics.bestStreak);
   burstFill.style.width=Math.max(0,Math.min(100,metrics.burstShare))+'%';
  }
  if(sparkline&&sparkBars.length){
   sparkline.dataset.fever=String(inFever);
   const hist=metrics.dpsHistory??[];
   const maxVal=Math.max(1,...hist);
   for(let i=0;i<sparkBars.length;i++){
    const v=hist[i]??0,pct=Math.max(10,Math.round((v/maxVal)*100));
    sparkBars[i].style.height=pct+'%';
    sparkBars[i].dataset.peak=String(v>0&&v===maxVal);
   }
  }
  const activeSet=x.loot?.sets?.find(q=>q.overdrive)||x.loot?.sets?.find(q=>q.active);
  const wispReady=x.stage>=2||x.level>=2||inFever;
  const bladeCount=inFever||x.stage>=15||activeSet?.overdrive?3:x.stage>=5||s.contentProgression?.evolution||activeSet?2:0;
  if(feverLabel&&feverFill){
   const pct=s.weaponChain?.fever?Math.min(100,Math.round(((s.weaponChain.feverRemaining??0)/720)*100)):metrics.feverPercent;
   text(feverLabel,inFever?'FEVER RAMPAGE · '+feverSec+'s':'Fever '+pct+'%');
   feverFill.style.width=Math.max(0,Math.min(100,pct))+'%';
  }
  if(synergyLine){
   const parts=[];
   if(s.contentProgression?.evolution?.name)parts.push(s.contentProgression.evolution.name);
   if(wispReady)parts.push(bladeCount?'Wisp + '+bladeCount+' Blades':'Ember Wisp');
   if(activeSet)parts.push(activeSet.name+(activeSet.overdrive?' OD':''));
   text(synergyLine,parts.join(' · ')||'Stage '+x.stage+' Vanguard');
  }
  const shopReady=(x.workshop??[]).filter(w=>w.available).length;
  const skillsReady=(x.skills??[]).filter(sk=>sk.available).length;
  if(quickSpendBtn){
   quickSpendBtn.disabled=!!s.paused||shopReady===0;
   quickSpendBtn.dataset.affordable=String(shopReady>0);
   text(quickSpendBtn,shopReady>0?'Spend Gold ('+shopReady+') [G]':'Spend Gold [G]');
  }
  if(quickSkillBtn){
   quickSkillBtn.disabled=!!s.paused||skillsReady===0;
   quickSkillBtn.dataset.affordable=String(skillsReady>0);
   text(quickSkillBtn,skillsReady>0?'Spend SP ('+x.availablePoints+') [S]':'Spend SP [S]');
  }
  if(quickGearBtn){
   quickGearBtn.disabled=!!s.paused||upgradableEquipped===0;
   quickGearBtn.dataset.affordable=String(upgradableEquipped>0);
   text(quickGearBtn,upgradableEquipped>0?'Gear+ ('+upgradableEquipped+') [U]':'Gear+ [U]');
  }
  if(autoGearBtn)autoGearBtn.disabled=!!s.paused;
  if(flashNode){
   if(metrics.flash)flashNode.dataset.kind=metrics.flash;
   else if(inFever)flashNode.dataset.kind='fever';
   else delete flashNode.dataset.kind;
  }
  const nextBossStage=Math.ceil(x.stage/5)*5;
  const tally=[metrics.bossesDefeated?metrics.bossesDefeated+' Bosses':'',gildedKills?gildedKills+' Gilded':'',metrics.ultimatesFired?metrics.ultimatesFired+' Ults':'',metrics.feversTriggered?metrics.feversTriggered+' Fevers':''].filter(Boolean).join(', ');
  text(by('hud-run-stats'),'XP '+s.xp+' · Defeated '+s.kills+(tally?' ('+tally+')':'')+' · '+Math.floor(s.tick/60)+'s'+(metrics.dps>0?' · DPS '+formatCompactNumber(metrics.dps)+'/s · Peak '+formatCompactNumber(metrics.peakHit):'')+(s.weaponChain?' · '+({Impact:'Impact — 3 attacks. Counters count twice.',Flurry:'Flurry — 4 attacks, under 2s apart. Switch targets freely.',Hunt:'Hunt — hit the same target twice.'}[s.weaponChain.style])+' Manual Brace primes a counter.':''));
  const canCraft=!!x.loot&&x.loot.materials>=x.loot.craftCost;
  const canUpgradeEquipped=upgradableEquipped>0;
  const canAwaken=!!x.loot&&x.loot.items.some(i=>i.canAwaken);
  const upgradesReady=!management&&(x.availablePoints>0||canCraft||canUpgradeEquipped||canAwaken);
  if(managementToggle.dataset)managementToggle.dataset.ready=String(upgradesReady);
  if(!management)text(managementToggle,x.availablePoints>0?'Build · '+x.availablePoints+' SP':canAwaken?'Build · Awaken':canUpgradeEquipped?'Build · Gear+':canCraft?'Build · Craft':'Build');
  text(by('quick-stage'),'Stage '+(x.farmStage??x.stage)+(x.farmStage?' / '+x.stage:' / '+x.maxStage));
  text(by('quick-gold'),x.gold.toLocaleString()+' G');text(by('quick-sp'),x.availablePoints+' SP');
  text(by('quick-mode'),x.adaptiveUntil?'Recovering':x.push?(x.boss?'Boss Stage':'Push · Boss S'+nextBossStage):'Farming');
  text(by('quick-level'),'Lv '+x.level);
  text(by('quick-gear'),(x.loot?.items.filter(i=>i.equipped).length??0)+'/7 gear'+(activeSet?(activeSet.overdrive?' · '+activeSet.name+' OD':' · '+activeSet.name):''));
  const gauge=by('stage-gauge'),stageProgress=by('stage-progress');gauge.hidden=x.farmStage!=null;
  stageProgress.max=Math.max(1,x.quota??1);stageProgress.value=Math.min(stageProgress.max,x.progress??0);
  text(by('stage-progress-label'),x.bossDue?'Boss gate':stageProgress.value+'/'+stageProgress.max+' kills');
  cast.setAttribute('aria-pressed',String(x.autoCast));cast.disabled=!!s.paused;
  text(cast,x.autoCast?'Auto cast':'Manual cast');
  const c=s.timedCounter,remaining=c?.ready?Math.max(0,Math.ceil((c.until-s.tick)/6)/10):0;
  counter.dataset.state=c?.ready?'ready':c?.landed?'landed':c?.guarding?'guarding':'idle';
  const chain=s.weaponChain;
  const surgeTag=chain?.fever?' · FEVER':chain?.surge>=2?' · SURGE x'+chain.surge:'';
  const prompt=chain?(chain.bonus?chain.style+' +'+chain.bonus+surgeTag:chain.style+' '+chain.count+'/'+chain.goal+(chain.count?' · '+(Math.ceil((chain.until-s.tick)/6)/10).toFixed(1)+'s':'')+surgeTag):'Brace to counter';
  text(counter,c?.ready?'Counter ready · '+remaining.toFixed(1)+'s':c?.landed?'Counter landed':c?.guarding?'Brace active':prompt);
  const b=bossPresentation(s);root.hidden=!b;
  if(stageBanner){
   const showBanner=s.tick<stageBannerUntil&&(stageBannerKind==='phase'||!b);
   stageBanner.hidden=!showBanner;
   if(showBanner){stageBanner.dataset.kind=stageBannerKind;text(stageBanner,stageBannerText);}
  }
  if(streakNode){
   const showFever=!b&&inFever;
   const showStreak=!b&&(showFever||(metrics.streak>=2&&!!metrics.streakLabel));
   streakNode.hidden=!showStreak;
   if(showStreak){
    streakNode.dataset.tier=showFever?'fever':metrics.streak>=10?'unstoppable':metrics.streak>=5?'rampage':'double';
    text(streakNode,showFever?('FEVER RAMPAGE · '+feverSec+'s'+(metrics.streak>=2?' · x'+metrics.streak:'')):metrics.streakLabel);
   }
  }
  if(!b)return;
  root.dataset.warning=String(!!b.warning);root.dataset.style=b.style;root.dataset.exposed=String(b.exposed);
  text(by('boss-name'),b.name+' · Phase '+b.phase+'/3');text(by('boss-hp-label'),b.hp+' / '+b.maxHp);
  const hp=by('boss-hp'),poise=by('boss-poise');hp.max=b.maxHp;hp.value=b.hp;poise.max=b.threshold;poise.value=b.poise;
  text(by('boss-poise-label'),b.dodgeGain?'DODGE +'+b.dodgeGain:b.exposed?'EXPOSED':b.pending?'BREAK READY':b.poise+'/'+b.threshold);
  text(by('boss-instruction'),b.instruction);
 }
 return {update,reset(){hudActive=false;setExpanded(false);setManagement(false);seenRun=null;seenLoot.clear();seenGilded.clear();toastUntil=-1;stageBannerUntil=-1;lastCleared=0;lastBossPhaseTick=-1;lastAutoUltTick=-100;lastAutoGearTick=-100;gildedKills=0;if(toastNode)toastNode.hidden=true;if(streakNode)streakNode.hidden=true;if(stageBanner)stageBanner.hidden=true;if(hudRushBtn)hudRushBtn.hidden=true;if(flashNode)delete flashNode.dataset.kind;root.hidden=summary.hidden=combatMode.hidden=true;detail.hidden=false;managementPanel.hidden=false;}};
}
export function createCombatIdentityMarkers(T,scene){
 const group=new T.Group();group.name='G37 pooled identity badges';scene.add(group);
 const cone=new T.ConeGeometry(1,1,4),box=new T.BoxGeometry(1,1,1),orb=new T.OctahedronGeometry(1),ring=new T.TorusGeometry(1,.14,8,24),crest=new T.CylinderGeometry(.55,1,1,5);
 const auraGeo=new T.RingGeometry(.76,1,36),beamGeo=new T.CylinderGeometry(1.1,2.4,48,12,1,true);
 const wispGeo=new T.OctahedronGeometry(1.5,0),bladeGeo=new T.ConeGeometry(1.1,6.2,4),arcGeo=new T.CylinderGeometry(.42,.42,1,6),wingGeo=new T.ConeGeometry(2.6,12,3);
 const auraMat=new T.MeshBasicMaterial({color:0xf2db91,transparent:true,opacity:.68,depthWrite:false,side:T.DoubleSide});
 const bossAura=new T.Mesh(auraGeo,auraMat);bossAura.name='g44-boss-aura';bossAura.rotation.x=-Math.PI/2;bossAura.visible=false;group.add(bossAura);
 // G56 pooled Boss outer shock-halo ring for Phase 2/3 & Enrage telegraphing.
 const bossHaloMat=new T.MeshBasicMaterial({color:0xff6a3d,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
 const bossHalo=new T.Mesh(auraGeo,bossHaloMat);bossHalo.name='g56-boss-outer-halo';bossHalo.rotation.x=-Math.PI/2;bossHalo.visible=false;group.add(bossHalo);
 // G57–G102 pooled Hero Resonance/Echo/Sanctum/Citadel/Forge/Relic/Crown/Legend/Epic/Mythic/Surge/Frontier/Affix/Overdrive/Paragon/Zenith/Aegis/Sovereign/Chrono/Astral/Apex/Celestial/Empyrean/Nova/Solstice/Eternity/Infinity/Radiant/Primordial/Transcendent/Genesis/Eclipse/Horizon/Vortex/Singularity/Abyss/AstralFlare/AstralPulse/AstralNova/AstralVortex/AstralCrown/AstralSpire/AstralNexus Halos & Fever Beacon.
 const heroResonanceMat=new T.MeshBasicMaterial({color:0x7ee6c4,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
 const heroResonance=new T.Mesh(auraGeo,heroResonanceMat);heroResonance.name='g57-hero-resonance-halo';heroResonance.rotation.x=-Math.PI/2;heroResonance.visible=false;group.add(heroResonance);
 const echoRingMat=new T.MeshBasicMaterial({color:0xffd470,transparent:true,opacity:.35,depthWrite:false,side:T.DoubleSide});
 const echoRing=new T.Mesh(ring,echoRingMat);echoRing.name='g58-ascension-echo-ring';echoRing.rotation.x=Math.PI/2;echoRing.visible=false;group.add(echoRing);
 const sanctumRingMat=new T.MeshBasicMaterial({color:0xb095ff,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});
 const sanctumRing=new T.Mesh(auraGeo,sanctumRingMat);sanctumRing.name='g61-sanctum-ring';sanctumRing.rotation.x=-Math.PI/2;sanctumRing.visible=false;group.add(sanctumRing);
 const citadelRingMat=new T.MeshBasicMaterial({color:0xe78b42,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide});
 const citadelRing=new T.Mesh(auraGeo,citadelRingMat);citadelRing.name='g62-citadel-ring';citadelRing.rotation.x=-Math.PI/2;citadelRing.visible=false;group.add(citadelRing);
 const forgeRingMat=new T.MeshBasicMaterial({color:0xff7b3d,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide});
 const forgeRing=new T.Mesh(ring,forgeRingMat);forgeRing.name='g63-forge-ring';forgeRing.rotation.x=Math.PI/2;forgeRing.visible=false;group.add(forgeRing);
 const relicHaloMat=new T.MeshBasicMaterial({color:0xffd875,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide});
 const relicHalo=new T.Mesh(ring,relicHaloMat);relicHalo.name='g65-relic-halo';relicHalo.rotation.x=Math.PI/2;relicHalo.visible=false;group.add(relicHalo);
 const crownHaloMat=new T.MeshBasicMaterial({color:0xf26bff,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
 const crownHalo=new T.Mesh(auraGeo,crownHaloMat);crownHalo.name='g66-crown-halo';crownHalo.rotation.x=-Math.PI/2;crownHalo.visible=false;group.add(crownHalo);
 const legendHaloMat=new T.MeshBasicMaterial({color:0xffc857,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});
 const legendHalo=new T.Mesh(auraGeo,legendHaloMat);legendHalo.name='g67-legend-halo';legendHalo.rotation.x=-Math.PI/2;legendHalo.visible=false;group.add(legendHalo);
 const epicAuraMat=new T.MeshBasicMaterial({color:0x9e82ff,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide});
 const epicAura=new T.Mesh(ring,epicAuraMat);epicAura.name='g68-epic-aura';epicAura.rotation.x=Math.PI/2;epicAura.visible=false;group.add(epicAura);
 const mythicHaloMat=new T.MeshBasicMaterial({color:0xf26bff,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide});
 const mythicHalo=new T.Mesh(ring,mythicHaloMat);mythicHalo.name='g69-mythic-halo';mythicHalo.rotation.x=Math.PI/2;mythicHalo.visible=false;group.add(mythicHalo);
 const surgeHaloMat=new T.MeshBasicMaterial({color:0x79e2ff,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});
 const surgeHalo=new T.Mesh(auraGeo,surgeHaloMat);surgeHalo.name='g70-surge-halo';surgeHalo.rotation.x=-Math.PI/2;surgeHalo.visible=false;group.add(surgeHalo);
 const frontierHaloMat=new T.MeshBasicMaterial({color:0x81d1ad,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide});
 const frontierHalo=new T.Mesh(ring,frontierHaloMat);frontierHalo.name='g71-frontier-halo';frontierHalo.rotation.x=Math.PI/2;frontierHalo.visible=false;group.add(frontierHalo);
 const affixHaloMat=new T.MeshBasicMaterial({color:0xffb85c,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide});
 const affixHalo=new T.Mesh(auraGeo,affixHaloMat);affixHalo.name='g72-affix-halo';affixHalo.rotation.x=-Math.PI/2;affixHalo.visible=false;group.add(affixHalo);
 const overdriveHaloMat=new T.MeshBasicMaterial({color:0xf06bff,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});
 const overdriveHalo=new T.Mesh(ring,overdriveHaloMat);overdriveHalo.name='g73-overdrive-halo';overdriveHalo.rotation.x=Math.PI/2;overdriveHalo.visible=false;group.add(overdriveHalo);
 const paragonHaloMat=new T.MeshBasicMaterial({color:0xffe484,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
 const paragonHalo=new T.Mesh(auraGeo,paragonHaloMat);paragonHalo.name='g74-paragon-halo';paragonHalo.rotation.x=-Math.PI/2;paragonHalo.visible=false;group.add(paragonHalo);
 const zenithHaloMat=new T.MeshBasicMaterial({color:0xff7b3d,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide});
 const zenithHalo=new T.Mesh(ring,zenithHaloMat);zenithHalo.name='g75-zenith-halo';zenithHalo.rotation.x=Math.PI/2;zenithHalo.visible=false;group.add(zenithHalo);
 const aegisHaloMat=new T.MeshBasicMaterial({color:0x8ce8ff,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});
 const aegisHalo=new T.Mesh(auraGeo,aegisHaloMat);aegisHalo.name='g76-aegis-halo';aegisHalo.rotation.x=-Math.PI/2;aegisHalo.visible=false;group.add(aegisHalo);
 const sovereignHaloMat=new T.MeshBasicMaterial({color:0x5ee8ff,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
 const sovereignHalo=new T.Mesh(ring,sovereignHaloMat);sovereignHalo.name='g77-sovereign-halo';sovereignHalo.rotation.x=Math.PI/2;sovereignHalo.visible=false;group.add(sovereignHalo);
 const chronoHaloMat=new T.MeshBasicMaterial({color:0x7ee6c4,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});
 const chronoHalo=new T.Mesh(auraGeo,chronoHaloMat);chronoHalo.name='g78-chrono-halo';chronoHalo.rotation.x=-Math.PI/2;chronoHalo.visible=false;group.add(chronoHalo);
 const astralHaloMat=new T.MeshBasicMaterial({color:0xc59aff,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
 const astralHalo=new T.Mesh(ring,astralHaloMat);astralHalo.name='g79-astral-halo';astralHalo.rotation.x=Math.PI/2;astralHalo.visible=false;group.add(astralHalo);
 const apexHaloMat=new T.MeshBasicMaterial({color:0xffd875,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide});
 const apexHalo=new T.Mesh(auraGeo,apexHaloMat);apexHalo.name='g80-apex-halo';apexHalo.rotation.x=-Math.PI/2;apexHalo.visible=false;group.add(apexHalo);
 const celestialHaloMat=new T.MeshBasicMaterial({color:0x7ef5c9,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide});
 const celestialHalo=new T.Mesh(ring,celestialHaloMat);celestialHalo.name='g81-celestial-halo';celestialHalo.rotation.x=Math.PI/2;celestialHalo.visible=false;group.add(celestialHalo);
 const empyreanHaloMat=new T.MeshBasicMaterial({color:0xff9c42,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
 const empyreanHalo=new T.Mesh(auraGeo,empyreanHaloMat);empyreanHalo.name='g82-empyrean-halo';empyreanHalo.rotation.x=-Math.PI/2;empyreanHalo.visible=false;group.add(empyreanHalo);
 const novaHaloMat=new T.MeshBasicMaterial({color:0xffe484,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
 const novaHalo=new T.Mesh(ring,novaHaloMat);novaHalo.name='g83-nova-halo';novaHalo.rotation.x=Math.PI/2;novaHalo.visible=false;group.add(novaHalo);
 const solsticeHaloMat=new T.MeshBasicMaterial({color:0xf26bff,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
 const solsticeHalo=new T.Mesh(auraGeo,solsticeHaloMat);solsticeHalo.name='g84-solstice-halo';solsticeHalo.rotation.x=-Math.PI/2;solsticeHalo.visible=false;group.add(solsticeHalo);
 const eternityHaloMat=new T.MeshBasicMaterial({color:0x79e2ff,transparent:true,opacity:.34,depthWrite:false,side:T.DoubleSide});
 const eternityHalo=new T.Mesh(ring,eternityHaloMat);eternityHalo.name='g85-eternity-halo';eternityHalo.rotation.x=Math.PI/2;eternityHalo.visible=false;group.add(eternityHalo);
 const infinityHaloMat=new T.MeshBasicMaterial({color:0xffd875,transparent:true,opacity:.34,depthWrite:false,side:T.DoubleSide});
 const infinityHalo=new T.Mesh(auraGeo,infinityHaloMat);infinityHalo.name='g86-infinity-halo';infinityHalo.rotation.x=-Math.PI/2;infinityHalo.visible=false;group.add(infinityHalo);
 const radiantHaloMat=new T.MeshBasicMaterial({color:0xfff0a8,transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide});
 const radiantHalo=new T.Mesh(ring,radiantHaloMat);radiantHalo.name='g87-radiant-halo';radiantHalo.rotation.x=Math.PI/2;radiantHalo.visible=false;group.add(radiantHalo);
 const primordialHaloMat=new T.MeshBasicMaterial({color:0x9e82ff,transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide});
 const primordialHalo=new T.Mesh(auraGeo,primordialHaloMat);primordialHalo.name='g88-primordial-halo';primordialHalo.rotation.x=-Math.PI/2;primordialHalo.visible=false;group.add(primordialHalo);
 const transcendentHaloMat=new T.MeshBasicMaterial({color:0x5ee8ff,transparent:true,opacity:.38,depthWrite:false,side:T.DoubleSide});
 const transcendentHalo=new T.Mesh(ring,transcendentHaloMat);transcendentHalo.name='g89-transcendent-halo';transcendentHalo.rotation.x=Math.PI/2;transcendentHalo.visible=false;group.add(transcendentHalo);
 const genesisHaloMat=new T.MeshBasicMaterial({color:0x7ef5c9,transparent:true,opacity:.38,depthWrite:false,side:T.DoubleSide});
 const genesisHalo=new T.Mesh(auraGeo,genesisHaloMat);genesisHalo.name='g90-genesis-halo';genesisHalo.rotation.x=-Math.PI/2;genesisHalo.visible=false;group.add(genesisHalo);
 const eclipseHaloMat=new T.MeshBasicMaterial({color:0xe65c7a,transparent:true,opacity:.4,depthWrite:false,side:T.DoubleSide});
 const eclipseHalo=new T.Mesh(ring,eclipseHaloMat);eclipseHalo.name='g91-eclipse-halo';eclipseHalo.rotation.x=Math.PI/2;eclipseHalo.visible=false;group.add(eclipseHalo);
 const horizonHaloMat=new T.MeshBasicMaterial({color:0xffb85c,transparent:true,opacity:.4,depthWrite:false,side:T.DoubleSide});
 const horizonHalo=new T.Mesh(auraGeo,horizonHaloMat);horizonHalo.name='g92-horizon-halo';horizonHalo.rotation.x=-Math.PI/2;horizonHalo.visible=false;group.add(horizonHalo);
 const vortexHaloMat=new T.MeshBasicMaterial({color:0xc59aff,transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide});
 const vortexHalo=new T.Mesh(ring,vortexHaloMat);vortexHalo.name='g93-vortex-halo';vortexHalo.rotation.x=Math.PI/2;vortexHalo.visible=false;group.add(vortexHalo);
 const singularityHaloMat=new T.MeshBasicMaterial({color:0xff7b3d,transparent:true,opacity:.44,depthWrite:false,side:T.DoubleSide});
 const singularityHalo=new T.Mesh(auraGeo,singularityHaloMat);singularityHalo.name='g94-singularity-halo';singularityHalo.rotation.x=-Math.PI/2;singularityHalo.visible=false;group.add(singularityHalo);
 const abyssHaloMat=new T.MeshBasicMaterial({color:0x79e2ff,transparent:true,opacity:.44,depthWrite:false,side:T.DoubleSide});
 const abyssHalo=new T.Mesh(ring,abyssHaloMat);abyssHalo.name='g95-abyss-halo';abyssHalo.rotation.x=Math.PI/2;abyssHalo.visible=false;group.add(abyssHalo);
 const astralFlareHaloMat=new T.MeshBasicMaterial({color:0xf26bff,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide});
 const astralFlareHalo=new T.Mesh(auraGeo,astralFlareHaloMat);astralFlareHalo.name='g96-astral-flare-halo';astralFlareHalo.rotation.x=-Math.PI/2;astralFlareHalo.visible=false;group.add(astralFlareHalo);
 const astralPulseHaloMat=new T.MeshBasicMaterial({color:0x7ef5c9,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide});
 const astralPulseHalo=new T.Mesh(ring,astralPulseHaloMat);astralPulseHalo.name='g97-astral-pulse-halo';astralPulseHalo.rotation.x=Math.PI/2;astralPulseHalo.visible=false;group.add(astralPulseHalo);
 const astralNovaHaloMat=new T.MeshBasicMaterial({color:0xffe484,transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide});
 const astralNovaHalo=new T.Mesh(auraGeo,astralNovaHaloMat);astralNovaHalo.name='g98-astral-nova-halo';astralNovaHalo.rotation.x=-Math.PI/2;astralNovaHalo.visible=false;group.add(astralNovaHalo);
 const astralVortexHaloMat=new T.MeshBasicMaterial({color:0x5ee8ff,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide});
 const astralVortexHalo=new T.Mesh(ring,astralVortexHaloMat);astralVortexHalo.name='g99-astral-vortex-halo';astralVortexHalo.rotation.x=Math.PI/2;astralVortexHalo.visible=false;group.add(astralVortexHalo);
 const astralCrownHaloMat=new T.MeshBasicMaterial({color:0xffd875,transparent:true,opacity:.52,depthWrite:false,side:T.DoubleSide});
 const astralCrownHalo=new T.Mesh(auraGeo,astralCrownHaloMat);astralCrownHalo.name='g100-astral-crown-halo';astralCrownHalo.rotation.x=-Math.PI/2;astralCrownHalo.visible=false;group.add(astralCrownHalo);
 const astralSpireHaloMat=new T.MeshBasicMaterial({color:0xc59aff,transparent:true,opacity:.54,depthWrite:false,side:T.DoubleSide});
 const astralSpireHalo=new T.Mesh(ring,astralSpireHaloMat);astralSpireHalo.name='g101-astral-spire-halo';astralSpireHalo.rotation.x=Math.PI/2;astralSpireHalo.visible=false;group.add(astralSpireHalo);
 const astralNexusHaloMat=new T.MeshBasicMaterial({color:0x7ef5c9,transparent:true,opacity:.56,depthWrite:false,side:T.DoubleSide});
 const astralNexusHalo=new T.Mesh(auraGeo,astralNexusHaloMat);astralNexusHalo.name='g102-astral-nexus-halo';astralNexusHalo.rotation.x=-Math.PI/2;astralNexusHalo.visible=false;group.add(astralNexusHalo);
 const feverBeaconMat=new T.MeshBasicMaterial({color:0xff9c42,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
 const feverBeacon=new T.Mesh(beamGeo,feverBeaconMat);feverBeacon.name='g64-fever-beacon';feverBeacon.visible=false;group.add(feverBeacon);
 // G59/G60 pooled Hero Overdrive Crown Crest & Vanguard Aura Ring around the Knight.
 const overdriveCrownMat=new T.MeshBasicMaterial({color:0xffe478,transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide});
 const overdriveCrown=new T.Mesh(crest,overdriveCrownMat);overdriveCrown.name='g59-overdrive-crown';overdriveCrown.visible=false;group.add(overdriveCrown);
 const vanguardRingMat=new T.MeshBasicMaterial({color:0x8ce8ff,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
 const vanguardRing=new T.Mesh(auraGeo,vanguardRingMat);vanguardRing.name='g60-vanguard-aura-ring';vanguardRing.rotation.x=-Math.PI/2;vanguardRing.visible=false;group.add(vanguardRing);
 const heroAuraMat=new T.MeshBasicMaterial({color:0xffb85c,transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide});
 const heroAura=new T.Mesh(auraGeo,heroAuraMat);heroAura.name='g48-hero-overdrive-aura';heroAura.rotation.x=-Math.PI/2;heroAura.visible=false;group.add(heroAura);
 // G55 pooled Hero Spirit Wings & Boss Phase Transition Shockwave.
 const wingMat=new T.MeshBasicMaterial({color:0xffcf70,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide});
 const heroWings=Array.from({length:2},(_,idx)=>{
  const m=new T.Mesh(wingGeo,wingMat);m.name='g55-hero-wing-'+idx;m.visible=false;group.add(m);return m;
 });
 const bossPhaseRingMat=new T.MeshBasicMaterial({color:0xff523d,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
 const bossPhaseRing=new T.Mesh(auraGeo,bossPhaseRingMat);bossPhaseRing.name='g55-boss-phase-ring';bossPhaseRing.rotation.x=-Math.PI/2;bossPhaseRing.visible=false;
 group.add(bossPhaseRing);
 // G54 pooled Orbital Blade Track Ring, Timed Counter Crest & Ultimate Impact Nova.
 const bladeOrbitMat=new T.MeshBasicMaterial({color:0x73e4ff,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});
 const bladeOrbit=new T.Mesh(auraGeo,bladeOrbitMat);bladeOrbit.name='g54-blade-orbit';bladeOrbit.rotation.x=-Math.PI/2;bladeOrbit.visible=false;
 const counterCrestMat=new T.MeshBasicMaterial({color:0xffe494,transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide});
 const counterCrest=new T.Mesh(ring,counterCrestMat);counterCrest.name='g54-counter-crest';counterCrest.rotation.x=Math.PI/2;counterCrest.visible=false;
 const ultNovaPillarMat=new T.MeshBasicMaterial({color:0xffef9e,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
 const ultNovaRingMat=new T.MeshBasicMaterial({color:0xffc857,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
 const ultNovaPillar=new T.Mesh(beamGeo,ultNovaPillarMat);ultNovaPillar.name='g54-ult-nova-pillar';ultNovaPillar.visible=false;
 const ultNovaRing=new T.Mesh(auraGeo,ultNovaRingMat);ultNovaRing.name='g54-ult-nova-ring';ultNovaRing.rotation.x=-Math.PI/2;ultNovaRing.visible=false;
 group.add(bladeOrbit,counterCrest,ultNovaPillar,ultNovaRing);
 // G50/G53 pooled Gilded Crawler crown, ring & 8-shard Golden Coin Shower burst.
 const gildedMat=new T.MeshStandardMaterial({color:0xffe46b,emissive:new T.Color(0xffb822),emissiveIntensity:1.3,roughness:.2,metalness:.8});
 const gildedRingMat=new T.MeshBasicMaterial({color:0xffd84d,transparent:true,opacity:.75,depthWrite:false,side:T.DoubleSide});
 const gildedCrown=new T.Mesh(orb,gildedMat);gildedCrown.name='g50-gilded-crown';gildedCrown.visible=false;
 const gildedRing=new T.Mesh(auraGeo,gildedRingMat);gildedRing.rotation.x=-Math.PI/2;gildedRing.visible=false;
 group.add(gildedCrown,gildedRing);
 const coinShowerMat=new T.MeshBasicMaterial({color:0xffe066,transparent:true,opacity:0,depthWrite:false});
 const coinShards=Array.from({length:8},(_,idx)=>{
  const m=new T.Mesh(orb,coinShowerMat);m.name='g53-coin-shard-'+idx;m.visible=false;group.add(m);return m;
 });
 // G53 pooled Boss Break emerald pillar + shockwave ring.
 const breakPillarMat=new T.MeshBasicMaterial({color:0x7ef5c9,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
 const breakRingMat=new T.MeshBasicMaterial({color:0x7ef5c9,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
 const breakPillar=new T.Mesh(beamGeo,breakPillarMat);breakPillar.name='g53-boss-break-pillar';breakPillar.visible=false;
 const breakRing=new T.Mesh(auraGeo,breakRingMat);breakRing.rotation.x=-Math.PI/2;breakRing.visible=false;
 group.add(breakPillar,breakRing);
 // G49/G51 pooled Spirit Relics: Ember Wisp + attack bolt + up to 3 Orbital Blades around Knight.
 const wispMat=new T.MeshStandardMaterial({color:0xffdfa0,emissive:new T.Color(0xff9438),emissiveIntensity:1.15,roughness:.25});
 const wispHaloMat=new T.MeshBasicMaterial({color:0xffb85c,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide});
 const wisp=new T.Mesh(wispGeo,wispMat);wisp.name='g49-spirit-wisp';wisp.visible=false;
 const wispHalo=new T.Mesh(auraGeo,wispHaloMat);wispHalo.rotation.x=-Math.PI/2;wispHalo.visible=false;
 const wispBoltMat=new T.MeshBasicMaterial({color:0xffb85c,transparent:true,opacity:0,depthWrite:false});
 const wispBolt=new T.Mesh(arcGeo,wispBoltMat);wispBolt.name='g51-wisp-bolt';wispBolt.visible=false;
 group.add(wisp,wispHalo,wispBolt);
 const bladeMat=new T.MeshStandardMaterial({color:0xb8ecff,emissive:new T.Color(0x62d6ff),emissiveIntensity:.95,roughness:.22,metalness:.65});
 const orbitalBlades=Array.from({length:3},(_,idx)=>{
  const m=new T.Mesh(bladeGeo,bladeMat);m.name='g49-orbital-blade-'+idx;m.visible=false;group.add(m);return m;
 });
 // G51 pooled 3D Corpse Bursts (6) & Chain Energy Arcs (3) for explosive kill/proc visuals.
 const corpseBursts=Array.from({length:6},(_,idx)=>{
  const coreMat=new T.MeshBasicMaterial({color:0xff9a44,transparent:true,opacity:0,depthWrite:false});
  const ringMat=new T.MeshBasicMaterial({color:0xff9a44,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  const core=new T.Mesh(orb,coreMat);core.name='g51-corpse-burst-'+idx;core.visible=false;
  const blast=new T.Mesh(auraGeo,ringMat);blast.rotation.x=-Math.PI/2;blast.visible=false;
  group.add(core,blast);return {core,coreMat,blast,ringMat};
 });
 const chainArcs=Array.from({length:3},(_,idx)=>{
  const mat=new T.MeshBasicMaterial({color:0x79e2ff,transparent:true,opacity:0,depthWrite:false});
  const mesh=new T.Mesh(arcGeo,mat);mesh.name='g51-chain-arc-'+idx;mesh.visible=false;
  group.add(mesh);return {mesh,mat};
 });
 const beams=Array.from({length:2},(_,idx)=>{
  const beamMat=new T.MeshBasicMaterial({color:0xffc857,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  const haloMat=new T.MeshBasicMaterial({color:0xffc857,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  const beam=new T.Mesh(beamGeo,beamMat);beam.name='g45-loot-beam-'+idx;beam.visible=false;
  const halo=new T.Mesh(auraGeo,haloMat);halo.rotation.x=-Math.PI/2;halo.visible=false;
  group.add(beam,halo);
  return {beam,beamMat,halo,haloMat,until:-1,x:0,z:0,color:0xffc857};
 });
 const slots=Array.from({length:8},()=>{
  const node=new T.Group(),mat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.88,depthWrite:false});
  const shapes=[cone,box,orb,ring,crest].map(g=>{const m=new T.Mesh(g,mat);m.visible=false;node.add(m);return m;});
  group.add(node);node.visible=false;return {node,mat,shapes};
 });
 const upVec=new T.Vector3(0,1,0),va=new T.Vector3(),vb=new T.Vector3(),vd=new T.Vector3();
 function placeBeam(mesh,x1,y1,z1,x2,y2,z2,thickness){
  va.set(x1,y1,z1);vb.set(x2,y2,z2);vd.subVectors(vb,va);const len=vd.length();
  if(len<1e-3){mesh.visible=false;return;}
  mesh.position.copy(va).addScaledVector(vd,.5);
  mesh.quaternion.setFromUnitVectors(upVec,vd.multiplyScalar(1/len));
  mesh.scale.set(thickness,len,thickness);mesh.visible=true;
 }
 let beamRun=null,beamCursor=0,seenItems=new Set();
 function update(s){
  group.visible=!!s?.idle?.endless&&s.status==='running';if(!group.visible)return;
  if(s.runId!==beamRun){
   beamRun=s.runId;seenItems=new Set((s.idle.loot?.items??[]).map(i=>i.id));
   for(const slot of beams){slot.until=-1;slot.beam.visible=slot.halo.visible=false;}
  }else if(s.idle.loot?.items){
   for(const item of s.idle.loot.items){
    if(seenItems.has(item.id))continue;
    seenItems.add(item.id);
    const rarityKey=normalizeLootRarity(item.rarity);
    if(!rarityKey||!Object.hasOwn(lootRarityColor,rarityKey))continue;
    const slot=beams[beamCursor++%beams.length];
    slot.color=lootRarityColor[rarityKey];
    slot.x=s.player.position.x+(beamCursor%2?14:-14);slot.z=s.player.position.y;
    slot.until=(s.tick??0)+210;
   }
  }
  const tick=s.tick??0;
  for(const slot of beams){
   const active=tick<slot.until;slot.beam.visible=slot.halo.visible=active;
   if(!active)continue;
   const life=Math.max(0,Math.min(1,(slot.until-tick)/210)),pulse=.5+.5*Math.sin(tick*.16);
   slot.beam.position.set(slot.x,24,slot.z);slot.beam.scale.set(1+.18*pulse,1,1+.18*pulse);
   slot.beamMat.color.setHex(slot.color);slot.beamMat.opacity=Math.min(.55,life*.75);
   slot.halo.position.set(slot.x,.42,slot.z);slot.halo.scale.setScalar(8+4*pulse);
   slot.haloMat.color.setHex(slot.color);slot.haloMat.opacity=Math.min(.82,life);
  }
  const metrics=readIdleTelemetry(s.runId,tick,s.kills);
  const effects=readIdleEffects(s.runId,tick);
  const inFever=!!s.weaponChain?.fever||metrics.feverActive;
  const overdriveLevel=inFever?3:Math.max(s.weaponChain?.surge??0,metrics.streak>=10?3:metrics.streak>=5?2:0);
  heroAura.visible=overdriveLevel>=2&&!!s.player?.position;
  if(heroAura.visible){
   const pulse=.5+.5*Math.sin(tick*.18);
   heroAura.position.set(s.player.position.x,.34,s.player.position.y);
   heroAura.scale.setScalar(14+overdriveLevel*2.4+2.8*pulse);
   heroAuraMat.color.setHex(inFever?0xff7b3d:overdriveLevel>=3?0xf06bff:0xffb24c);
   heroAuraMat.opacity=.46+.28*pulse;
  }
  const activeEnemies=s.creatures.filter(a=>a.state==='active');
  const gildedActor=activeEnemies.find(a=>!a.idleBoss&&a.id%10===0);
  gildedCrown.visible=gildedRing.visible=!!gildedActor;
  if(gildedActor){
   const pulse=.5+.5*Math.sin(tick*.2);
   gildedCrown.position.set(gildedActor.position.x,22+1.8*pulse,gildedActor.position.y);
   gildedCrown.scale.setScalar(3.4+.5*pulse);gildedCrown.rotation.set(0,tick*.1,0);
   gildedRing.position.set(gildedActor.position.x,.38,gildedActor.position.y);
   gildedRing.scale.setScalar((gildedActor.radius??10)+7+2*pulse);
  }
  // G53 3D Golden Coin Shower fountain on Gilded Crawler defeat.
  const gb=effects.gildedBurst;
  coinShowerMat.opacity=gb?Math.max(0,1-(tick-gb.tick)/36):0;
  for(let i=0;i<coinShards.length;i++){
   const shard=coinShards[i];
   shard.visible=!!gb;
   if(!gb)continue;
   const u=Math.max(0,Math.min(1,(tick-gb.tick)/36)),ang=(i*Math.PI*2)/coinShards.length+u*.8,rad=u*(24+(i%3)*7);
   const y=Math.max(1.2,4+36*u*(1-u)*(1+(i%2)*.25));
   shard.position.set(gb.x+Math.cos(ang)*rad,y,gb.z+Math.sin(ang)*rad);
   shard.rotation.set(tick*.2+i,tick*.3+i,0);
   shard.scale.setScalar(1.9*(1-u*.4));
  }
  // G53 3D Boss Break emerald pillar & shock ring.
  const bb=effects.bossBreak;
  breakPillar.visible=breakRing.visible=!!bb;
  if(bb){
   const u=Math.max(0,Math.min(1,(tick-bb.tick)/30));
   breakPillar.position.set(bb.x,24,bb.z);breakPillar.scale.set(2.4+2.2*u,1.2,2.4+2.2*u);
   breakPillarMat.opacity=(1-u)*.62;
   breakRing.position.set(bb.x,.6,bb.z);breakRing.scale.setScalar(16+44*u);
   breakRingMat.opacity=(1-u)*(1-u)*.88;
  }
  // G55 3D Boss Phase Transition shockwave ring.
  const bp=effects.bossPhase;
  bossPhaseRing.visible=!!bp;
  if(bp){
   const u=Math.max(0,Math.min(1,(tick-bp.tick)/28));
   bossPhaseRing.position.set(bp.x,.62,bp.z);bossPhaseRing.scale.setScalar(18+58*u);
   bossPhaseRingMat.color.setHex(bp.phase===3?0xff4238:0xff9c42);
   bossPhaseRingMat.opacity=(1-u)*(1-u)*.9;
  }
  // G54 3D Ultimate Impact Nova golden pillar + expanding double blast ring.
  const un=effects.ultimateNova;
  ultNovaPillar.visible=ultNovaRing.visible=!!un;
  if(un){
   const u=Math.max(0,Math.min(1,(tick-un.tick)/24));
   ultNovaPillar.position.set(un.x,24,un.z);ultNovaPillar.scale.set(3.2*(1-u*.3),1.35,3.2*(1-u*.3));
   ultNovaPillarMat.opacity=(1-u)*.72;
   ultNovaRing.position.set(un.x,.65,un.z);ultNovaRing.scale.setScalar(14+52*u);
   ultNovaRingMat.opacity=(1-u)*(1-u)*.92;
  }
  // Spirit Relics: Ember Wisp + firing bolt + Orbital Blades + Track Ring + Timed Counter Crest + Spirit Wings.
  const px=s.player?.position?.x,pz=s.player?.position?.y;
  const hasHeroPos=Number.isFinite(px)&&Number.isFinite(pz);
  const stage=s.idle?.stage??1,lvl=s.idle?.level??1;
  const hasSet=!!s.idle?.loot?.sets?.some(q=>q.active);
  const hasOverdriveSet=!!s.idle?.loot?.sets?.some(q=>q.overdrive);
  const hasEvo=!!s.contentProgression?.evolution;
  feverBeacon.visible=hasHeroPos&&inFever;
  if(feverBeacon.visible){
   const pulse=.5+.5*Math.sin(tick*.2);
   feverBeacon.position.set(px,24,pz);
   feverBeacon.scale.set(2.2+.6*pulse,1.4,2.2+.6*pulse);
   feverBeaconMat.opacity=.22+.12*pulse;
  }
  heroResonance.visible=hasHeroPos&&(hasOverdriveSet||inFever);
  if(heroResonance.visible){
   const pulse=.5+.5*Math.sin(tick*.14);
   heroResonance.position.set(px,.28,pz);
   heroResonance.scale.setScalar(26+4*pulse);
   heroResonanceMat.color.setHex(inFever?0xff7b3d:0x8effd4);
   heroResonanceMat.opacity=.22+.12*pulse;
  }
  echoRing.visible=hasHeroPos&&(!!s.legend||hasOverdriveSet||inFever);
  if(echoRing.visible){
   const pulse=.5+.5*Math.sin(tick*.12);
   echoRing.position.set(px,3.2+.8*pulse,pz);
   echoRing.scale.setScalar(10.5+1.2*pulse);
   echoRing.rotation.z=tick*.04;
   echoRingMat.color.setHex(inFever?0xff8c42:hasOverdriveSet?0xf26bff:0xffd470);
   echoRingMat.opacity=inFever?.44:.26;
  }
  sanctumRing.visible=hasHeroPos&&(s.expedition?.region?.id==='sanctum'||s.expedition?.region?.id==='breach'||inFever);
  if(sanctumRing.visible){
   const pulse=.5+.5*Math.sin(tick*.11);
   sanctumRing.position.set(px,.26,pz);
   sanctumRing.scale.setScalar(42+3*pulse);
   sanctumRingMat.color.setHex(inFever?0xff7b3d:s.expedition?.region?.id==='breach'?0xff5e5e:0xb095ff);
   sanctumRingMat.opacity=inFever?.3:.18;
  }
  citadelRing.visible=hasHeroPos&&(s.expedition?.region?.id==='gate'||s.expedition?.region?.id==='forge'||inFever);
  if(citadelRing.visible){
   const pulse=.5+.5*Math.sin(tick*.09);
   citadelRing.position.set(px,.24,pz);
   citadelRing.scale.setScalar(48+3*pulse);
   citadelRingMat.color.setHex(inFever?0xff8c42:s.expedition?.region?.id==='forge'?0xe78b42:0xb0aa94);
   citadelRingMat.opacity=inFever?.28:.16;
  }
  forgeRing.visible=hasHeroPos&&(!!s.idle?.loot?.items?.some(i=>i.canAwaken)||inFever);
  if(forgeRing.visible){
   const pulse=.5+.5*Math.sin(tick*.13);
   forgeRing.position.set(px,5.6+1.1*pulse,pz);
   forgeRing.scale.setScalar(13.5+1.4*pulse);
   forgeRing.rotation.z=-tick*.05;
   forgeRingMat.color.setHex(inFever?0xff7b3d:0xffcf6b);
   forgeRingMat.opacity=inFever?.38:.24;
  }
  relicHalo.visible=hasHeroPos&&(stage>=2||hasSet||inFever);
  if(relicHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.15);
   relicHalo.position.set(px,8.2+1.2*pulse,pz);
   relicHalo.scale.setScalar(16+1.5*pulse);
   relicHalo.rotation.z=tick*.06;
   relicHaloMat.color.setHex(inFever?0xff8c42:hasOverdriveSet?0xf26bff:0xffd875);
   relicHaloMat.opacity=inFever?.38:.22;
  }
  overdriveCrown.visible=hasHeroPos&&(inFever||hasOverdriveSet);
  if(overdriveCrown.visible){
   const bob=.5+.5*Math.sin(tick*.16);
   overdriveCrown.position.set(px,24.5+1.4*bob,pz);
   overdriveCrown.scale.setScalar(2.8+.35*bob);
   overdriveCrown.rotation.y=tick*.08;
   overdriveCrownMat.color.setHex(inFever?0xff7b3d:0xf26bff);
  }
  crownHalo.visible=hasHeroPos&&(inFever||hasOverdriveSet);
  if(crownHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.18);
   crownHalo.position.set(px,21.5+1.1*pulse,pz);
   crownHalo.scale.setScalar(9.5+1.2*pulse);
   crownHaloMat.color.setHex(inFever?0xff7b3d:0xf26bff);
   crownHaloMat.opacity=inFever?.42:.26;
  }
  legendHalo.visible=hasHeroPos&&(!!s.legend||inFever);
  if(legendHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.16);
   legendHalo.position.set(px,18.5+1.2*pulse,pz);
   legendHalo.scale.setScalar(12.5+1.4*pulse);
   legendHaloMat.color.setHex(inFever?0xff8c42:0xffc857);
   legendHaloMat.opacity=inFever?.4:.26;
  }
  epicAura.visible=hasHeroPos&&(hasSet||inFever);
  if(epicAura.visible){
   const pulse=.5+.5*Math.sin(tick*.14);
   epicAura.position.set(px,15.5+1.1*pulse,pz);
   epicAura.scale.setScalar(14.5+1.3*pulse);
   epicAura.rotation.z=-tick*.05;
   epicAuraMat.color.setHex(inFever?0xff7b3d:hasOverdriveSet?0xf26bff:0x9e82ff);
   epicAuraMat.opacity=inFever?.36:.22;
  }
  mythicHalo.visible=hasHeroPos&&(hasOverdriveSet||inFever);
  if(mythicHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.17);
   mythicHalo.position.set(px,19.8+1.2*pulse,pz);
   mythicHalo.scale.setScalar(11.2+1.3*pulse);
   mythicHalo.rotation.z=tick*.07;
   mythicHaloMat.color.setHex(inFever?0xff7b3d:0xf26bff);
   mythicHaloMat.opacity=inFever?.44:.3;
  }
  surgeHalo.visible=hasHeroPos&&(overdriveLevel>=2||inFever);
  if(surgeHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.19);
   surgeHalo.position.set(px,.32,pz);
   surgeHalo.scale.setScalar(22+3*pulse);
   surgeHaloMat.color.setHex(inFever?0xff7b3d:overdriveLevel>=3?0xf06bff:0x79e2ff);
   surgeHaloMat.opacity=inFever?.38:.24;
  }
  frontierHalo.visible=hasHeroPos&&(stage>=(s.idle?.maxStage??50)||inFever);
  if(frontierHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.15);
   frontierHalo.position.set(px,12.2+1.1*pulse,pz);
   frontierHalo.scale.setScalar(15.2+1.3*pulse);
   frontierHalo.rotation.z=-tick*.05;
   frontierHaloMat.color.setHex(inFever?0xff8c42:0x81d1ad);
   frontierHaloMat.opacity=inFever?.38:.24;
  }
  affixHalo.visible=hasHeroPos&&(hasSet||hasOverdriveSet||inFever);
  if(affixHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.14);
   affixHalo.position.set(px,.29,pz);
   affixHalo.scale.setScalar(30+3*pulse);
   affixHaloMat.color.setHex(inFever?0xff7b3d:hasOverdriveSet?0xf26bff:0xffb85c);
   affixHaloMat.opacity=inFever?.34:.2;
  }
  overdriveHalo.visible=hasHeroPos&&(hasOverdriveSet||inFever);
  if(overdriveHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.16);
   overdriveHalo.position.set(px,16.8+1.1*pulse,pz);
   overdriveHalo.scale.setScalar(13.2+1.3*pulse);
   overdriveHalo.rotation.z=-tick*.06;
   overdriveHaloMat.color.setHex(inFever?0xff7b3d:0xf06bff);
   overdriveHaloMat.opacity=inFever?.4:.26;
  }
  paragonHalo.visible=hasHeroPos&&(overdriveLevel>=3||inFever);
  if(paragonHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.2);
   paragonHalo.position.set(px,27.2+1.2*pulse,pz);
   paragonHalo.scale.setScalar(8.4+1.1*pulse);
   paragonHalo.rotation.z=tick*.08;
   paragonHaloMat.color.setHex(inFever?0xff7b3d:0xffe484);
   paragonHaloMat.opacity=inFever?.45:.3;
  }
  zenithHalo.visible=hasHeroPos&&(inFever||hasOverdriveSet||!!s.legend);
  if(zenithHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.18);
   zenithHalo.position.set(px,29.5+1.3*pulse,pz);
   zenithHalo.scale.setScalar(6.8+1.0*pulse);
   zenithHalo.rotation.z=-tick*.09;
   zenithHaloMat.color.setHex(inFever?0xff7b3d:0xff9c42);
   zenithHaloMat.opacity=inFever?.46:.32;
  }
  aegisHalo.visible=hasHeroPos&&(!!s.timedCounter?.ready||!!s.timedCounter?.guarding||inFever);
  if(aegisHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.19);
   aegisHalo.position.set(px,.35,pz);
   aegisHalo.scale.setScalar(20+2.5*pulse);
   aegisHaloMat.color.setHex(inFever?0xff7b3d:s.timedCounter?.ready?0xffe484:0x8ce8ff);
   aegisHaloMat.opacity=inFever?.38:.24;
  }
  sovereignHalo.visible=hasHeroPos&&(stage>=40||hasOverdriveSet||inFever);
  if(sovereignHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.15);
   sovereignHalo.position.set(px,31.8+1.2*pulse,pz);
   sovereignHalo.scale.setScalar(5.8+.9*pulse);
   sovereignHalo.rotation.z=tick*.1;
   sovereignHaloMat.color.setHex(inFever?0xff7b3d:0x5ee8ff);
   sovereignHaloMat.opacity=inFever?.44:.28;
  }
  chronoHalo.visible=hasHeroPos&&(overdriveLevel>=2||!!s.legend||inFever);
  if(chronoHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.14);
   chronoHalo.position.set(px,.38,pz);
   chronoHalo.scale.setScalar(28+2.8*pulse);
   chronoHaloMat.color.setHex(inFever?0xff8c42:hasOverdriveSet?0xf26bff:0x7ee6c4);
   chronoHaloMat.opacity=inFever?.38:.24;
  }
  astralHalo.visible=hasHeroPos&&(stage>=60||hasEvo||inFever);
  if(astralHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.16);
   astralHalo.position.set(px,34.2+1.2*pulse,pz);
   astralHalo.scale.setScalar(5.2+.8*pulse);
   astralHalo.rotation.z=-tick*.11;
   astralHaloMat.color.setHex(inFever?0xff7b3d:0xc59aff);
   astralHaloMat.opacity=inFever?.44:.28;
  }
  apexHalo.visible=hasHeroPos&&(stage>=80||hasOverdriveSet||inFever);
  if(apexHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.17);
   apexHalo.position.set(px,36.4+1.3*pulse,pz);
   apexHalo.scale.setScalar(4.8+.8*pulse);
   apexHalo.rotation.z=tick*.12;
   apexHaloMat.color.setHex(inFever?0xff7b3d:0xffd875);
   apexHaloMat.opacity=inFever?.46:.3;
  }
  celestialHalo.visible=hasHeroPos&&(stage>=100||!!s.legend||inFever);
  if(celestialHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.18);
   celestialHalo.position.set(px,38.6+1.3*pulse,pz);
   celestialHalo.scale.setScalar(4.4+.7*pulse);
   celestialHalo.rotation.z=-tick*.13;
   celestialHaloMat.color.setHex(inFever?0xff7b3d:0x7ef5c9);
   celestialHaloMat.opacity=inFever?.48:.32;
  }
  empyreanHalo.visible=hasHeroPos&&(stage>=120||hasOverdriveSet||inFever);
  if(empyreanHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.19);
   empyreanHalo.position.set(px,40.8+1.3*pulse,pz);
   empyreanHalo.scale.setScalar(4.0+.7*pulse);
   empyreanHalo.rotation.z=tick*.14;
   empyreanHaloMat.color.setHex(inFever?0xff7b3d:0xff9c42);
   empyreanHaloMat.opacity=inFever?.5:.34;
  }
  novaHalo.visible=hasHeroPos&&(stage>=140||!!s.legend||inFever);
  if(novaHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.2);
   novaHalo.position.set(px,43.0+1.4*pulse,pz);
   novaHalo.scale.setScalar(3.6+.7*pulse);
   novaHalo.rotation.z=-tick*.15;
   novaHaloMat.color.setHex(inFever?0xff7b3d:0xffe484);
   novaHaloMat.opacity=inFever?.52:.36;
  }
  solsticeHalo.visible=hasHeroPos&&(stage>=160||hasOverdriveSet||inFever);
  if(solsticeHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.21);
   solsticeHalo.position.set(px,45.2+1.4*pulse,pz);
   solsticeHalo.scale.setScalar(3.4+.7*pulse);
   solsticeHalo.rotation.z=tick*.16;
   solsticeHaloMat.color.setHex(inFever?0xff7b3d:0xf26bff);
   solsticeHaloMat.opacity=inFever?.54:.38;
  }
  eternityHalo.visible=hasHeroPos&&(stage>=180||!!s.legend||inFever);
  if(eternityHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.22);
   eternityHalo.position.set(px,47.4+1.4*pulse,pz);
   eternityHalo.scale.setScalar(3.2+.7*pulse);
   eternityHalo.rotation.z=-tick*.17;
   eternityHaloMat.color.setHex(inFever?0xff7b3d:0x79e2ff);
   eternityHaloMat.opacity=inFever?.56:.4;
  }
  infinityHalo.visible=hasHeroPos&&(stage>=195||hasOverdriveSet||inFever);
  if(infinityHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.23);
   infinityHalo.position.set(px,49.6+1.4*pulse,pz);
   infinityHalo.scale.setScalar(3.0+.7*pulse);
   infinityHalo.rotation.z=tick*.18;
   infinityHaloMat.color.setHex(inFever?0xff7b3d:0xffd875);
   infinityHaloMat.opacity=inFever?.58:.42;
  }
  radiantHalo.visible=hasHeroPos&&(stage>=200||hasOverdriveSet||inFever);
  if(radiantHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.24);
   radiantHalo.position.set(px,51.8+1.5*pulse,pz);
   radiantHalo.scale.setScalar(2.8+.7*pulse);
   radiantHalo.rotation.z=-tick*.19;
   radiantHaloMat.color.setHex(inFever?0xff7b3d:0xfff0a8);
   radiantHaloMat.opacity=inFever?.6:.44;
  }
  primordialHalo.visible=hasHeroPos&&(stage>=210||hasOverdriveSet||inFever);
  if(primordialHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.25);
   primordialHalo.position.set(px,54.0+1.5*pulse,pz);
   primordialHalo.scale.setScalar(2.6+.7*pulse);
   primordialHalo.rotation.z=tick*.2;
   primordialHaloMat.color.setHex(inFever?0xff7b3d:0x9e82ff);
   primordialHaloMat.opacity=inFever?.62:.46;
  }
  transcendentHalo.visible=hasHeroPos&&(stage>=220||!!s.legend||inFever);
  if(transcendentHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.26);
   transcendentHalo.position.set(px,56.2+1.6*pulse,pz);
   transcendentHalo.scale.setScalar(2.4+.7*pulse);
   transcendentHalo.rotation.z=-tick*.21;
   transcendentHaloMat.color.setHex(inFever?0xff7b3d:0x5ee8ff);
   transcendentHaloMat.opacity=inFever?.64:.48;
  }
  genesisHalo.visible=hasHeroPos&&(stage>=230||hasOverdriveSet||inFever);
  if(genesisHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.27);
   genesisHalo.position.set(px,58.4+1.6*pulse,pz);
   genesisHalo.scale.setScalar(2.2+.7*pulse);
   genesisHalo.rotation.z=tick*.22;
   genesisHaloMat.color.setHex(inFever?0xff7b3d:0x7ef5c9);
   genesisHaloMat.opacity=inFever?.66:.5;
  }
  eclipseHalo.visible=hasHeroPos&&(stage>=240||hasOverdriveSet||inFever);
  if(eclipseHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.28);
   eclipseHalo.position.set(px,60.6+1.7*pulse,pz);
   eclipseHalo.scale.setScalar(2.0+.7*pulse);
   eclipseHalo.rotation.z=-tick*.23;
   eclipseHaloMat.color.setHex(inFever?0xff7b3d:0xe65c7a);
   eclipseHaloMat.opacity=inFever?.68:.52;
  }
  horizonHalo.visible=hasHeroPos&&(stage>=250||!!s.legend||inFever);
  if(horizonHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.29);
   horizonHalo.position.set(px,62.8+1.7*pulse,pz);
   horizonHalo.scale.setScalar(1.8+.7*pulse);
   horizonHalo.rotation.z=tick*.24;
   horizonHaloMat.color.setHex(inFever?0xff7b3d:0xffb85c);
   horizonHaloMat.opacity=inFever?.7:.54;
  }
  vortexHalo.visible=hasHeroPos&&(stage>=260||hasOverdriveSet||inFever);
  if(vortexHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.3);
   vortexHalo.position.set(px,65.0+1.8*pulse,pz);
   vortexHalo.scale.setScalar(1.6+.7*pulse);
   vortexHalo.rotation.z=-tick*.25;
   vortexHaloMat.color.setHex(inFever?0xff7b3d:0xc59aff);
   vortexHaloMat.opacity=inFever?.72:.56;
  }
  singularityHalo.visible=hasHeroPos&&(stage>=270||!!s.legend||inFever);
  if(singularityHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.31);
   singularityHalo.position.set(px,67.2+1.8*pulse,pz);
   singularityHalo.scale.setScalar(1.4+.7*pulse);
   singularityHalo.rotation.z=tick*.26;
   singularityHaloMat.color.setHex(inFever?0xff7b3d:0xff7b3d);
   singularityHaloMat.opacity=inFever?.74:.58;
  }
  abyssHalo.visible=hasHeroPos&&(stage>=280||hasOverdriveSet||inFever);
  if(abyssHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.32);
   abyssHalo.position.set(px,69.4+1.9*pulse,pz);
   abyssHalo.scale.setScalar(1.2+.7*pulse);
   abyssHalo.rotation.z=-tick*.27;
   abyssHaloMat.color.setHex(inFever?0xff7b3d:0x79e2ff);
   abyssHaloMat.opacity=inFever?.76:.6;
  }
  astralFlareHalo.visible=hasHeroPos&&(stage>=290||!!s.legend||inFever);
  if(astralFlareHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.33);
   astralFlareHalo.position.set(px,71.6+1.9*pulse,pz);
   astralFlareHalo.scale.setScalar(1.0+.7*pulse);
   astralFlareHalo.rotation.z=tick*.28;
   astralFlareHaloMat.color.setHex(inFever?0xff7b3d:0xf26bff);
   astralFlareHaloMat.opacity=inFever?.78:.62;
  }
  astralPulseHalo.visible=hasHeroPos&&(stage>=300||hasOverdriveSet||inFever);
  if(astralPulseHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.34);
   astralPulseHalo.position.set(px,73.8+2.0*pulse,pz);
   astralPulseHalo.scale.setScalar(0.9+.7*pulse);
   astralPulseHalo.rotation.z=-tick*.29;
   astralPulseHaloMat.color.setHex(inFever?0xff7b3d:0x7ef5c9);
   astralPulseHaloMat.opacity=inFever?.8:.64;
  }
  astralNovaHalo.visible=hasHeroPos&&(stage>=310||!!s.legend||inFever);
  if(astralNovaHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.35);
   astralNovaHalo.position.set(px,76.0+2.0*pulse,pz);
   astralNovaHalo.scale.setScalar(0.8+.7*pulse);
   astralNovaHalo.rotation.z=tick*.3;
   astralNovaHaloMat.color.setHex(inFever?0xff7b3d:0xffe484);
   astralNovaHaloMat.opacity=inFever?.82:.66;
  }
  astralVortexHalo.visible=hasHeroPos&&(stage>=320||hasOverdriveSet||inFever);
  if(astralVortexHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.36);
   astralVortexHalo.position.set(px,78.2+2.1*pulse,pz);
   astralVortexHalo.scale.setScalar(0.7+.7*pulse);
   astralVortexHalo.rotation.z=-tick*.31;
   astralVortexHaloMat.color.setHex(inFever?0xff7b3d:0x5ee8ff);
   astralVortexHaloMat.opacity=inFever?.84:.68;
  }
  astralCrownHalo.visible=hasHeroPos&&(stage>=330||!!s.legend||inFever);
  if(astralCrownHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.37);
   astralCrownHalo.position.set(px,80.4+2.1*pulse,pz);
   astralCrownHalo.scale.setScalar(0.6+.7*pulse);
   astralCrownHalo.rotation.z=tick*.32;
   astralCrownHaloMat.color.setHex(inFever?0xff7b3d:0xffd875);
   astralCrownHaloMat.opacity=inFever?.86:.7;
  }
  astralSpireHalo.visible=hasHeroPos&&(stage>=340||hasOverdriveSet||inFever);
  if(astralSpireHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.38);
   astralSpireHalo.position.set(px,82.6+2.2*pulse,pz);
   astralSpireHalo.scale.setScalar(0.55+.7*pulse);
   astralSpireHalo.rotation.z=-tick*.33;
   astralSpireHaloMat.color.setHex(inFever?0xff7b3d:0xc59aff);
   astralSpireHaloMat.opacity=inFever?.88:.72;
  }
  astralNexusHalo.visible=hasHeroPos&&(stage>=350||!!s.legend||inFever);
  if(astralNexusHalo.visible){
   const pulse=.5+.5*Math.sin(tick*.39);
   astralNexusHalo.position.set(px,84.8+2.2*pulse,pz);
   astralNexusHalo.scale.setScalar(0.5+.7*pulse);
   astralNexusHalo.rotation.z=tick*.34;
   astralNexusHaloMat.color.setHex(inFever?0xff7b3d:0x7ef5c9);
   astralNexusHaloMat.opacity=inFever?.9:.74;
  }
  vanguardRing.visible=hasHeroPos&&(hasSet||hasEvo||inFever);
  if(vanguardRing.visible){
   const pulse=.5+.5*Math.sin(tick*.1);
   vanguardRing.position.set(px,.30,pz);
   vanguardRing.scale.setScalar(34+3*pulse);
   vanguardRingMat.color.setHex(inFever?0xff9c42:hasOverdriveSet?0xf26bff:0x8ce8ff);
   vanguardRingMat.opacity=inFever?.36:.2;
  }
  const showWings=hasHeroPos&&(inFever||hasOverdriveSet||!!s.legend);
  for(let i=0;i<heroWings.length;i++){
   const w=heroWings[i],side=i===0?-1:1;
   w.visible=showWings;
   if(!showWings)continue;
   const flap=.28*Math.sin(tick*(inFever?.22:.1));
   w.position.set(px+side*7.2,13.5+Math.sin(tick*.12),pz-4.5);
   w.rotation.set(.35,0,side*(.72+flap));
   w.scale.setScalar(inFever?1.18:.92);
  }
  if(showWings){
   wingMat.color.setHex(inFever?0xff843d:hasOverdriveSet?0xf26bff:0xffd875);
   wingMat.opacity=inFever?.82:.58;
  }
  const showWisp=hasHeroPos&&(stage>=2||lvl>=2||inFever);
  wisp.visible=wispHalo.visible=showWisp;
  wispBolt.visible=false;
  if(showWisp){
   const wAngle=tick*(inFever?.11:.055),wRad=14.5,wx=px+Math.cos(wAngle)*wRad,wz=pz+Math.sin(wAngle)*wRad,wy=16+2.2*Math.sin(tick*.12);
   wisp.position.set(wx,wy,wz);wisp.rotation.set(tick*.05,tick*.09,0);
   wisp.scale.setScalar(inFever?1.35:1);
   const wColor=inFever?0xff5533:s.weaponId==='dualBlades'?0x58d4ff:s.weaponId==='claws'?0xd85cff:0xff9438;
   wispMat.emissive.setHex(wColor);
   wispMat.emissiveIntensity=inFever?1.8:1.1+.35*Math.sin(tick*.14);
   wispHalo.position.set(wx,.38,wz);wispHalo.scale.setScalar(inFever?4.6:3.2);
   wispHaloMat.color.setHex(wColor);
   const boltPeriod=inFever?36:72,boltPhase=tick%boltPeriod;
   if(boltPhase<9&&activeEnemies.length){
    let nearest=null,bestD=140;
    for(const a of activeEnemies){const d=Math.hypot(a.position.x-wx,a.position.y-wz);if(d<bestD){bestD=d;nearest=a;}}
    if(nearest){
     const fade=1-boltPhase/9;
     wispBoltMat.color.setHex(wColor);wispBoltMat.opacity=.85*fade;
     placeBeam(wispBolt,wx,wy,wz,nearest.position.x,10,nearest.position.y,inFever?1.35:.9);
    }
   }
  }
  const bladeCount=hasHeroPos?(inFever||stage>=15||hasOverdriveSet||overdriveLevel>=3?3:stage>=5||hasEvo||hasSet?2:0):0;
  const bladeColor=inFever?0xff8c42:s.weaponId==='dualBlades'?0x73e4ff:s.weaponId==='claws'?0xe66bff:0xffcf6b;
  bladeMat.color.setHex(bladeColor);bladeMat.emissive.setHex(bladeColor);
  bladeMat.emissiveIntensity=inFever?1.65:.95;
  const spinSpeed=inFever?.16:overdriveLevel>=2?.11:.07,rad=inFever?21:18;
  bladeOrbit.visible=bladeCount>=2;
  if(bladeOrbit.visible){
   bladeOrbit.position.set(px,9.5,pz);bladeOrbit.scale.setScalar(rad);
   bladeOrbitMat.color.setHex(bladeColor);bladeOrbitMat.opacity=inFever?.42:.22;
  }
  const tc=s.timedCounter;
  counterCrest.visible=hasHeroPos&&(!!tc?.ready||!!tc?.guarding);
  if(counterCrest.visible){
   const pulse=.5+.5*Math.sin(tick*.28);
   counterCrest.position.set(px,12.5,pz);counterCrest.scale.setScalar(tc.ready?13+1.5*pulse:11);
   counterCrest.rotation.z=tick*.09;
   counterCrestMat.color.setHex(tc.ready?0xffe484:0x8ce8ff);
   counterCrestMat.opacity=tc.ready?.85:.58;
  }
  for(let i=0;i<orbitalBlades.length;i++){
   const blade=orbitalBlades[i];
   blade.visible=i<bladeCount;
   if(!blade.visible)continue;
   const a=tick*spinSpeed+(i*Math.PI*2)/Math.max(1,bladeCount);
   blade.position.set(px+Math.cos(a)*rad,9.5+1.4*Math.sin(tick*.15+i),pz+Math.sin(a)*rad);
   blade.rotation.set(Math.PI/2,0,-a);
  }
  // G51 3D Corpse Bursts at recent fatal kill coordinates.
  for(let i=0;i<corpseBursts.length;i++){
   const slot=corpseBursts[i],k=effects.kills[i];
   slot.core.visible=slot.blast.visible=!!k;
   if(!k)continue;
   const u=Math.max(0,Math.min(1,(tick-k.tick)/18)),cHex=burstColors[k.style]??burstColors.normal;
   const big=k.style==='gilded'||k.style==='ultimate'||k.style==='fever';
   slot.core.position.set(k.x,6+u*(big?14:9),k.z);
   slot.core.scale.setScalar((big?5.5:3.4)*(1-u*.7));slot.core.rotation.set(u*4,u*5,0);
   slot.coreMat.color.setHex(cHex);slot.coreMat.opacity=(1-u)*.9;
   slot.blast.position.set(k.x,.55,k.z);slot.blast.scale.setScalar((big?10:6)+u*(big?34:20));
   slot.ringMat.color.setHex(cHex);slot.ringMat.opacity=(1-u)*(1-u)*.78;
  }
  // G51 3D Chain Energy Arcs between burst target and nearby active enemies.
  const arc=effects.arc;
  const arcTargets=arc?activeEnemies.filter(a=>a.id!==arc.targetId&&Math.hypot(a.position.x-arc.x,a.position.y-arc.z)<=115).slice(0,chainArcs.length):[];
  for(let i=0;i<chainArcs.length;i++){
   const slot=chainArcs[i],target=arcTargets[i];
   if(!arc||!target){slot.mesh.visible=false;continue;}
   const fade=Math.max(0,1-(tick-arc.tick)/12),cHex=burstColors[arc.style]??burstColors.chain;
   slot.mat.color.setHex(cHex);slot.mat.opacity=.88*fade;
   placeBeam(slot.mesh,arc.x,10,arc.z,target.position.x,10,target.position.y,arc.style==='ultimate'?1.9:1.25);
  }
  const actors=activeEnemies.filter(a=>a.g21Variant||s.bossMechanics?.some(b=>b.actorId===a.id));
  let activeBoss=null,bossActor=null;
  slots.forEach(({node,mat,shapes},i)=>{
   const a=actors[i];node.visible=!!a;if(!a)return;
   const b=s.bossMechanics?.find(b=>b.actorId===a.id),kind=b?.style??a.g21Variant;
   if(b&&!activeBoss){activeBoss=b;bossActor=a;}
   const index=b?({bulwark:1,ravager:0,hexlord:2,dreadknight:3,sovereign:2,leviathan:4,guardian:4}[b.style]??3):kind==='stalker'?0:kind==='ironbound'?1:2;
   shapes.forEach((m,j)=>m.visible=j===index);const m=shapes[index],size=b?5:2.8;
   node.position.set(a.position.x,b?32:18,a.position.y);m.scale.setScalar(size);m.rotation.set(index===3?Math.PI/2:0,index===1?Math.PI/4:0,0);if(b?.enraged)m.scale.multiplyScalar(1.18);
   mat.color.setHex(b?.exposed?0x9af1cc:palette[kind]??0xffffff);
  });
  bossAura.visible=bossHalo.visible=!!activeBoss&&!!bossActor;
  if(bossAura.visible){
   const pulse=.5+.5*Math.sin(tick*.12);
   const radius=(bossActor.radius??14)+9+(activeBoss.enraged?3.5*pulse:1.5*pulse);
   bossAura.position.set(bossActor.position.x,.36,bossActor.position.y);
   bossAura.scale.setScalar(radius);
   const bColor=activeBoss.exposed?0x8effd4:activeBoss.enraged?0xff5a3d:palette[activeBoss.style]??0xf2db91;
   auraMat.color.setHex(bColor);
   auraMat.opacity=activeBoss.exposed?.82:activeBoss.enraged?.58+.25*pulse:.48+.15*pulse;
   bossHalo.position.set(bossActor.position.x,.32,bossActor.position.y);
   bossHalo.scale.setScalar(radius*(activeBoss.exposed?1.18:1.34+.14*Math.sin(tick*.18)));
   bossHaloMat.color.setHex(bColor);
   bossHaloMat.opacity=activeBoss.exposed?.42:activeBoss.enraged?.36+.16*pulse:.18+.08*pulse;
  }
 }
 return {update,dispose(){scene.remove(group);auraMat.dispose();bossHaloMat.dispose();heroResonanceMat.dispose();echoRingMat.dispose();sanctumRingMat.dispose();citadelRingMat.dispose();forgeRingMat.dispose();relicHaloMat.dispose();crownHaloMat.dispose();legendHaloMat.dispose();epicAuraMat.dispose();mythicHaloMat.dispose();surgeHaloMat.dispose();frontierHaloMat.dispose();affixHaloMat.dispose();overdriveHaloMat.dispose();paragonHaloMat.dispose();zenithHaloMat.dispose();aegisHaloMat.dispose();sovereignHaloMat.dispose();chronoHaloMat.dispose();astralHaloMat.dispose();apexHaloMat.dispose();celestialHaloMat.dispose();empyreanHaloMat.dispose();novaHaloMat.dispose();solsticeHaloMat.dispose();eternityHaloMat.dispose();infinityHaloMat.dispose();radiantHaloMat.dispose();primordialHaloMat.dispose();transcendentHaloMat.dispose();genesisHaloMat.dispose();eclipseHaloMat.dispose();horizonHaloMat.dispose();vortexHaloMat.dispose();singularityHaloMat.dispose();abyssHaloMat.dispose();astralFlareHaloMat.dispose();astralPulseHaloMat.dispose();astralNovaHaloMat.dispose();astralVortexHaloMat.dispose();astralCrownHaloMat.dispose();astralSpireHaloMat.dispose();astralNexusHaloMat.dispose();feverBeaconMat.dispose();overdriveCrownMat.dispose();vanguardRingMat.dispose();heroAuraMat.dispose();wingMat.dispose();bossPhaseRingMat.dispose();bladeOrbitMat.dispose();counterCrestMat.dispose();ultNovaPillarMat.dispose();ultNovaRingMat.dispose();gildedMat.dispose();gildedRingMat.dispose();coinShowerMat.dispose();breakPillarMat.dispose();breakRingMat.dispose();wispMat.dispose();wispHaloMat.dispose();wispBoltMat.dispose();bladeMat.dispose();for(const b of corpseBursts){b.coreMat.dispose();b.ringMat.dispose();}for(const a of chainArcs)a.mat.dispose();auraGeo.dispose();beamGeo.dispose();wispGeo.dispose();bladeGeo.dispose();arcGeo.dispose();wingGeo.dispose();for(const slot of beams){slot.beamMat.dispose();slot.haloMat.dispose();}for(const {mat} of slots)mat.dispose();for(const g of [cone,box,orb,ring,crest])g.dispose();}};
}
