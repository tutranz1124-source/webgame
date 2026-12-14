import {test} from 'node:test';
import assert from 'node:assert/strict';
import {G21Progression,G21_EVOLUTIONS,G21_EVOLUTION_XP} from './g16-pins/a/src/core/bridgebound-g21.ts';
import {createG16Run} from './g16-diagnostic.mjs';
import {earnedStarterIntent} from './g16-three-starter.mjs';
import {evolvedContactVariant} from './g20-combat-cues.mjs';
const bounds={minX:330,maxX:870,minZ:460,maxZ:740},p={x:600,y:600};
const advance=(state,tick,xp,emit=()=>{})=>state.advance(tick,xp,0,p,bounds,emit,()=>{});
function evolved(id){
 const e=G21_EVOLUTIONS[id],state=new G21Progression(0,e.weapon);
 advance(state,1,G21_EVOLUTION_XP);
 assert.ok(state.chooseEvolution({runId:'r',id},()=>{}));return state;
}
const art=(s,tick=2)=>{assert.ok(s.use(tick,'weaponArt',()=>{}));return s.commit(tick+1);};
const ability=(s,tick,id)=>s.snapshot(tick,true).abilities.find(a=>a.id===id);

test('evolution unlock is earned, mutually exclusive and weapon-specific',()=>{
 for(const weapon of ['warGauntlets','dualBlades','claws']){
  const state=new G21Progression(0,weapon),events=[],emit=e=>events.push(e);
  const options=Object.keys(G21_EVOLUTIONS).filter(id=>G21_EVOLUTIONS[id].weapon===weapon);
  assert.equal(options.length,3);
  assert.equal(state.chooseEvolution({runId:'r',id:options[0]},emit),false);
  advance(state,1,179,emit);assert.equal(state.snapshot(1,true).evolutionOffer,null);
  const before=state.commit(1);advance(state,2,180,emit);
  assert.deepEqual(state.snapshot(2,true).evolutionOffer.options.map(e=>e.id),options);
  assert.equal(state.chooseEvolution({runId:'r',id:Object.keys(G21_EVOLUTIONS).find(id=>!options.includes(id))},emit),false);
  assert.ok(state.chooseEvolution({runId:'r',id:options[0]},emit));
  assert.equal(state.chooseEvolution({runId:'r',id:options[1]},emit),false);
  assert.equal(before.evolution,undefined);
  assert.equal(state.commit(3).evolution,options[0]);
  assert.equal(state.snapshot(3,true).evolutionOffer,null);
  assert.equal(events.filter(e=>e.kind==='g21EvolutionOffered').length,1);
  assert.equal(events.filter(e=>e.kind==='g21EvolutionChosen').length,1);
 }
});
test('all nine paths implement their stated mechanics, with locked attack metadata',()=>{
 const titan=art(evolved('titanBrawler'));assert.equal(titan.firstBonus,18);assert.equal(titan.knockbackBonus,4);
 const flame=art(evolved('flameMonk'));assert.equal(flame.firstBonus,10);assert.equal(flame.ignite,true);
 const guardian=evolved('counterGuardian');art(guardian);assert.equal(ability(guardian,3,'weaponArt').readyTick,902);
 assert.ok(guardian.use(4,'brace',()=>{}));assert.equal(guardian.brace(5,20),10);assert.equal(guardian.brace(6,20),0);assert.equal(ability(guardian,6,'weaponArt').readyTick,722);
 const dancer=evolved('bladeDancer');assert.equal(art(dancer).secondBonus,9);assert.equal(ability(dancer,3,'weaponArt').readyTick,722);
 const storm=evolved('stormAssassin');assert.ok(storm.use(2,'dash',()=>{}));assert.equal(ability(storm,2,'dash').readyTick,152);assert.equal(art(storm,3).firstBonus,11);
 assert.equal(art(evolved('stormAssassin')).firstBonus,5);
 const blood=evolved('bloodSwordsman'),attack=art(blood),heals=[];assert.equal(attack.healOnKill,6);
 blood.onKill(1,9,attack,(n,s)=>heals.push([n,s]));blood.onKill(2,9,attack,(n,s)=>heals.push([n,s]));assert.deepEqual(heals,[[6,'art']]);
 const apex=evolved('apexPredator');assert.equal(apex.commit(2).execute,5);assert.equal(art(apex).firstBonus,11);
 assert.equal(art(evolved('venomReaper')).venom,true);
 const shadow=evolved('shadowBeast');assert.ok(shadow.use(2,'dash',()=>{}));assert.ok(shadow.dash(15));assert.equal(shadow.dash(16),null);assert.equal(ability(shadow,2,'dash').readyTick,182);assert.equal(art(shadow,3).firstBonus,12);
});
test('each starter evolution is earned in real simulation; stale and cross-weapon choices cannot mutate it',()=>{
 for(const [id,def] of Object.entries(G21_EVOLUTIONS)){
  const run=createG16Run({runId:'g21-'+id,seed:0,profile:'g17OpenCrossing',weaponId:def.weapon,playtestFeel:true,combatEvolution:true,contentProgression:true});
  let chosen=0,artHits=0,cursor=0,offered=false;
  for(let i=0;i<9000;i++){
   const s=run.snapshot();if(s.status!=='running')break;
   const c=s.contentProgression,commands=earnedStarterIntent(s);
   if(c.offer)commands.talent={runId:s.runId,sequence:c.offer.sequence,id:c.offer.options[0].id};
   if(c.evolutionOffer){offered=true;commands.evolve={runId:s.runId,id};}
   if(c.evolution&&c.abilities.find(a=>a.id==='weaponArt').ready&&s.creatures.some(a=>a.state==='active'))commands.ability={runId:s.runId,id:'weaponArt'};
   if(!c.evolution&&!c.evolutionOffer)commands.evolve={runId:'stale',id};
   const events=run.step({autoEngage:true,...commands});
   for(const e of events){
    assert.equal(e.eventId,++cursor);
    if(e.kind==='g21EvolutionChosen'){chosen++;assert.equal(e.evolution,id);assert.ok(s.xp>=180);}
    if(e.kind==='contact'&&e.sourceId===0&&e.g21Art&&e.g21Evolution===id&&e.hpDamage>0){artHits++;assert.ok(e.g21DamageBonus>=0);}
   }
   if(chosen&&artHits)break;
  }
  assert.ok(offered,id+' no offer');assert.equal(chosen,1,id);assert.ok(artHits>0,id+' no evolved art contact');
  assert.equal(run.snapshot().contentProgression.evolution.id,id);
  console.log('G21_EVOLUTION '+JSON.stringify({id,tick:run.snapshot().tick,artHits}));
 }
});
test('evolution visuals follow actual committed contact, not current selected branch',()=>{
 const s={combatEvolution:{profile:'g20'},contentProgression:{profile:'g21',evolution:{id:'shadowBeast'}}};
 const e={kind:'contact',sourceId:0,targetId:1,definitionId:'clawRake',result:'hit',hpDamage:10,g21Art:true,g21DamageBonus:6,g21Evolution:'venomReaper'};
 assert.equal(evolvedContactVariant(s,e,[]),'venomReaper');assert.equal(evolvedContactVariant(s,{...e,hpDamage:0,result:'miss'},[]),null);
});
