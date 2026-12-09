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
 return html;
}
