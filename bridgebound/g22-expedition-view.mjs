// G22/G44/G52 bounded visual layer. All purchases and damage are authoritative core commands/receipts.
const colors={gate:0xb0aa94,forge:0xe78b42,sanctum:0xb095ff,breach:0xe26666};
const bgTints={gate:0x12161e,forge:0x1b1414,sanctum:0x151320,breach:0x1c1216};
const moteColors={gate:0xf2d194,forge:0xff8f42,sanctum:0xc59aff,breach:0xff5e5e};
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
 const prevBg=scene.background,regionBg=new T.Color();
 const ringGeo=new T.RingGeometry(.80,1,40),discGeo=new T.CircleGeometry(1,40),boxGeo=new T.BoxGeometry(1,1,1),coneGeo=new T.ConeGeometry(1,1,5);
 const pillarGeo=new T.CylinderGeometry(.38,.52,1,6),gemGeo=new T.OctahedronGeometry(.55,0),brazierGeo=new T.CylinderGeometry(2.6,1.6,4.2,6),emberGeo=new T.OctahedronGeometry(1.75,0),moteGeo=new T.OctahedronGeometry(.85,0);
 const geos=[ringGeo,discGeo,boxGeo,coneGeo,pillarGeo,gemGeo,brazierGeo,emberGeo,moteGeo];
 const mats=[],ownMat=m=>(mats.push(m),m);
 const mesh=(geometry,material)=>{const o=new T.Mesh(geometry,material);group.add(o);o.visible=false;return o;};
 const basic=(geometry,color,opacity=1)=>mesh(geometry,ownMat(new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide})));
 const stoneMat=ownMat(new T.MeshPhysicalMaterial({color:0x4b515c,roughness:.78,metalness:.14,flatShading:true}));
 const brassMat=ownMat(new T.MeshPhysicalMaterial({color:0xa87c45,roughness:.38,metalness:.72,clearcoat:.22}));
 const ironMat=ownMat(new T.MeshPhysicalMaterial({color:0x2c323b,roughness:.48,metalness:.74,clearcoat:.18,flatShading:true}));
 const timberMat=ownMat(new T.MeshPhysicalMaterial({color:0x5e4230,roughness:.82,metalness:.06}));
 const awningMat=ownMat(new T.MeshPhysicalMaterial({color:0x236f54,roughness:.84,sheen:.35,sheenRoughness:.7,sheenColor:new T.Color(0x6bd4a9)}));
 const lanternMat=ownMat(new T.MeshStandardMaterial({color:0xffe6a6,emissive:new T.Color(0xffb84d),emissiveIntensity:1.15,roughness:.3}));
 const emberMat=ownMat(new T.MeshStandardMaterial({color:0xffb259,emissive:new T.Color(0xff6b26),emissiveIntensity:1.1,roughness:.32}));
 const moteMat=ownMat(new T.MeshBasicMaterial({color:moteColors.gate,transparent:true,opacity:.62,depthWrite:false}));
 const runeMat=ownMat(new T.MeshStandardMaterial({color:colors.gate,emissive:new T.Color(colors.gate),emissiveIntensity:.75,roughness:.28,metalness:.2}));
 const traderRing=basic(ringGeo,0x79e4b3,.85),ventRing=basic(ringGeo,0xff7650,.9),ventDisc=basic(discGeo,0xe46a43,.22);
 for(const m of [traderRing,ventRing,ventDisc])m.rotation.x=-Math.PI/2;
 const stand=mesh(boxGeo,timberMat),trim=mesh(boxGeo,brassMat),roof=mesh(coneGeo,awningMat),lantern=mesh(gemGeo,lanternMat);
 const pillars=Array.from({length:4},()=>({base:mesh(boxGeo,brassMat),shaft:mesh(pillarGeo,stoneMat),gem:mesh(gemGeo,runeMat)}));
 const braziers=new T.InstancedMesh(brazierGeo,ironMat,6),embers=new T.InstancedMesh(emberGeo,emberMat,6);
 braziers.name='g44-bridge-braziers';embers.name='g44-bridge-embers';
 braziers.visible=embers.visible=false;group.add(braziers,embers);
 // G52 living bridge: 24 pooled ambient rising ember/rune motes reacting to region, Boss & Fever.
 const moteCount=24,motes=new T.InstancedMesh(moteGeo,moteMat,moteCount);
 motes.name='g52-ambient-motes';motes.visible=false;group.add(motes);
 const temp=new T.Object3D();
 const modifiers=Array.from({length:8},()=>mesh(coneGeo,ownMat(new T.MeshStandardMaterial({color:0xff704d,emissive:new T.Color(0xff704d),emissiveIntensity:.45,roughness:.4}))));
 let lastRegion=null;
 function update(s){
  const x=s?.expedition;group.visible=!!x&&s.status==='running';if(!group.visible)return;
  const tick=s.tick??0,color=colors[x.region.id]??colors.gate,b=s.bounds,pulse=.5+.5*Math.sin(tick*.08);
  const activeBoss=s.bossMechanics?.find(bm=>s.creatures?.some(a=>a.id===bm.actorId&&a.state==='active'))??null;
  const inFever=!!s.weaponChain?.fever;
  if(x.region.id!==lastRegion){
   lastRegion=x.region.id;runeMat.color.setHex(color);runeMat.emissive.setHex(color);
   if(prevBg?.isColor){regionBg.setHex(bgTints[x.region.id]??bgTints.gate);scene.background=regionBg;}
  }
  const emberHex=activeBoss?.exposed?0x66f5c4:activeBoss?.enraged?0xff3b2f:inFever?0xff7a33:x.region.id==='sanctum'?0x9c6bff:x.region.id==='breach'?0xff4040:0xff6b26;
  emberMat.emissive.setHex(emberHex);
  runeMat.emissiveIntensity=.65+.35*pulse+(activeBoss?.35:0);
  emberMat.emissiveIntensity=(activeBoss?.enraged||inFever?1.65:.9)+.45*pulse;
  for(let i=0;i<pillars.length;i++){
   const o=pillars[i],px=b.minX+(b.maxX-b.minX)*(i%2?.82:.18),pz=b.minZ+(b.maxZ-b.minZ)*(i<2?.04:.96);
   o.base.visible=o.shaft.visible=o.gem.visible=true;
   o.base.position.set(px,1.1,pz);o.base.scale.set(8.2,2.2,6.4);
   o.shaft.position.set(px,6.4,pz);o.shaft.scale.set(6.4,8.8,6.4);
   o.gem.position.set(px,12.8+.6*pulse,pz);o.gem.scale.setScalar(activeBoss?3.1:2.6);o.gem.rotation.y=tick*(activeBoss?.05:.02)+i;
  }
  braziers.visible=embers.visible=true;
  const flare=activeBoss?.enraged||inFever?1.32:activeBoss?1.14:1;
  let idx=0;
  for(const side of [-1,1])for(const frac of [.2,.5,.8]){
   const bx=b.minX+(b.maxX-b.minX)*frac,bz=side<0?b.minZ-8:b.maxZ+8;
   temp.position.set(bx,2.1,bz);temp.rotation.set(0,0,0);temp.scale.set(1,1,1);temp.updateMatrix();braziers.setMatrixAt(idx,temp.matrix);
   temp.position.set(bx,5.1+.35*pulse,bz);temp.rotation.set(0,tick*.03+idx,0);temp.scale.setScalar((.92+.18*pulse)*flare);temp.updateMatrix();embers.setMatrixAt(idx,temp.matrix);
   idx++;
  }
  braziers.instanceMatrix.needsUpdate=embers.instanceMatrix.needsUpdate=true;
  // Floating ambient bridge motes surging upward during Fever or Boss fights.
  motes.visible=true;
  moteMat.color.setHex(inFever?0xff9c4a:activeBoss?.exposed?0x88f5cf:activeBoss?.enraged?0xff5440:moteColors[x.region.id]??moteColors.gate);
  moteMat.opacity=inFever||activeBoss?.78:.5;
  const speed=inFever||activeBoss?.018:.007,spanX=b.maxX-b.minX,spanZ=b.maxZ-b.minZ;
  for(let i=0;i<moteCount;i++){
   const phase=(tick*speed+i/moteCount)%1;
   const mx=b.minX+((i*97)%100)/100*spanX+Math.sin(tick*.03+i)*8;
   const mz=b.minZ+((i*53)%100)/100*spanZ+Math.cos(tick*.025+i*1.7)*6;
   const my=2+phase*(inFever||activeBoss?54:38);
   const sc=(.55+.55*Math.sin(phase*Math.PI))*(inFever?1.35:1);
   temp.position.set(mx,my,mz);temp.rotation.set(tick*.04+i,tick*.06+i,0);temp.scale.setScalar(sc);temp.updateMatrix();
   motes.setMatrixAt(i,temp.matrix);
  }
  motes.instanceMatrix.needsUpdate=true;
  const m=x.merchant;
  traderRing.visible=stand.visible=trim.visible=roof.visible=lantern.visible=!!m;
  if(m){
   traderRing.position.set(m.position.x,.38,m.position.y);traderRing.scale.setScalar(38);
   stand.position.set(m.position.x,3,m.position.y);stand.scale.set(12,6,10);
   trim.position.set(m.position.x,6.2,m.position.y);trim.scale.set(13.2,.8,11.2);
   roof.position.set(m.position.x,10.2,m.position.y);roof.scale.set(10.5,7.2,10.5);
   lantern.position.set(m.position.x+5.5,7.6,m.position.y+4.6);lantern.scale.setScalar(1.9);
  }
  const v=x.vent;ventRing.visible=ventDisc.visible=!!v;
  if(v){const radius=v.radius+12;for(const o of [ventRing,ventDisc]){o.position.set(v.position.x,.48,v.position.y);o.scale.setScalar(radius);o.material.color.setHex(color);}ventDisc.material.opacity=.16+.25*Math.max(0,1-(v.releaseTick-tick)/90);}
  const active=s.creatures.filter(a=>a.state==='active'&&a.g22Modifier);
  modifiers.forEach((o,i)=>{const a=active[i];o.visible=!!a;if(a){const c=modColors[a.g22Modifier];o.position.set(a.position.x,a.species==='stoneback'?30:16,a.position.y);o.material.color.setHex(c);o.material.emissive.setHex(c);o.scale.set(a.g22Modifier==='champion'?5:3.2,5,3.2);}});
 }
 return {update,dispose(){scene.remove(group);scene.background=prevBg;braziers.dispose();embers.dispose();motes.dispose();for(const g of geos)g.dispose();for(const m of mats)m.dispose();}};
}
