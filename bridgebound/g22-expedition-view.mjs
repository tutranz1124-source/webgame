// G22 bounded visual layer. All purchases and damage are authoritative core commands/receipts.
const colors={gate:0xb0aa94,forge:0xe78b42,sanctum:0xb095ff,breach:0xe26666};
const modColors={frenzied:0xff704d,armored:0x9ebbc9,champion:0xffd45d};
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
export function createG22View(document,purchase){
 const by=id=>document.getElementById(id),root=by('g22-panel'),stock=by('g22-stock');
 let current=null;
 const buttons=Array.from({length:3},()=>{const b=document.createElement('button');b.type='button';b.hidden=true;stock.append(b);return b;});
 for(const b of buttons)b.onclick=()=>{if(current?.merchant?.inRange&&b.dataset.item)purchase(current.merchant.sequence,b.dataset.item);};
 return {update(s,interactive){
  const x=s?.expedition;current=x??null;root.hidden=!x||s.status!=='running';if(root.hidden)return;
  text(by('g22-region'),x.region.name);
  text(by('g22-coins'),x.coins+' coins · Champions defeated '+x.championKills+(x.purchases.length?' · '+x.purchases.map(p=>p.name+' '+p.rank).join(' · '):''));
  const m=x.merchant,p=s.player.position;
  const distance=m?Math.round(Math.hypot(m.position.x-p.x,m.position.y-p.y)):0;
  const heading=m?(m.position.x<p.x?'W':'E')+(m.position.y<p.y?'N':'S'):'';
  text(by('g22-merchant'),x.vent?'DODGE — vent erupts in '+Math.max(0,(x.vent.releaseTick-s.tick)/60).toFixed(1)+'s'+(m?' · Trader active':''):m?(m.inRange?'Trader in reach':'Trader '+heading+' '+distance+'u')+' · '+Math.max(0,Math.ceil((m.expiresTick-s.tick)/60))+'s':x.region.description);
  for(let i=0;i<buttons.length;i++){
   const b=buttons[i],item=m?.options[i];b.hidden=!item;b.disabled=!interactive||!m?.inRange||!item?.affordable;
   if(item){b.dataset.item=item.id;text(b,item.name+' · '+item.cost+' coins — '+item.description);}else delete b.dataset.item;
  }
 },reset(){current=null;root.hidden=true;}};
}
export function createG22Markers(T,scene){
 const group=new T.Group();group.name='G22 expedition scenery and markers';scene.add(group);
 const ringGeo=new T.RingGeometry(.80,1,40),discGeo=new T.CircleGeometry(1,40),boxGeo=new T.BoxGeometry(1,1,1),coneGeo=new T.ConeGeometry(1,1,5);
 const mats=[],mesh=(geometry,color,opacity=1)=>{
  const material=new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide});
  mats.push(material);const o=new T.Mesh(geometry,material);group.add(o);o.visible=false;return o;
 };
 const traderRing=mesh(ringGeo,0x79e4b3,.85),ventRing=mesh(ringGeo,0xff7650,.9),ventDisc=mesh(discGeo,0xe46a43,.22);
 for(const m of [traderRing,ventRing,ventDisc])m.rotation.x=-Math.PI/2;
 const stand=mesh(boxGeo,0x79e4b3),roof=mesh(coneGeo,0x257959);
 const pillars=Array.from({length:4},()=>mesh(boxGeo,colors.gate,.75));
 const modifiers=Array.from({length:8},()=>{const o=mesh(coneGeo,0xff704d);return o;});
 function update(s){
  const x=s?.expedition;group.visible=!!x&&s.status==='running';if(!group.visible)return;
  const color=colors[x.region.id]??colors.gate,b=s.bounds;
  for(let i=0;i<pillars.length;i++){
   const o=pillars[i];o.visible=true;o.material.color.setHex(color);
   o.position.set(b.minX+(b.maxX-b.minX)*(i%2?.82:.18),4,b.minZ+(b.maxZ-b.minZ)*(i<2?.04:.96));o.scale.set(7,8,5);
  }
  const m=x.merchant;
  traderRing.visible=stand.visible=roof.visible=!!m;
  if(m){traderRing.position.set(m.position.x,.38,m.position.y);traderRing.scale.setScalar(38);stand.position.set(m.position.x,3,m.position.y);stand.scale.set(12,6,10);roof.position.set(m.position.x,10,m.position.y);roof.scale.set(10,7,10);}
  const v=x.vent;ventRing.visible=ventDisc.visible=!!v;
  if(v){const radius=v.radius+12;for(const o of [ventRing,ventDisc]){o.position.set(v.position.x,.48,v.position.y);o.scale.setScalar(radius);o.material.color.setHex(color);}ventDisc.material.opacity=.16+.25*Math.max(0,1-(v.releaseTick-s.tick)/90);}
  const active=s.creatures.filter(a=>a.state==='active'&&a.g22Modifier);
  modifiers.forEach((o,i)=>{const a=active[i];o.visible=!!a;if(a){o.position.set(a.position.x,a.species==='stoneback'?30:16,a.position.y);o.material.color.setHex(modColors[a.g22Modifier]);o.scale.set(a.g22Modifier==='champion'?5:3.2,5,3.2);}});
 }
 return {update,dispose(){scene.remove(group);for(const g of [ringGeo,discGeo,boxGeo,coneGeo])g.dispose();for(const m of mats)m.dispose();}};
}
