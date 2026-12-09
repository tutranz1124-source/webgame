// Experimental presentation-only pass over G02.I1. No simulation writes.
export function attackPose(expression,sweep,activity,now,reduced){
  const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
  const charge=clamp(expression.charge),release=clamp(expression.release),hurt=clamp(expression.hurt),melee=clamp(expression.meleeCharge),pulse=clamp(activity);
  const swing=sweep?clamp(1-(now-sweep.born)/.18):0;
  const d=Math.hypot(expression.aimX+.22*expression.aimY,.70*expression.aimY);
  const x=d>1e-6?(expression.aimX+.22*expression.aimY)/d:0,y=d>1e-6?.70*expression.aimY/d:0;
  const stretch=reduced?1:Math.max(.78,Math.min(1.25,1-.16*charge+.22*release*release-.11*hurt-.08*melee+.10*swing+.07*pulse));
  return {stretch,across:1/stretch,angle:d>1e-6?Math.atan2(y,x):0,dx:reduced?0:-x*(4*charge+7*release*release),dy:reduced?0:-y*(4*charge+7*release*release),charge,release,hurt,swing,pulse};
}
export function trailSpan(life,maxLife,speed){return Math.max(0,Math.min(.085,maxLife-life))*Math.max(0,speed);}
export function sweepRibbon(t,born,angle){const u=Math.max(0,Math.min(1,(t-born)/.18)),center=angle+(2*u*u*(3-2*u)-1)*Math.PI/3;return {start:Math.max(angle-Math.PI/3,center-.32),end:Math.min(angle+Math.PI/3,center+.32),alpha:Math.sin(Math.PI*u)*.85};}
export function makeCombatAnimation(html){
 const rep=(a,b)=>{if(!html.includes(a))throw Error('missing '+a.slice(0,100));html=html.replace(a,()=>b);};
 const helpers=[attackPose,trailSpan,sweepRibbon].map(f=>f.toString()).join('\n');
 rep('function frame(now){',helpers+`\nfunction attackTransform(p,x,y,paint){ctx.save();ctx.translate(x+p.dx,y+p.dy);ctx.rotate(p.angle);ctx.scale(p.stretch,p.across);ctx.rotate(-p.angle);ctx.translate(-x,-y);try{paint();}finally{ctx.restore();}}
function luminousTrail(s,kind,maxLife){if(reduced.checked)return;const speed=Math.hypot(s.vx,s.vy),span=trailSpan(s.life,maxLife,speed);if(speed<1e-6||span<1)return;const z=flightHeight(kind,s.life,maxLife,s.id,sim.elapsed,false),dx=s.vx/speed*span,dy=s.vy/speed*span;
 const a=liftedVertex(s.x-dx,s.y-dy,z),b=liftedVertex(s.x,s.y,z);ctx.save();const g=ctx.createLinearGradient(a.x,a.y,b.x,b.y);g.addColorStop(0,'#d9edbe00');g.addColorStop(.65,kind==='hostile'?'#f7a07888':'#a7e5bf88');g.addColorStop(1,kind==='hostile'?'#ffddae':'#efffd4');ctx.strokeStyle=g;ctx.lineWidth=kind==='hostile'?5:7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore();}
function swingRibbon(a){if(reduced.checked)return;const r=sweepRibbon(sim.elapsed,a.born,a.angle);ctx.save();ctx.globalAlpha=r.alpha;ctx.strokeStyle='#f7b58a';ctx.lineWidth=11;ctx.lineCap='round';ctx.beginPath();ctx.arc(a.x,a.y,68,r.start,r.end);ctx.stroke();ctx.strokeStyle='#fff0c8';ctx.lineWidth=3;ctx.beginPath();ctx.arc(a.x,a.y,73,r.start,r.end);ctx.stroke();ctx.restore();}
function impactSpark(impact,age){if(reduced.checked)return;const u=Math.min(1,Math.max(0,age));ctx.save();ctx.globalAlpha=(1-u)*.85;upright(impact.x,impact.y,()=>{const x=impact.x,y=impact.y-12,rad=7+u*18;ctx.strokeStyle=impact.hurt?'#ffb3a7':'#fff1be';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,rad,rad*.72,0,0,Math.PI*2);ctx.stroke();for(let i=0;i<5;i++){const a=i*Math.PI*2/5+impact.x*.1;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad);ctx.lineTo(x+Math.cos(a)*(rad+5*(1-u)),y+Math.sin(a)*(rad+5*(1-u)));ctx.stroke();}});ctx.restore();}
function frame(now){`);
 rep('const light=reduced.checked?null:reflectedLight(labProps,sim.position.x,sim.position.y);','const light=reduced.checked?null:reflectedLight(labProps,sim.position.x,sim.position.y),combatPose=attackPose(expression,sim.sweep,Math.max(sim.arc?1-(sim.elapsed-sim.arc.born)/.18:0,...sim.bubbles.map(b=>Math.max(0,1-(BUBBLE_RULES.life-b.life)/.18))),sim.elapsed,reduced.checked);');
 rep('upright(sim.position.x,sim.position.y,()=>draw(image,sim.position.x,sim.position.y+8-h*54/112,w,h));return;','upright(sim.position.x,sim.position.y,()=>attackTransform(combatPose,sim.position.x,sim.position.y+8,()=>draw(image,sim.position.x,sim.position.y+8-h*54/112,w,h)));return;');
 rep('()=>upright(sim.position.x,sim.position.y,()=>{const x=sim.position.x,y=sim.position.y-12;','()=>upright(sim.position.x,sim.position.y,()=>attackTransform(combatPose,sim.position.x,sim.position.y+8,()=>{const x=sim.position.x,y=sim.position.y-12;');
 rep('if(p.depth>=0)drawAttachedOrgan(p,body,x,y); }));','if(p.depth>=0)drawAttachedOrgan(p,body,x,y); })));');
 rep('size*pose.sx,size*pose.sy,pose.tilt);ctx.restore();','size*pose.sx*(1+(reduced.checked?0:flash*.16)),size*pose.sy/(1+(reduced.checked?0:flash*.16)),pose.tilt);ctx.restore();');
 rep('ctx.closePath();ctx.fill();ctx.stroke();}let dropletBudget','ctx.closePath();ctx.fill();ctx.stroke();swingRibbon(a);}let dropletBudget');
 rep("flightSprite(s,'hostile',SHOOTER.shotLife,'hostile',34,24,projectedAngle(s.vx,s.vy));}","luminousTrail(s,'hostile',SHOOTER.shotLife);flightSprite(s,'hostile',SHOOTER.shotLife,'hostile',34,24,projectedAngle(s.vx,s.vy));}");
 rep("if(inView(s.x,s.y,44))flightSprite(s,'spit',1,'goo',18,10,projectedAngle(s.vx,s.vy));","if(inView(s.x,s.y,44)){luminousTrail(s,'spit',1);flightSprite(s,'spit',1,'goo',18,10,projectedAngle(s.vx,s.vy));}");
 rep('else draw(imgs.splat,impact.x,impact.y,size,size);ctx.globalAlpha=1;}','else draw(imgs.splat,impact.x,impact.y,size,size);ctx.globalAlpha=1;impactSpark(impact,age);}');
 rep('G02.I1 · Idle Evolution Arena','G02.I2A · Combat Motion');rep('Mutation Mayhem — Idle Evolution Arena','Mutation Mayhem — Combat Motion');
 return makeCreatureDesign(html);
}

// G02.I2B: shared non-humanoid anatomy. Rendering only.
export function creaturePose(time,id,movement,reduced){
 const t=Number.isFinite(time)?time:0,seed=Number.isFinite(id)?id:0,m=reduced?0:Math.max(0,Math.min(1,Number.isFinite(movement)?movement:0));
 return {stride:Math.sin(t*13+seed*1.71)*m,bob:Math.abs(Math.sin(t*13+seed*1.71))*m*2,breath:reduced?0:Math.sin(t*3.5+seed)*.65};
}
export function paintCreature(ctx,x,y,size,kind,pose,aim,rank,combat,reduced){
 const palette={player:['#adb8a3','#596c60','#26352f'],enemy:['#a0a59b','#555a51','#282d29'],biter:['#c3a28b','#796052','#392e2b'],intern:['#a5b9b9','#576e76','#283b43'],reject:['#baa3ae','#755565','#382a36']}[kind];
 if(!palette||!Number.isFinite(size)||size<=0)return;
 const [hi,mid,lo]=palette,p=rank||{},c=combat||{},dir=aim<-.15?-1:1;
 const charge=reduced?0:(c.charge||0),release=reduced?0:(c.release||0),swing=reduced?0:(c.swing||0),pulse=reduced?0:(c.pulse||0);
 const {stride,bob,breath}=pose,bulk=kind==='reject'?1.22:kind==='biter'?1.1:kind==='intern'?.86:1;
 ctx.save();ctx.translate(x,y);ctx.scale(size/64,size/64);
 try{
 const limb=(ax,ay,bx,by,cx,cy,w,color=mid)=>{
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const [width,stroke] of [[w+2,lo],[w,color],[Math.max(1,w*.22),hi]]){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(bx,by,cx,cy);ctx.stroke();}
 };
 const orb=(ox,oy,rx,ry,a=hi,b=mid,d=lo)=>{
  ctx.save();ctx.translate(ox,oy);ctx.scale(rx,ry);
  if(reduced){ctx.fillStyle=b;}else{const g=ctx.createRadialGradient(-.35,-.48,.07,0,0,1.1);g.addColorStop(0,a);g.addColorStop(.48,b);g.addColorStop(1,d);ctx.fillStyle=g;}
  ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
 };
 const eye=(ox,oy,r)=>{
  orb(ox,oy,r,r*.88,'#ffffe7','#d4d7ae','#756e54');ctx.fillStyle='#202626';ctx.beginPath();ctx.ellipse(ox+dir*r*.24,oy,r*.30,r*.57,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fffde5';ctx.beginPath();ctx.arc(ox+dir*r*.14,oy-r*.2,r*.13,0,Math.PI*2);ctx.fill();
 };
 const maw=(mx,my,rx,ry)=>{
  ctx.save();ctx.translate(mx,my);ctx.scale(rx,ry);ctx.fillStyle='#271d23';ctx.beginPath();ctx.ellipse(0,0,1,1,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ded0ad';for(let i=-2;i<=2;i++){const q=i*.32;ctx.beginPath();ctx.moveTo(q-.12,-.65);ctx.lineTo(q+.13,-.65);ctx.lineTo(q,.05);ctx.closePath();ctx.fill();}ctx.restore();
 };
 const cy=-28-bob,w=14*bulk+(p.health||0)*.7,h=17*bulk+breath,legs=kind==='reject'?6:4;
 for(let i=0;i<legs;i++){
  const side=i%2===0?-1:1,row=Math.floor(i/2),phase=side*(row%2===0?1:-1),foot=side*(16+row*6)+stride*phase*5;
  limb(side*w*.63,cy+7,side*(22+row*3+(p.speed||0)*2),cy+13,foot,-Math.abs(stride*phase)*3,kind==='reject'?5:3.8);
  orb(foot,-1-Math.abs(stride*phase)*3,4.1,2.7);
 }
 if(kind==='intern'||p.wiring||p.shock){for(const side of [-1,1]){const a=side*(8+3*pulse);limb(side*5,cy-9,side*19,cy-25,a,cy-24,3.2,'#789f9e');orb(a,cy-24,4+pulse*2,4+pulse*2,'#e8ffff','#8fd5d2','#395b68');}}
 const hand=kind==='biter'?9:kind==='reject'?11:5+(p.slappy||0)*1.2;
 for(const side of [-1,1]){
  const power=side===dir?Math.max(release,swing):0,reach=side*(20+power*16+(p.slappy||0)*2);
  limb(side*w*.64,cy-2,side*(23+charge*6),cy+5-power*14,reach,cy+10-power*20,side===dir?hand*.78:4.2);
  if(kind==='biter'||kind==='reject'||p.slappy)orb(reach,cy+10-power*20,side===dir?hand:5,side===dir?hand*.68:4);
 }
 if(p.bubble||p.shock){const r=6+(p.bubble||p.shock)*.9+pulse*4;orb(-dir*w*.9,cy+4,r,r*1.1,'#d9f7d9','#7fbdac','#405f5a');}
 orb(0,cy,w,h);orb(-dir*5,cy+7,w*.73,h*.50);
 if(p.health||kind==='reject')for(let i=0;i<3;i++)orb(-dir*w*.65+dir*i*4,cy-10+i*3,3.4,5,'#c7c8b5','#818477',lo);
 const ey=cy-7;
 if(kind==='intern')eye(0,ey+1,10);
 else if(kind==='reject'){eye(-8,ey,5.3);eye(5,ey-4,6.5);eye(10,ey+5,3.8);}
 else{eye(-5,ey-2,kind==='biter'?5:6.2);eye(6,ey+2,4.5);}
 if(kind==='player'&&(p.spit||0)>0){const swell=5+charge*5;orb(dir*11,cy+5,swell,swell*.8,'#d7e6a9','#80985f','#3e5036');}
 maw(dir*(kind==='biter'?4:3),cy+7,kind==='biter'?10:kind==='reject'?11:7+release*4,3+release*5+charge*2);
 if(p.attack)for(let i=0;i<Math.min(3,p.attack);i++)orb(-8+i*7,cy+12,1.8,1.8,'#e5bda6','#b07b73','#634d48');
 }finally{ctx.restore();}
}
export function makeCreatureDesign(html){
 const rep=(a,b)=>{if(!html.includes(a))throw Error('creature anchor missing '+a.slice(0,100));html=html.replace(a,()=>b);};
 rep('function frame(now){',[creaturePose,paintCreature].map(f=>f.toString()).join('\n')+'\nfunction frame(now){');
 const start='queue(sim.position.y,()=>{const layers=mutationLayers(sim.progression)',end='});for(const b of sim.bubbles)';
 const a=html.indexOf(start),b=html.indexOf(end,a);
 if(a<0||b<a)throw Error('creature player anchor missing');
 html=html.slice(0,a)+"queue(sim.position.y,()=>upright(sim.position.x,sim.position.y,()=>attackTransform(combatPose,sim.position.x,sim.position.y+8,()=>paintCreature(ctx,sim.position.x,sim.position.y+8,64,'player',creaturePose(sim.elapsed,0,motion.amount,reduced.checked),expression.aimX+.22*expression.aimY,sim.progression,combatPose,reduced.checked))));"+html.slice(b+3);
 rep("draw(imgs[enemyFrame(elite?'reject':c?'biter':s?'intern':'enemy',elite?.phase||c?.phase||s?.phase||'approach',sim.elapsed,e.id,reduced.checked)],e.x,e.y-7-pose.lift,size*pose.sx*(1+(reduced.checked?0:flash*.16)),size*pose.sy/(1+(reduced.checked?0:flash*.16)),pose.tilt);","ctx.translate(e.x,e.y+8-pose.lift);ctx.rotate(pose.tilt);const squash=1+(reduced.checked?0:flash*.16);ctx.scale(pose.sx*squash,pose.sy/squash);const phase=elite?.phase||c?.phase||s?.phase||'approach',aim=sim.position.x-e.x+.22*(sim.position.y-e.y);paintCreature(ctx,0,0,size,elite?'reject':c?'biter':s?'intern':'enemy',creaturePose(sim.elapsed,e.id,phase==='windup'||phase==='recovery'?0:1,reduced.checked),aim,null,{charge:phase==='windup'?1:0,release:phase==='charge'?1:0,hurt:flash},reduced.checked);");
 rep('G02.I2A · Combat Motion','G02.I2B · Organic Stick Creatures');
 rep('Mutation Mayhem — Combat Motion','Mutation Mayhem — Organic Stick Creatures');
 return html;
}
