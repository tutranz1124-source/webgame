// G02.I3G — presentation-only biological fusion. No authoritative state mutations.
// Existing renderer owns geometry, materials and base pose; all coordinates are body-local.
export function fusionPose(previous,input){
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
 const t=Number.isFinite(input.time)?input.time:0;
 const rank=clamp(input.shock,0,5);
 const fused=rank>0;
 const reduced=Boolean(input.reduced);
 const reset=!previous||t<previous.time||input.reset;
 let started=reset||!fused?null:previous.started;
 if(!reset&&fused&&!previous.fused)started=t;
 if(reduced)started=null;
 const u=!fused?0:started===null?1:clamp((t-started)/.72);
 const k=u*u*(3-2*u);
 const pulse=reduced?0:Math.sin(Math.PI*u);
 const mix=(a,b)=>a+(b-a)*k;
 const center=[mix(-10,-7),mix(20,19),mix(-1,7)];
 const charge=reduced?0:clamp(input.charge),release=reduced?0:clamp(input.release);
 const growth=fused?1+k*(.08+.025*rank)+pulse*.10:1;
 const scale=[growth,growth*(1+pulse*.12),growth];
 const tips=[-1,1].map(side=>{
  // The proximal end penetrates the gut mesh rather than hovering above it.
  const start=[mix(side*4,center[0]+side*3),mix(34,center[1]+4),mix(0,center[2])];
  const end=[mix(side*(9+release*4),center[0]+side*(9+charge*2+release*3)),mix(45,center[1]+10+charge*2),mix(0,center[2]+3)];
  return {start,end,width:1.5+k*.25,tipScale:1+k*.12+pulse*.16};
 });
 return {state:{time:t,fused,started},fused,progress:u,center,scale,tips};
}

export function applyFusionPose(actor,pose,bone){
 // Call after the base pose, which refreshes gut scale and antenna transforms every frame.
 if(!actor||actor.kind!=='player')return;
 actor.gut.position.set(...pose.center);
 if(!pose.fused)return;
 actor.gut.scale.x*=pose.scale[0];actor.gut.scale.y*=pose.scale[1];actor.gut.scale.z*=pose.scale[2];
 for(let i=0;i<2;i++){
  const [rod,tip]=actor.antennae[i],p=pose.tips[i];
  rod.visible=tip.visible=true;
  bone(rod,...p.start,...p.end,p.width);
  tip.position.set(...p.end);
  tip.scale.multiplyScalar(p.tipScale);
 }
}
