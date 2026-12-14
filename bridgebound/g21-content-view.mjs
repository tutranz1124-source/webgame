// G21 presentation only: no damage, movement, XP or reward authority.
const names={supply:'Supply Cache',rune:'Rune Circle',hunt:'Hunt'};
const relicNames={supply:'Field Kit',rune:'Ward Rune',hunt:'Hunter Sigil'};
const abilityHelp={dash:'Q · dash in last movement direction; no invulnerability',brace:'E · brief guard, absorbs one hit',weaponArt:'R · empower next committed attack'};
const seconds=n=>Math.max(0,Math.ceil(n/60));
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
export function createG21ContentView({document,choose,ability,evolve}){
 const by=id=>document.getElementById(id),root=by('g21-panel'),actions=by('g21-actions'),choices=by('g21-choices');
 const talentButtons=Array.from({length:3},()=>{const b=document.createElement('button');b.type='button';b.hidden=true;choices.append(b);return b;});
 const buttons=[...actions.querySelectorAll('[data-ability]')];
 let last=null;
 for(const b of buttons)b.addEventListener('click',()=>ability(b.dataset.ability));
 for(const b of talentButtons)b.addEventListener('click',()=>{if(last?.evolutionOffer&&b.dataset.evolution)evolve(b.dataset.evolution);else if(last?.offer&&b.dataset.talent)choose(last.offer.sequence,b.dataset.talent);});
 function update(s,interactive){
  const c=s?.contentProgression;last=c??null;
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
    names[o.kind]+' · '+(o.kind==='rune'?'Hold '+(o.progress/60).toFixed(1)+'/3s':'Reach the gold cache')+' · '+(distance<=o.radius?'inside':dir+' '+Math.round(distance)+'u')+' · '+remaining;
  }else if(c.lastObjective)objective=names[c.lastObjective.kind]+(c.lastObjective.success?' complete · relic earned':' expired')+' · next event ahead';
  text(by('g21-objective'),objective);
  const relics=Object.entries(c.relics).filter(([,n])=>n>0).map(([id,n])=>relicNames[id]+' '+n);
  const talents=c.talents.map(t=>t.name+' '+t.rank);
  text(by('g21-build'),[...(c.evolution?[c.evolution.name]:[]),...relics,...talents].join(' · ')||'No talents or relics yet');
  const active=s.creatures.filter(a=>a.state==='active');
  const types=['stalker','ironbound'].map(id=>[id,active.filter(a=>a.g21Variant===id).length]).filter(([,n])=>n);
  text(by('g21-enemies'),types.map(([id,n])=>(id==='stalker'?'Cyan: Stalker':'Amber: Ironbound (windup armor)')+' ×'+n).join(' · '));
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
   text(b,key+' '+a.name+' · '+status);
  }
 }
 return {update,reset(){last=null;root.hidden=actions.hidden=true;}};
}
export function createG21Markers(T,scene){
 const group=new T.Group();group.name='G21 objective and archetype markers';scene.add(group);
 const geo=new T.RingGeometry(.82,1,32);
 function ring(color){const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false});const mesh=new T.Mesh(geo,mat);mesh.rotation.x=-Math.PI/2;mesh.visible=false;group.add(mesh);return mesh;}
 const objective=ring(0xe9c26b),hero=ring(0x85dcff);
 const variants=Array.from({length:8},()=>ring(0x73d9e6));
 const cacheGeo=new T.BoxGeometry(7,5,7),cacheMat=new T.MeshBasicMaterial({color:0xe9c26b});
 const cache=new T.Mesh(cacheGeo,cacheMat);cache.visible=false;group.add(cache);
 function update(s){
  const c=s?.contentProgression,active=!!c&&s.status==='running';group.visible=active;if(!active)return;
  const o=c.objective;objective.visible=!!o&&o.kind!=='hunt';cache.visible=!!o&&o.kind==='supply';
  if(objective.visible){objective.position.set(o.position.x,.35,o.position.y);objective.scale.setScalar(o.radius);objective.material.color.setHex(o.kind==='rune'?0x9a8df0:0xe9c26b);}
  if(cache.visible)cache.position.set(o.position.x,2.85,o.position.y);
  const ability=c.abilities.find(a=>a.id==='brace'&&a.activeUntil>s.tick)??c.abilities.find(a=>a.id==='weaponArt'&&a.activeUntil>s.tick)??c.abilities.find(a=>a.id==='dash'&&a.activeUntil>s.tick);
  hero.visible=!!ability;if(ability){hero.position.set(s.player.position.x,.4,s.player.position.y);hero.scale.setScalar(15);hero.material.color.setHex(ability.id==='brace'?0xf7d48c:ability.id==='weaponArt'?0xf28e5e:0x85dcff);}
  const actors=s.creatures.filter(a=>a.state==='active'&&a.g21Variant);
  variants.forEach((m,i)=>{const a=actors[i];m.visible=!!a;if(a){m.position.set(a.position.x,.32,a.position.y);m.scale.setScalar(a.radius+4);m.material.color.setHex(a.g21Variant==='stalker'?0x73d9e6:0xf2bd59);}});
 }
 return {update,dispose(){scene.remove(group);geo.dispose();cacheGeo.dispose();cacheMat.dispose();for(const mesh of [objective,hero,...variants])mesh.material.dispose();}};
}
