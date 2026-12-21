import {createCampProfile} from './g26-camp-profile.mjs';
import {CAMP_PERKS,CAMP_RANK_CAP,campPerkCost} from './g16-pins/a/src/core/bridgebound-camp.ts';
const text=(n,v)=>{if(n&&n.textContent!==v)n.textContent=v;};
function rankTitle(ascensions){return ascensions>=10?'Sovereign':ascensions>=5?'Warlord':ascensions>=1?'Vanguard':'Initiate';}
export function createCampView(document,storage,ascend){
 const profile=createCampProfile(storage),by=id=>document.getElementById(id),buttons=new Map();
 let lastCheckpointTick=-3600,lastRun=null,notice='',activated=false,announcedOffline=0;
 const root=by('camp-panel');
 let banner=null,bannerText=null,milestoneNode=null;
 const shell=document.querySelector?.('main');
 if(typeof document.createElement==='function'&&shell?.append){
  banner=document.createElement('div');banner.id='g46-offline-banner';banner.hidden=true;
  bannerText=document.createElement('span');
  const claimBtn=document.createElement('button');claimBtn.type='button';claimBtn.textContent='Claim';
  claimBtn.onclick=()=>{banner.hidden=true;};
  banner.append(bannerText,claimBtn);shell.append(banner);
 }
 if(typeof document.createElement==='function'&&root?.append){
  milestoneNode=document.createElement('p');milestoneNode.id='g49-camp-milestones';milestoneNode.className='muted-note';
  root.append(milestoneNode);
 }
 for(const [id,p] of Object.entries(CAMP_PERKS)){
  const b=document.createElement('button');b.type='button';b.onclick=()=>{profile.purchase(id);draw();};by('camp-perks').append(b);buttons.set(id,b);
 }
 by('camp-ascend').onclick=()=>ascend();
 function draw(){
  const p=profile.read();text(by('camp-summary'),rankTitle(p.ascensions)+' · Best cleared stage '+p.bestStage+' · '+p.embers+' Embers · '+p.ascensions+' ascensions');
  text(by('camp-materials'),p.materials+' banked materials for next expedition'+(p.lastOffline?' · Offline +'+p.lastOffline:''));
  text(by('camp-notice'),notice||p.error||(p.persistent?'Local browser save':'Session only'));
  if(milestoneNode){
   const unlocked=[
    p.bestStage>=2?'Ember Wisp':'Ember Wisp (S2)',
    p.bestStage>=5?'Twin Blades':'Twin Blades (S5)',
    p.bestStage>=15?'Triple Blades':'Triple Blades (S15)',
    p.bestStage>=40?'Legendary Craft':'Legendary Craft (S40)'
   ];
   text(milestoneNode,'Spirit Relics & Milestones: '+unlocked.join(' · '));
  }
  if(banner&&bannerText&&p.lastOffline>0&&p.lastOffline!==announcedOffline){
   announcedOffline=p.lastOffline;
   text(bannerText,'Welcome back! +'+p.lastOffline+' Offline Materials banked for your next expedition.');
   banner.hidden=false;
  }
  for(const [id,b] of buttons){const rank=p[id],cost=campPerkCost(rank);text(b,CAMP_PERKS[id].name+' · R'+rank+'/'+CAMP_RANK_CAP+' · '+CAMP_PERKS[id].effect+' · '+cost+' Embers');b.disabled=rank>=CAMP_RANK_CAP||p.embers<cost;}
 }
 function observe(s,force=false){if(!s?.idle?.loot)return;if(lastRun!==s.runId){lastRun=s.runId;lastCheckpointTick=-3600;}if(force||s.tick-lastCheckpointTick>=3600){profile.checkpoint(s);lastCheckpointTick=s.tick;draw();}}
 function begin(){if(!activated){activated=true;profile.arrive();}if(banner)banner.hidden=true;const loadout=profile.begin();draw();return loadout;}
 function claim(s){const result=profile.ascend(s);if(result.accepted){notice='Ascension banked: +'+result.reward+' Embers.';draw();}return result;}
 function update(s,enabled){
  if(enabled&&!activated){activated=true;profile.arrive();draw();}
  root.hidden=!enabled;
  const ascendBtn=by('camp-ascend');
  const cleared=s?.idle?.cleared??0;
  const ready=!!s?.idle?.loot&&cleared>=10;
  ascendBtn.disabled=!ready;
  if(ready){
   const stage=Math.min(200,cleared),reward=Math.floor(stage/5)+5*Math.floor(stage/50);
   text(ascendBtn,'Ascend for +'+reward+' Embers (Cleared S'+stage+')');
  }else{
   text(ascendBtn,'Ascend & restart (Stage 10+)');
  }
 }
 function arrive(){if(activated){profile.arrive();draw();}}
 draw();return {begin,observe,claim,update,arrive,draw,hasAscended:profile.hasAscended};
}
