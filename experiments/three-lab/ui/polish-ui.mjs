import {createCombatFeedback,edgeThreat,milestoneKey,fusionGuide} from './game-polish.mjs';
import {FUSION_CATALOG,resolveFusion} from '../../../src/core/fusion.ts';
const names={spit:'Spit Gland',slappy:'Slappy Arm',bubble:'Bubble Gut',wiring:'Bad Wiring',shock:'Shock Bubbles',slobber:'Slobber Slapper',speed:'Spring Legs',health:'Thick Skin',kinetic:'Kinetic Slam',fortress:'Living Fortress'};
const messages={machine:'Unstable Mutation Machine available','boss-emerging':'Professor Blunder is emerging','boss:1':'Professor Blunder has arrived','boss:2':'Boss phase II','boss:3':'Boss phase III',aftermath:'Boss cleared · finish remaining threats',settlement:'Secure your remaining Gold','result:victory':'Victory','result:defeat':'Experiment terminated','result:abandoned':'Run abandoned'};
export function createPolishUI({document,stage,project,getSim,getJournal,experimental=false,neural=false,passive=false,getCategory=()=>undefined,resetClock,releaseInput}){
 const $=id=>document.getElementById(id),feedback=createCombatFeedback(24),layer=$('combat-overlay'),threat=$('edge-threat'),banner=$('milestone'),laboratory=$('laboratory'),history=$('history');
 const labels=Array.from({length:24},()=>{const node=document.createElement('span');node.className='damage-label';node.hidden=true;layer.append(node);return node;});
 let lastMilestone=null,bannerLife=0,lastGuide='',lastHistory='';
 function togglePanel(){
  const s=getSim();if(s&&!s.runResult){s.setPause('reference-panel',laboratory.open||history.open);releaseInput();resetClock();}
 }
 laboratory.addEventListener('toggle',togglePanel);history.addEventListener('toggle',togglePanel);
 $('plan-shock').onclick=()=>{$('strategy').value='fusion-prep';$('plan-status').textContent='Shock Bubbles target selected. Auto XP and Gold settings unchanged.';};
 $('plan-slobber').hidden=!experimental;$('plan-slobber').onclick=()=>{if(!experimental)return;$('strategy').value='slobber-prep';$('plan-status').textContent='Slobber Slapper target selected. Auto XP and Gold settings unchanged.';};
 $('plan-neural').hidden=!neural;$('plan-neural').onclick=()=>{if(!neural)return;$('strategy').value='neural-prep';$('plan-status').textContent='Neural Venom target selected. Auto XP and Gold settings unchanged.';};
 const preference=$('fusion-preference');
 for(const recipe of FUSION_CATALOG){
  const enabled=recipe.gate==='standard'||recipe.gate==='slobber'&&experimental||recipe.gate==='neural'&&neural||recipe.gate==='passive'&&passive;
  if(enabled){const option=document.createElement('option');option.value=recipe.recipe;option.textContent=recipe.name;preference.append(option);}
 }
 preference.onchange=()=>{const s=getSim();if(!s||s.shopOpen||s.runResult){preference.value=s?.progression?.preferredFusion??'';return;}s.progression.setFusionPreference(preference.value||null);};
 const put=(n,k,v)=>{if(n[k]!==v)n[k]=v;};
 function reset(){
  feedback.clear();for(const node of labels)node.hidden=true;threat.hidden=true;banner.hidden=true;lastMilestone=null;bannerLife=0;
  laboratory.open=history.open=false;preference.value='';lastGuide='';lastHistory='';
 }
 return {
  push:events=>feedback.push(events),
  reset,
  refresh(sim,dt,reduced){
   const active=feedback.sample(dt,reduced),show=$('damage-feedback').checked;
   let used=0;
   if(show)for(const item of active){
    const p=project(item.x,item.height,item.y);if(!p||p.z< -1||p.z>1||Math.abs(p.x)>1||Math.abs(p.y)>1)continue;
    const n=labels[used++];put(n,'hidden',false);put(n,'textContent',item.text);put(n,'className','damage-label'+(item.target===-1?' hurt':item.dead?' fatal':''));
    n.style.transform='translate(-50%,-50%)';n.style.left=(50+p.x*50)+'%';n.style.top=(50-p.y*50)+'%';n.style.opacity=String(item.opacity);
   }
   for(let i=used;i<labels.length;i++)put(labels[i],'hidden',true);
   const e=!sim.runResult&&$('threat-feedback').checked?edgeThreat(sim.enemies,sim.position,sim.elapsed,project):null;
   put(threat,'hidden',!e);
   if(e){threat.style.left=(50+e.x*50)+'%';threat.style.top=(50-e.y*50)+'%';put($('threat-label'),'textContent',e.kind+' threat');$('threat-arrow').style.transform='rotate('+e.angle+'deg)';}
   const hp=sim.hp/Math.max(1,sim.progression.maxHp);
   stage.classList.toggle('low-health',hp>0&&hp<=.25&&!sim.runResult);
   const key=milestoneKey(sim);
   if(key!==lastMilestone){lastMilestone=key;bannerLife=messages[key]?2.5:0;if(bannerLife)put(banner,'textContent',messages[key]);}
   bannerLife=Math.max(0,bannerLife-Math.max(0,Math.min(.1,dt||0)));put(banner,'hidden',bannerLife===0);
   if(laboratory.open){
    preference.disabled=sim.shopOpen||!!sim.runResult;
    const guide=fusionGuide(sim.progression,FUSION_CATALOG,resolveFusion,experimental,neural,passive);
    const discoveries=getJournal()?.discoveries()??[],organs=getJournal()?.bossOrgans()??[];
    const text=guide.map(r=>r.name+' · '+r.status+(discoveries.includes(r.recipe)?' · Discovered':'')+'\n'+r.ranks.map(x=>names[x.id]+' '+x.rank+'/3').join(' + ')+(r.preview?' → Rank '+r.preview.result.rank+' · slots '+r.preview.slotsBefore+' → '+r.preview.slotsAfter:r.resultRank?' · Equipped rank '+r.resultRank:'')).join('\n\n')+'\n\nBoss organ collection: '+(organs.includes('professor-core')?'Professor Core discovered · cosmetic unlocked':'Professor Core undiscovered');
    if(text!==lastGuide){put($('fusion-guide'),'textContent',text);lastGuide=text;}
   }
   const journal=getJournal();if(history.open&&journal){
    const category=getCategory(),best=journal.best(category),text='History: '+journal.status+(category?' · '+category:'')+' · last 30 runs\nLifetime runs '+best.totalRuns+' · Best kills '+best.bestKills+' · Longest survival '+best.bestTime+'s · Victories '+best.victories+'\n\n'+journal.entries(category).map(r=>r.outcome+' · '+r.elapsed+'s · '+r.kills+' kills · Lv '+r.level+' · Gold +'+r.goldCollected+' / -'+r.goldSpent).join('\n');
    if(text!==lastHistory){put($('run-history'),'textContent',text);lastHistory=text;}
   }
  }
 };
}
