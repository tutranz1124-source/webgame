// G21/G44 presentation only: no damage, movement, XP or reward authority.
import {createCombatIdentityMarkers} from './g37-combat-identity-view.mjs';
import {createG22View,createG22Markers} from './g22-expedition-view.mjs';
const names={supply:'Supply Cache',rune:'Rune Circle',hunt:'Hunt',pilgrimage:'Pilgrimage',lastStand:'Last Stand'};
const relicNames={supply:'Field Kit',rune:'Ward Rune',hunt:'Hunter Sigil',pilgrimage:'Traveler Rune',lastStand:'Bastion Rune'};
const abilityHelp={dash:'Q · dash in last movement direction; no invulnerability',brace:'E · brief guard, absorbs one hit; manual timed guard primes a counter in extended expedition',weaponArt:'R · empower next committed attack'};
const seconds=n=>Math.max(0,Math.ceil(n/60));
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
export function createG21ContentView({document,choose,ability,evolve,merchant}){
 const by=id=>document.getElementById(id),root=by('g21-panel'),actions=by('g21-actions'),choices=by('g21-choices');
 const talentButtons=Array.from({length:3},()=>{const b=document.createElement('button');b.type='button';b.hidden=true;choices.append(b);return b;});
 const buttons=[...actions.querySelectorAll('[data-ability]')];
 let last=null;const expeditionView=createG22View(document,merchant);
 for(const b of buttons)b.addEventListener('click',()=>ability(b.dataset.ability));
 for(const b of talentButtons)b.addEventListener('click',()=>{if(last?.evolutionOffer&&b.dataset.evolution)evolve(b.dataset.evolution);else if(last?.offer&&b.dataset.talent)choose(last.offer.sequence,b.dataset.talent);});
 function update(s,interactive){
  const c=s?.contentProgression;last=c??null;expeditionView.update(s,interactive);
  root.hidden=actions.hidden=!c||s.status!=='running';
  if(!c||s.status!=='running')return;
  text(by('g21-chapter'),c.chapter+' · '+(c.evolutionOffer?'Choose your evolution':c.offer?'Choose a talent':c.nextTalentXp===null?'All talent milestones reached':'Next talent '+s.xp+'/'+c.nextTalentXp+' XP'));
  const o=c.objective,p=s.player.position;
  let objective='Explore the bridge · new events during the run';
  if(o){
   const distance=Math.hypot(o.position.x-p.x,o.position.y-p.y),dx=o.position.x-p.x,dz=o.position.y-p.y;
   const dir=distance<=o.radius?'inside':(Math.abs(dz)>8?(dz<0?'N':'S'):'')+(Math.abs(dx)>8?(dx<0?'W':'E'):'');
   const remaining=seconds(o.expiresTick-s.tick)+'s';
   objective=o.kind==='hunt'?names[o.kind]+' · '+o.progress+'/'+o.required+' kills · '+remaining:
    names[o.kind]+' · '+(o.kind==='rune'?'Hold '+(o.progress/60).toFixed(1)+'/3s':o.kind==='pilgrimage'?'Checkpoints '+o.progress+'/2':o.kind==='lastStand'?'Kills while inside '+o.progress+'/3':'Reach the gold cache')+' · '+(distance<=o.radius?'inside':dir+' '+Math.round(distance)+'u')+' · '+remaining;
  }else if(c.lastObjective)objective=names[c.lastObjective.kind]+(c.lastObjective.success?' complete · relic earned':' expired')+' · next event ahead';
  text(by('g21-objective'),objective);
  const relics=Object.entries(c.relics).filter(([,n])=>n>0).map(([id,n])=>relicNames[id]+' '+n);
  const talents=c.talents.map(t=>t.name+' '+t.rank);
  text(by('g21-build'),[...(c.evolution?[c.evolution.name]:[]),...(c.loadout?.charm&&c.loadout.charm!=='none'?[c.loadout.charm+' Seal']:[]),...(c.loadout?.contract&&c.loadout.contract!=='standard'?[c.loadout.contract]:[]),...relics,...talents].join(' · ')||'No talents or relics yet');
  const active=s.creatures.filter(a=>a.state==='active');
  const types=['stalker','ironbound','hexcaster'].map(id=>[id,active.filter(a=>a.g21Variant===id).length]).filter(([,n])=>n);
  const boss=active.find(a=>a.guardian),hazards=c.hazards??[];
  text(by('g21-enemies'),[...types.map(([id,n])=>(id==='stalker'?'Cyan: Stalker':id==='ironbound'?'Amber: Ironbound':'Violet: Hexcaster')+' ×'+n),...(boss&&!s.bossMechanics?['Guardian '+boss.hp+'/'+boss.maxHp+' HP · '+(boss.hp*2<=boss.maxHp?'Phase II':'Phase I')]:[]),...(hazards.some(h=>h.phase==='warning')?['DODGE: incoming hazard']:[])].join(' · '));
  choices.hidden=!c.evolutionOffer&&!c.offer;
  for(let i=0;i<talentButtons.length;i++){
   const b=talentButtons[i],e=c.evolutionOffer?.options[i],t=c.evolutionOffer?null:c.offer?.options[i];b.hidden=!e&&!t;b.disabled=!interactive||(!e&&!t);
   delete b.dataset.talent;delete b.dataset.evolution;
   if(e){b.dataset.evolution=e.id;text(b,e.name+' — '+e.description);}else if(t){b.dataset.talent=t.id;text(b,t.name+' '+t.rank+' — '+t.description);}
  }
  for(const b of buttons){
   const a=c.abilities.find(a=>a.id===b.dataset.ability);
   if(!a){b.disabled=true;continue;}
   b.disabled=!interactive||!a.ready;b.title=abilityHelp[a.id];
   const key=a.id==='dash'?'Q':a.id==='brace'?'E':'R';
   const status=a.activeUntil>s.tick?'ACTIVE':a.ready?'Ready':seconds(a.readyTick-s.tick)+'s';
   if(s.idle?.endless){
    if(!b.querySelector('.ability-key')){
     b.replaceChildren();
     for(const name of ['key','name','status']){const el=document.createElement('span');el.className='ability-'+name;b.append(el);}
    }
    text(b.querySelector('.ability-key'),key);
    text(b.querySelector('.ability-name'),a.name);
    text(b.querySelector('.ability-status'),status);
    b.dataset.state=a.activeUntil>s.tick?'active':a.ready?'ready':'cooldown';
    const label=key+' '+a.name+' · '+status;
    if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
   }else{
    if(b.hasAttribute('aria-label'))b.removeAttribute('aria-label');
    text(b,key+' '+a.name+' · '+status);
   }
  }
 }
 return {update,reset(){last=null;expeditionView.reset();root.hidden=actions.hidden=true;}};
}
export function createG21Markers(T,scene){
 let expeditionMarkers=null,identityMarkers=null;
 const group=new T.Group();group.name='G21 objective and archetype markers';scene.add(group);
 const geo=new T.RingGeometry(.82,1,32);
 function ring(color){const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false});const mesh=new T.Mesh(geo,mat);mesh.rotation.x=-Math.PI/2;mesh.visible=false;group.add(mesh);return mesh;}
 const objective=ring(0xe9c26b),hero=ring(0x85dcff);
 const variants=Array.from({length:8},()=>ring(0x73d9e6));
 const cacheGeo=new T.BoxGeometry(7,4.2,5.6),cacheLidGeo=new T.BoxGeometry(7.6,1.2,6.2),cacheGemGeo=new T.OctahedronGeometry(1.5,0);
 const cacheMat=new T.MeshPhysicalMaterial({color:0x6b472a,roughness:.72,metalness:.14});
 const cacheLidMat=new T.MeshPhysicalMaterial({color:0xd8a852,roughness:.34,metalness:.76,clearcoat:.28});
 const cacheGemMat=new T.MeshStandardMaterial({color:0xffe49e,emissive:new T.Color(0xffb845),emissiveIntensity:1.1,roughness:.26});
 const laneGeo=new T.PlaneGeometry(1,1),orbGeo=new T.SphereGeometry(1,8,6),pulseGeo=new T.CircleGeometry(1,48),donutGeo=new T.RingGeometry(18/80,1,48);
 const objFillMat=new T.MeshBasicMaterial({color:0xe9c26b,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide});
 const objFill=new T.Mesh(pulseGeo,objFillMat);objFill.rotation.x=-Math.PI/2;objFill.visible=false;group.add(objFill);
 const heroDiscMat=new T.MeshBasicMaterial({color:0x85dcff,transparent:true,opacity:.18,depthWrite:false,side:T.DoubleSide});
 const heroDisc=new T.Mesh(pulseGeo,heroDiscMat);heroDisc.rotation.x=-Math.PI/2;heroDisc.visible=false;group.add(heroDisc);
 const hazards=Array.from({length:2},()=>{
  const warning=ring(0xee75c8),lane=new T.Mesh(laneGeo,new T.MeshBasicMaterial({color:0xee75c8,transparent:true,opacity:.30,side:T.DoubleSide,depthWrite:false})),orb=new T.Mesh(orbGeo,new T.MeshBasicMaterial({color:0xf4a9ff}));
  const pulse=new T.Mesh(pulseGeo,new T.MeshBasicMaterial({color:0xee75c8,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide})),donut=new T.Mesh(donutGeo,new T.MeshBasicMaterial({color:0xf5a558,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide}));
  for(const m of [lane,pulse,donut])m.rotation.x=-Math.PI/2;lane.visible=orb.visible=pulse.visible=donut.visible=false;group.add(lane,orb,pulse,donut);return {warning,lane,orb,pulse,donut};
 });
 const cache=new T.Mesh(cacheGeo,cacheMat),cacheLid=new T.Mesh(cacheLidGeo,cacheLidMat),cacheGem=new T.Mesh(cacheGemGeo,cacheGemMat);
 cache.visible=cacheLid.visible=cacheGem.visible=false;group.add(cache,cacheLid,cacheGem);
 function update(s){
  if(s?.expedition&&!expeditionMarkers)expeditionMarkers=createG22Markers(T,scene);expeditionMarkers?.update(s);
  if(s?.idle?.endless&&!identityMarkers)identityMarkers=createCombatIdentityMarkers(T,scene);identityMarkers?.update(s);
  const c=s?.contentProgression,active=!!c&&s.status==='running';group.visible=active;if(!active)return;
  const o=c.objective;objective.visible=!!o&&o.kind!=='hunt';cache.visible=cacheLid.visible=cacheGem.visible=!!o&&o.kind==='supply';
  objFill.visible=objective.visible&&o.kind!=='supply';
  if(objective.visible){
   const hex=o.kind==='rune'?0x9a8df0:o.kind==='lastStand'?0xe38877:o.kind==='pilgrimage'?0x77dfcf:0xe9c26b;
   objective.position.set(o.position.x,.35,o.position.y);objective.scale.setScalar(o.radius);objective.material.color.setHex(hex);
   if(objFill.visible){
    const ratio=Math.max(.12,Math.min(1,(o.progress??0)/Math.max(1,o.required??1)));
    objFill.position.set(o.position.x,.32,o.position.y);objFill.scale.setScalar(o.radius*ratio);objFillMat.color.setHex(hex);
   }
  }
  if(cache.visible){
   const bob=.5+.5*Math.sin((s.tick??0)*.1);
   cache.position.set(o.position.x,2.1,o.position.y);
   cacheLid.position.set(o.position.x,4.7,o.position.y);
   cacheGem.position.set(o.position.x,7.2+.8*bob,o.position.y);cacheGem.rotation.y=(s.tick??0)*.05;
  }
  const ability=c.abilities.find(a=>a.id==='brace'&&a.activeUntil>s.tick)??c.abilities.find(a=>a.id==='weaponArt'&&a.activeUntil>s.tick)??c.abilities.find(a=>a.id==='dash'&&a.activeUntil>s.tick);
  hero.visible=heroDisc.visible=!!ability;
  if(ability){
   const hex=ability.id==='brace'?0xf7d48c:ability.id==='weaponArt'?0xf28e5e:0x85dcff;
   hero.position.set(s.player.position.x,.4,s.player.position.y);hero.scale.setScalar(15);hero.material.color.setHex(hex);
   heroDisc.position.set(s.player.position.x,.36,s.player.position.y);heroDisc.scale.setScalar(13.5);heroDiscMat.color.setHex(hex);
  }
  const actors=s.creatures.filter(a=>a.state==='active'&&a.g21Variant);
  variants.forEach((m,i)=>{const a=actors[i];m.visible=!!a;if(a){m.position.set(a.position.x,.32,a.position.y);m.scale.setScalar(a.radius+4);m.material.color.setHex(a.g21Variant==='stalker'?0x73d9e6:a.g21Variant==='hexcaster'?0xc28aff:0xf2bd59);}});
  hazards.forEach(({warning,lane,orb,pulse,donut},i)=>{
   const h=c.hazards?.[i];warning.visible=!!h&&h.phase==='warning'&&h.kind==='guardianPulse';pulse.visible=warning.visible&&!!s.idle?.endless;donut.visible=!!h&&h.phase==='warning'&&h.kind==='guardianRing';
   lane.visible=!!h&&h.phase==='warning'&&h.kind==='hexBolt';orb.visible=!!h&&h.phase==='flight'&&h.kind==='hexBolt';
   if(!h)return;
   if(warning.visible){warning.position.set(h.target.x,.5,h.target.y);warning.scale.setScalar(h.radius+12);pulse.position.copy(warning.position);pulse.position.y=.49;pulse.scale.setScalar(h.radius+12);}
   if(donut.visible){donut.position.set(h.target.x,.48,h.target.y);donut.scale.setScalar(h.radius+12);}
   if(lane.visible){const dx=h.target.x-h.origin.x,dz=h.target.y-h.origin.y;lane.position.set((h.origin.x+h.target.x)/2,.45,(h.origin.y+h.target.y)/2);lane.rotation.set(-Math.PI/2,0,-Math.atan2(dz,dx));lane.scale.set(Math.hypot(dx,dz),2*(h.radius+12),1);}
   if(orb.visible){orb.position.set(h.position.x,8,h.position.y);orb.scale.setScalar(h.radius);}
  });
 }
 return {update,dispose(){expeditionMarkers?.dispose();identityMarkers?.dispose();scene.remove(group);pulseGeo.dispose();donutGeo.dispose();geo.dispose();cacheGeo.dispose();cacheLidGeo.dispose();cacheGemGeo.dispose();cacheMat.dispose();cacheLidMat.dispose();cacheGemMat.dispose();objFillMat.dispose();heroDiscMat.dispose();laneGeo.dispose();orbGeo.dispose();for(const mesh of [objective,hero,...variants,...hazards.flatMap(h=>[h.warning,h.lane,h.orb,h.pulse,h.donut])])mesh.material.dispose();}};
}
