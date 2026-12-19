import {createG21Profile} from './g21-profile.mjs';
import {G21_CHARMS,G21_CONTRACTS} from './g16-pins/a/src/core/bridgebound-g21-meta.ts';
import {G21_EVOLUTIONS} from './g16-pins/a/src/core/bridgebound-g21.ts';
const enemyNames={abyssCrawler:'Abyss Crawler',stoneback:'Stoneback',stalker:'Stalker',ironbound:'Ironbound',hexcaster:'Hexcaster',guardian:'Guardian'};
const text=(e,v)=>{if(e.textContent!==v)e.textContent=v;};
export function createG21ProfileView(document,storage){
 const profile=createG21Profile(storage),by=id=>document.getElementById(id),charm=by('g21-charm'),contract=by('g21-contract');
 const shop=by('g21-charm-shop'),shopButtons=new Map();
 let seen=new Set(),claimedRun=null,receipt=null;
 function draw(){
  const p=profile.read();
  text(by('g21-profile-summary'),p.shards+' Soul Shards · '+p.runs+' completed runs · '+p.wins+' victories · '+p.kills+' kills');
  text(by('g21-save-state'),p.error??(p.persistent?'Saved in this browser only':'Session-only profile'));
  text(by('g21-records'),'Best: '+Math.floor(p.bestTicks/60)+'s · '+p.bestXp+' XP · Evolutions '+p.evolutions.length+'/9 · Bestiary '+p.bestiary.length+'/6');
  text(by('g21-collection'),[...p.evolutions.map(id=>G21_EVOLUTIONS[id].name),...p.bestiary.map(id=>enemyNames[id])].join(' · ')||'Complete expeditions to discover entries.');
  if([...charm.options].map(o=>o.value).join('|')!==p.unlocked.join('|')){
   charm.replaceChildren();for(const id of p.unlocked){const o=document.createElement('option');o.value=id;o.textContent=G21_CHARMS[id].name;charm.append(o);}
  }
  const contractIds=Object.keys(G21_CONTRACTS);
  if([...contract.options].map(o=>o.value).join('|')!==contractIds.join('|')){
   contract.replaceChildren();for(const id of contractIds){const o=document.createElement('option');o.value=id;o.textContent=G21_CONTRACTS[id].name;contract.append(o);}
  }
  charm.value=p.unlocked.includes(p.charm)?p.charm:'none';contract.value=p.contract;
  text(by('g21-loadout-description'),G21_CHARMS[charm.value].description+' '+G21_CONTRACTS[contract.value].description);
  for(const [id,def] of Object.entries(G21_CHARMS)){
   if(id==='none')continue;let b=shopButtons.get(id);
   if(!b){b=document.createElement('button');b.type='button';b.onclick=()=>{profile.unlock(id);draw();};shop.append(b);shopButtons.set(id,b);}
   b.disabled=p.unlocked.includes(id)||p.shards<def.cost;
   text(b,def.name+' · '+(p.unlocked.includes(id)?'Unlocked':def.cost+' shards')+' — '+def.description);
  }
  const history=p.records.slice(-5).reverse().map(x=>x.weapon+' · '+x.status+' · '+Math.floor(x.tick/60)+'s · '+x.xp+' XP · +'+x.reward+' shards');
  text(by('g21-history'),history.join('\n')||'No completed expeditions.');
 }
 charm.onchange=contract.onchange=()=>{profile.equip(charm.value,contract.value);draw();};
 function begin(){profile.refresh();draw();seen=new Set();claimedRun=null;receipt=null;const p=profile.read();return {charm:p.charm,contract:p.contract};}
 function observe(s){if(!s?.contentProgression)return;for(const a of s.creatures)if(a.state==='active')seen.add(a.guardian?'guardian':a.g21Variant??a.species);}
 function finish(s){
  if(!s?.contentProgression||!['defeat','victory'].includes(s.status))return null;
  if(claimedRun!==s.runId){claimedRun=s.runId;receipt=profile.claim(s,[...seen]);draw();}
  return {reward:receipt?.reward??0,shards:profile.read().shards,persistent:profile.read().persistent};
 }
 draw();return {begin,observe,finish,draw};
}
