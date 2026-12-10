// Presentation snapshots only: no mutation, currency or damage calculations.
const weapons=[['spit','Spit Gland'],['slappy','Slappy Arm'],['bubble','Bubble Gut'],['wiring','Bad Wiring'],['shock','Shock Bubbles'],['slobber','Slobber Slapper'],['acid','Acid Pop'],['acidTrail','Acid Trail'],['parasiteSeeds','Parasite Seeds'],['chitinBlades','Chitin Blades'],['toxicGlands','Toxic Glands'],['bioelectricHorn','Bioelectric Horn'],['handshake','Shocking Handshake'],['neural','Neural Venom'],['kinetic','Kinetic Slam'],['fortress','Living Fortress'],['tendril','Tendril Lash'],['bone','Bone Spikes']];
const passives=[['attack','Hyper Nerves'],['speed','Spring Legs'],['health','Thick Skin'],['membrane','Reinforced Membrane'],['regeneration','Regeneration'],['serratedTissue','Serrated Tissue'],['adaptiveMembrane','Adaptive Membrane']];
const finite=n=>Number.isFinite(n)?Math.max(0,n):0;
function meter(value,max){const ceiling=Math.max(1,finite(max)),current=finite(value);return {value:Math.min(current,ceiling),max:ceiling,text:Math.ceil(current)+' / '+Math.ceil(ceiling)};}
function timeLeft(seconds){const n=Math.ceil(finite(seconds));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
export function hudModel(sim,{bossAt,machineAt,maxSlots,cosmeticOnlyGold=false}){
 const p=sim.progression,boss=sim.bossEncounter;
 const build=weapons.filter(([id])=>p[id]>0).map(([id,name])=>name+' '+p[id]);
 const bonuses=passives.filter(([id])=>p[id]>0).map(([id,name])=>name+' '+p[id]);
 if(p.adaptiveMembrane>0&&sim.adaptiveMembraneSnapshot?.source)bonuses.push('Adapted: '+sim.adaptiveMembraneSnapshot.source);
 if(p.unstableId)bonuses.push(p.unstableId==='absolute_unit'?'Absolute Unit':p.unstableId==='badly_overcharged'?'Badly Overcharged':p.unstableId);
 let objective;
 if(sim.runResult)objective='Run '+sim.runResult.outcome;
 else if(sim.runPhase==='settlement')objective='Claim remaining earned Gold';
 else if(sim.runPhase==='aftermath')objective='Clear remaining threats and collect loot';
 else if(boss.status==='active'||boss.status==='emerging')objective='Professor Blunder · '+boss.status+' · Tier '+boss.tier;
 else if(boss.status==='waiting')objective='Boss approaching · clear space in the arena';
 else if(sim.machinePosition)objective=sim.canOpenMachine?'Mutation machine ready · interact now':'Mutation machine available · '+Math.ceil(finite(sim.machineDistance))+' units away';
 else if(sim.elapsed<machineAt)objective='Mutation machine in '+timeLeft(machineAt-sim.elapsed);
 else objective='Professor Blunder in '+timeLeft(bossAt-sim.elapsed);
 return {membrane:p.membrane>0&&Number.isFinite(sim.maxMembraneShield)&&sim.maxMembraneShield>0&&Number.isFinite(sim.membraneShield)?meter(sim.membraneShield,sim.maxMembraneShield):null,shield:p.fortress>0&&Number.isFinite(sim.maxShield)&&sim.maxShield>0&&Number.isFinite(sim.shield)?meter(sim.shield,sim.maxShield):null,charge:p.kinetic>0&&Number.isFinite(sim.kineticCharge)?meter(Math.round(Math.max(0,Math.min(1,sim.kineticCharge))*100),100):null,health:meter(sim.hp,p.maxHp),xp:meter(p.xp,p.threshold),bossHealth:boss.status==='active'||boss.status==='emerging'?meter(boss.hp,boss.maxHp):null,objective,build:'Weapons '+p.activeSlots+'/'+maxSlots+' · '+(build.join(' · ')||'None'),bonuses:bonuses.join(' · '),economy:'Gold '+sim.gold+' · Level '+p.level+(cosmeticOnlyGold?'':' · Auto spent '+sim.autoGoldSpent)};
}
// Avoid repeated DOM setters; these nodes are owned by the HUD controller.
export function writeChanged(node,property,value){if(node[property]===value)return false;node[property]=value;return true;}
export function renderHud(getNode,model){
 for(const [id,text] of [['economy',model.economy],['objective',model.objective],['build',model.build],['bonuses',model.bonuses]])writeChanged(getNode(id),'textContent',text);
 for(const [id,data] of [['hp',model.health],['xp',model.xp],['boss-hp',model.bossHealth],['shield',model.shield],['kinetic-charge',model.charge],['membrane',model.membrane]]){
  const bar=getNode(id+'-meter'),label=getNode(id+'-label');
  writeChanged(getNode(id+'-row'),'hidden',!data);
  if(!data)continue;
  writeChanged(bar,'max',data.max);writeChanged(bar,'value',data.value);writeChanged(label,'textContent',data.text);
 }
}
