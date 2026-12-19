// Bounded presentation only. Snapshot coordinates and warning receipts remain authoritative.
const palette={bulwark:0xd6b475,ravager:0xf07949,hexlord:0xc59aff,dreadknight:0xe65c7a,guardian:0xf2db91,stalker:0x6ddbe8,ironbound:0xd4ae66,hexcaster:0xbd86ff};
const text=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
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
 const by=id=>document.getElementById(id),root=by('boss-hud'),summary=by('expedition-quick'),detail=by('progression-details'),toggle=by('progression-toggle'),shell=document.querySelector('main');
 const combatMode=by('combat-mode'),cast=by('quick-cast'),counter=by('counter-status');cast.onclick=()=>toggleCast();
 let expanded=false,management=false;const progressionPanel=by('g21-panel');const managementPanel=by('management-panel'),managementToggle=by('management-toggle');
 function setManagement(value){management=value;managementPanel.hidden=!value;managementToggle.setAttribute('aria-expanded',String(value));text(managementToggle,value?'Close build':'Build');shell.dataset.managementOpen=String(value);}
 managementToggle.onclick=()=>{if(!management)setExpanded(false);setManagement(!management);};by('management-close').onclick=()=>setManagement(false);
 function setExpanded(value){expanded=value;detail.hidden=!value;shell.dataset.progressionExpanded=String(value);toggle.setAttribute('aria-expanded',String(value));text(toggle,value?'Close run':'Run details');}
 toggle.onclick=()=>{if(!expanded)setManagement(false);setExpanded(!expanded);};
 function update(s){
  const enabled=!!s?.idle?.endless&&s.status==='running';shell.dataset.identity=String(enabled);summary.hidden=!enabled;combatMode.hidden=!enabled;toggle.hidden=!enabled;managementToggle.hidden=!enabled;managementPanel.hidden=enabled&&!management;
  if(!enabled){detail.hidden=false;root.hidden=true;return;}
  detail.hidden=!expanded;
  progressionPanel.dataset.objective=String(!!s.contentProgression?.objective);
  if(!expanded)text(toggle,s.expedition?.merchant?.inRange?'Merchant':'Run details');
  text(by('hud-run-stats'),'XP '+s.xp+' · Defeated '+s.kills+' · '+Math.floor(s.tick/60)+'s'+(s.weaponChain?' · '+({Impact:'Impact — 3 attacks. Counters count twice.',Flurry:'Flurry — 4 attacks, under 2s apart. Switch targets freely.',Hunt:'Hunt — hit the same target twice.'}[s.weaponChain.style])+' Manual Brace primes a counter.':''));
  const x=s.idle;
  text(by('quick-stage'),'Stage '+(x.farmStage??x.stage)+(x.farmStage?' / '+x.stage:' / '+x.maxStage));
  text(by('quick-gold'),x.gold.toLocaleString()+' G');text(by('quick-sp'),x.availablePoints+' SP');
  text(by('quick-mode'),x.adaptiveUntil?'Recovering':x.push?'Auto-push':'Farming');
  text(by('quick-level'),'Lv '+x.level);text(by('quick-gear'),(x.loot?.items.filter(i=>i.equipped).length??0)+'/7 gear');
  const gauge=by('stage-gauge'),stageProgress=by('stage-progress');gauge.hidden=x.farmStage!=null;
  stageProgress.max=Math.max(1,x.quota??1);stageProgress.value=Math.min(stageProgress.max,x.progress??0);
  text(by('stage-progress-label'),x.bossDue?'Boss gate':stageProgress.value+'/'+stageProgress.max+' kills');
  cast.setAttribute('aria-pressed',String(x.autoCast));cast.disabled=!!s.paused;
  text(cast,x.autoCast?'Auto cast':'Manual cast');
  const c=s.timedCounter,remaining=c?.ready?Math.max(0,Math.ceil((c.until-s.tick)/6)/10):0;
  counter.dataset.state=c?.ready?'ready':c?.landed?'landed':c?.guarding?'guarding':'idle';
  const chain=s.weaponChain;
  const prompt=chain?(chain.bonus?chain.style+' +'+chain.bonus:chain.style+' '+chain.count+'/'+chain.goal+(chain.count?' · '+(Math.ceil((chain.until-s.tick)/6)/10).toFixed(1)+'s':'')):'Brace to counter';
  text(counter,c?.ready?'Counter ready · '+remaining.toFixed(1)+'s':c?.landed?'Counter landed':c?.guarding?'Brace active':prompt);
  const b=bossPresentation(s);root.hidden=!b;if(!b)return;
  root.dataset.warning=String(!!b.warning);root.dataset.style=b.style;root.dataset.exposed=String(b.exposed);
  text(by('boss-name'),b.name+' · Phase '+b.phase+'/3');text(by('boss-hp-label'),b.hp+' / '+b.maxHp);
  const hp=by('boss-hp'),poise=by('boss-poise');hp.max=b.maxHp;hp.value=b.hp;poise.max=b.threshold;poise.value=b.poise;
  text(by('boss-poise-label'),b.dodgeGain?'DODGE +'+b.dodgeGain:b.exposed?'EXPOSED':b.pending?'BREAK READY':b.poise+'/'+b.threshold);
  text(by('boss-instruction'),b.instruction);
 }
 return {update,reset(){setExpanded(false);setManagement(false);root.hidden=summary.hidden=combatMode.hidden=true;detail.hidden=false;managementPanel.hidden=false;}};
}
export function createCombatIdentityMarkers(T,scene){
 const group=new T.Group();group.name='G37 pooled identity badges';scene.add(group);
 const cone=new T.ConeGeometry(1,1,4),box=new T.BoxGeometry(1,1,1),orb=new T.OctahedronGeometry(1),ring=new T.TorusGeometry(1,.14,8,24),crest=new T.CylinderGeometry(.55,1,1,5);
 const auraGeo=new T.RingGeometry(.76,1,36);
 const auraMat=new T.MeshBasicMaterial({color:0xf2db91,transparent:true,opacity:.68,depthWrite:false,side:T.DoubleSide});
 const bossAura=new T.Mesh(auraGeo,auraMat);bossAura.name='g44-boss-aura';bossAura.rotation.x=-Math.PI/2;bossAura.visible=false;group.add(bossAura);
 const slots=Array.from({length:8},()=>{
  const node=new T.Group(),mat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.88,depthWrite:false});
  const shapes=[cone,box,orb,ring,crest].map(g=>{const m=new T.Mesh(g,mat);m.visible=false;node.add(m);return m;});
  group.add(node);node.visible=false;return {node,mat,shapes};
 });
 function update(s){
  group.visible=!!s?.idle?.endless&&s.status==='running';if(!group.visible)return;
  const actors=s.creatures.filter(a=>a.state==='active'&&(a.g21Variant||s.bossMechanics?.some(b=>b.actorId===a.id)));
  let activeBoss=null,bossActor=null;
  slots.forEach(({node,mat,shapes},i)=>{
   const a=actors[i];node.visible=!!a;if(!a)return;
   const b=s.bossMechanics?.find(b=>b.actorId===a.id),kind=b?.style??a.g21Variant;
   if(b&&!activeBoss){activeBoss=b;bossActor=a;}
   const index=b?({bulwark:1,ravager:0,hexlord:2,dreadknight:3,guardian:4}[b.style]??3):kind==='stalker'?0:kind==='ironbound'?1:2;
   shapes.forEach((m,j)=>m.visible=j===index);const m=shapes[index],size=b?5:2.8;
   node.position.set(a.position.x,b?32:18,a.position.y);m.scale.setScalar(size);m.rotation.set(index===3?Math.PI/2:0,index===1?Math.PI/4:0,0);if(b?.enraged)m.scale.multiplyScalar(1.18);
   mat.color.setHex(b?.exposed?0x9af1cc:palette[kind]??0xffffff);
  });
  bossAura.visible=!!activeBoss&&!!bossActor;
  if(bossAura.visible){
   const pulse=.5+.5*Math.sin((s.tick??0)*.12);
   const radius=(bossActor.radius??14)+9+(activeBoss.enraged?3.5*pulse:1.5*pulse);
   bossAura.position.set(bossActor.position.x,.36,bossActor.position.y);
   bossAura.scale.setScalar(radius);
   auraMat.color.setHex(activeBoss.exposed?0x8effd4:activeBoss.enraged?0xff5a3d:palette[activeBoss.style]??0xf2db91);
   auraMat.opacity=activeBoss.exposed?.82:activeBoss.enraged?.58+.25*pulse:.48+.15*pulse;
  }
 }
 return {update,dispose(){scene.remove(group);auraMat.dispose();auraGeo.dispose();for(const {mat} of slots)mat.dispose();for(const g of [cone,box,orb,ring,crest])g.dispose();}};
}
