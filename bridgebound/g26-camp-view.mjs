import {createCampProfile} from './g26-camp-profile.mjs';
import {CAMP_PERKS,CAMP_RANK_CAP,campPerkCost} from './g16-pins/a/src/core/bridgebound-camp.ts';
const text=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
export function createCampView(document,storage,ascend){
 const profile=createCampProfile(storage),by=id=>document.getElementById(id),buttons=new Map();
 let lastCheckpointTick=-3600,lastRun=null,notice='',activated=false;
 const root=by('camp-panel');
 for(const [id,p] of Object.entries(CAMP_PERKS)){
  const b=document.createElement('button');b.type='button';b.onclick=()=>{profile.purchase(id);draw();};by('camp-perks').append(b);buttons.set(id,b);
 }
 by('camp-ascend').onclick=()=>ascend();
 function draw(){
  const p=profile.read();text(by('camp-summary'),'Best cleared stage '+p.bestStage+' · '+p.embers+' Embers · '+p.ascensions+' ascensions');
  text(by('camp-materials'),p.materials+' banked materials for next expedition'+(p.lastOffline?' · Offline +'+p.lastOffline:''));
  text(by('camp-notice'),notice||p.error||(p.persistent?'Local browser save':'Session only'));
  for(const [id,b] of buttons){const rank=p[id],cost=campPerkCost(rank);text(b,CAMP_PERKS[id].name+' · R'+rank+'/'+CAMP_RANK_CAP+' · '+CAMP_PERKS[id].effect+' · '+cost+' Embers');b.disabled=rank>=CAMP_RANK_CAP||p.embers<cost;}
 }
 function observe(s,force=false){if(!s?.idle?.loot)return;if(lastRun!==s.runId){lastRun=s.runId;lastCheckpointTick=-3600;}if(force||s.tick-lastCheckpointTick>=3600){profile.checkpoint(s);lastCheckpointTick=s.tick;draw();}}
 function begin(){if(!activated){activated=true;profile.arrive();}const loadout=profile.begin();draw();return loadout;}
 function claim(s){const result=profile.ascend(s);if(result.accepted){notice='Ascension banked: +'+result.reward+' Embers.';draw();}return result;}
 function update(s,enabled){if(enabled&&!activated){activated=true;profile.arrive();draw();}root.hidden=!enabled;by('camp-ascend').disabled=!s?.idle?.loot||s.idle.cleared<10;}
 function arrive(){if(activated){profile.arrive();draw();}}
 draw();return {begin,observe,claim,update,arrive,draw,hasAscended:profile.hasAscended};
}
