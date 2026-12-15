// G37–39 visual-only overlays. Bounded instanced meshes; no combat authority.
const RARITY=[0xa2a8b0,0x74ce9b,0x75b7ff,0xbc8cf2,0xffd171,0xff657d];
const EVO={titanBrawler:0xffdf91,flameMonk:0xff6327,counterGuardian:0xe9c974,bladeDancer:0x9de9ff,stormAssassin:0x7eacff,bloodSwordsman:0xe44567,apexPredator:0xff9a48,venomReaper:0x92e868,shadowBeast:0xad82f1};
const REGION={gate:0x909795,forge:0xe48743,sanctum:0xa78af6,breach:0xe26666};
const MAX_ACTORS=8;
export function visualArchetype(a){
 return a.guardian?'guardian':a.species==='stoneback'?'champion':a.g21Variant??'crawler';
}
export function createIdentityMarkers(T,scene,{reduced=false}={}){
 const group=new T.Group();group.name='G37 bounded identity';scene.add(group);
 const temp=new T.Object3D(),color=new T.Color(),batches={};
 function batch(id,geometry,cap,opacity=1){
  const mat=new T.MeshBasicMaterial({color:0xffffff,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide});
  mat.forceSinglePass=true;
  const mesh=new T.InstancedMesh(geometry,mat,cap);mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(mesh);
  return batches[id]={mesh,geometry,mat,cap,count:0};
 }
 batch('spike',new T.ConeGeometry(1,1,4),MAX_ACTORS*3+2);
 batch('plate',new T.BoxGeometry(1,1,1),MAX_ACTORS*3+14);
 batch('gem',new T.OctahedronGeometry(1,0),MAX_ACTORS*2+10);
 batch('ring',new T.RingGeometry(.85,1,32),MAX_ACTORS+12,.64);
 let disposed=false,lastRun=null,lastTick=-1,lastVisible=false;
 function put(id,x,y,z,sx,sy,sz,hex,rx=0,ry=0,rz=0){
  const b=batches[id];if(b.count>=b.cap)return;
  temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz);temp.scale.set(sx,sy,sz);temp.updateMatrix();b.mesh.setMatrixAt(b.count,temp.matrix);
  color.setHex(hex);b.mesh.setColorAt(b.count,color);b.count++;
 }
 function flush(){for(const b of Object.values(batches)){b.mesh.count=b.count;b.mesh.visible=b.count>0;if(b.count){b.mesh.instanceMatrix.clearUpdateRanges();b.mesh.instanceMatrix.addUpdateRange(0,b.count*16);b.mesh.instanceMatrix.needsUpdate=true;if(b.mesh.instanceColor){b.mesh.instanceColor.clearUpdateRanges();b.mesh.instanceColor.addUpdateRange(0,b.count*3);b.mesh.instanceColor.needsUpdate=true;}}}}
 function update(s,enabled=true){
  if(disposed)return;const visible=enabled&&!!s?.idle?.endless&&s.status==='running';
  if(lastRun===s?.runId&&lastTick===s?.tick&&lastVisible===visible)return;
  lastRun=s?.runId;lastTick=s?.tick;lastVisible=visible;
  for(const b of Object.values(batches))b.count=0;group.visible=visible;if(!visible){flush();return;}
  const p=s.player.position,t=s.tick,anim=reduced?0:t/60;
  // Distinct silhouettes above the existing rig, never new collision objects.
  for(const a of s.creatures.filter(a=>a.state==='active').slice(0,MAX_ACTORS)){
   const {x,y:z}=a.position,k=visualArchetype(a),radius=a.radius??10;
   if(k==='stalker'){for(const d of [-1,1])put('spike',x+d*radius*.45,12,z,2.8,10,2.8,0x73d9e6,0,0,d*.3);}
   if(k==='ironbound'){for(const d of [-1,1])put('plate',x+d*radius*.62,7,z,3,8,9,0xc2ad77,0,0,d*.12);}
   if(k==='hexcaster'){put('gem',x,17+(reduced?0:Math.sin(anim*3)*1.2),z,3,4,3,0xc28aff,0,anim,0);put('ring',x,.65,z,radius+6,radius+6,1,0xc28aff,-Math.PI/2);}
   if(k==='champion'||k==='guardian'){const h=k==='guardian'?28:24;for(const d of [-1,1])put('spike',x+d*radius*.56,h,z,4,10,4,k==='guardian'?0xff8a64:0xffd171,0,0,d*.3);if(k==='guardian')put('gem',x,h+8,z,4,5,4,0xffdf91,0,anim,0);}
   if(a.g22Modifier==='armored')put('plate',x,2,z,7,2,7,0x90adc1);
  }
  const evolution=s.contentProgression?.evolution?.id,hex=EVO[evolution];
  if(hex){
   put('ring',p.x,.55,p.y,17,17,1,hex,-Math.PI/2);
   for(const d of [-1,1]){
    const angle=anim*.8+d*Math.PI/2;
    const x=p.x+Math.cos(angle)*15,z=p.y+Math.sin(angle)*15;
    if(s.weaponId==='warGauntlets')put('plate',x,8,z,4,5,4,hex,0,angle,0);
    else if(s.weaponId==='dualBlades')put('gem',x,9,z,1.5,6,1.5,hex,0,angle,d*.45);
    else put('spike',x,7,z,2.5,7,2.5,hex,0,angle,d*.45);
   }
  }
  const loot=s.idle.loot,items=loot?.items??[];
  // Equipped rarity markers form a compact seven-position orbit; no item
  // appearance on unequipped drops and no per-frame geometry allocation.
  for(let i=0;i<(loot?.slots.length??0);i++){
   const slot=loot.slots[i],item=items.find(q=>q.id===slot.id);if(!item)continue;
   const angle=i*Math.PI*2/7+anim*.25,rad=21;
   put('gem',p.x+Math.cos(angle)*rad,2.8,p.y+Math.sin(angle)*rad,1.4,2,1.4,RARITY[item.rarity]??RARITY[0],0,angle,0);
  }
  if(s.ultimate?.primedUntil>t){
   const pulse=reduced?1:1+.06*Math.sin(anim*8);
   put('ring',p.x,.72,p.y,26*pulse,26*pulse,1,hex??0xffdf91,-Math.PI/2);
   put('ring',p.x,.74,p.y,31*pulse,31*pulse,1,0xffefab,-Math.PI/2);
  }
  const b=s.bounds,region=s.expedition?.region?.id;
  if(b&&region){const c=REGION[region]??REGION.gate;for(let i=0;i<6;i++){
   const x=b.minX+(b.maxX-b.minX)*(.12+.15*i);
   for(const z of [b.minZ+3,b.maxZ-3])put('plate',x,1.5,z,9,3,4,c);
  }}
  flush();
 }
 return {update,diagnostics:()=>({counts:Object.fromEntries(Object.entries(batches).map(([id,b])=>[id,b.count])),capacity:Object.fromEntries(Object.entries(batches).map(([id,b])=>[id,b.cap])),visible:group.visible}),dispose(){if(disposed)return;disposed=true;scene.remove(group);for(const b of Object.values(batches)){b.geometry.dispose();b.mat.dispose();b.mesh.dispose();}group.clear();}};
}
export function createIdentityHud(document){
 const by=id=>document.getElementById(id),root=by('identity-hud'),bar=by('identity-boss-hp'),boss=by('identity-boss'),shell=root.closest('main'),hud=root.closest('.combat-hud'),controls=shell.querySelector('.controls');
 const layout=()=>{if(shell.dataset.identity!=='true')return;const bottom=hud.offsetTop+hud.offsetHeight+6;const controlsBottom=bottom+controls.offsetHeight+6;const a=bottom+'px',b=controlsBottom+'px';if(shell.style.getPropertyValue('--identity-controls-top')!==a)shell.style.setProperty('--identity-controls-top',a);if(shell.style.getPropertyValue('--identity-panel-top')!==b)shell.style.setProperty('--identity-panel-top',b);};
 const observer=new ResizeObserver(layout);observer.observe(hud);observer.observe(controls);
 const set=(e,v)=>{if(e.textContent!==v)e.textContent=v;};
 return {dispose(){observer.disconnect();},update(s,enabled){
  root.hidden=!enabled||!s?.idle?.endless||s.status!=='running';if(root.hidden)return;
  const i=s.idle,actual=i.farmStage??i.stage;
  set(by('identity-stage'),i.farmStage?'FARM '+actual+' · FRONTIER '+i.stage:'STAGE '+actual+' / '+i.maxStage);
  set(by('identity-resource'),'Lv '+i.level+' · '+i.gold.toLocaleString()+' G · '+i.availablePoints+' SP');
  const prog=by('identity-progress');prog.hidden=i.farmStage!==null&&i.farmStage!==undefined;prog.max=i.quota;prog.value=i.progress;
  set(by('identity-build'),s.contentProgression?.evolution?.name??({warGauntlets:'War Gauntlets',dualBlades:'Dual Blades',claws:'Claws'}[s.weaponId]??s.weaponId));
  set(by('identity-mode'),i.adaptiveUntil?'RECOVERING':i.push?'AUTO PUSH':'FARMING');
  const a=s.creatures.find(x=>x.state==='active'&&x.idleBoss);
  boss.hidden=!a;if(a){set(by('identity-boss-name'),a.guardian?'Guardian · Stage '+a.idleStage:'Champion · Stage '+a.idleStage);bar.max=a.maxHp;bar.value=a.hp;set(by('identity-boss-label'),a.hp+' / '+a.maxHp+' HP'+(a.guardian&&a.hp*2<=a.maxHp?' · Phase II':''));}
 }};
}
