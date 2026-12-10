// G03.B4 — dynamic player attack presentation. Uses existing read-only weapon envelopes.
// No cooldown, movement, hit, projectile or progression mutation.
export function playerAttackPose(progression={},cues={},heading=0,reduced=false,defeated=false,fusion=null){
 const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:0));
 const rank=k=>clamp(progression[k],0,5);
 const active=!reduced&&!defeated;
 const envelope=(enabled,k)=>active&&enabled?clamp(cues[k]):0;
 const neural=!!fusion&&rank('neural')>0,kinetic=!!fusion&&rank('kinetic')>0,fortress=!!fusion&&rank('fortress')>0;
 const acid=rank('acid')>0,shock=!acid&&rank('shock')>0,slobber=!acid&&rank('slobber')>0;
 const handshake=!shock&&!slobber&&rank('handshake')>0,spit=!neural&&!acid&&!slobber&&rank('spit')>0,slap=handshake||slobber||rank('slappy')>0;
 // The accepted fusion consumes both source weapons; stale source fields cannot double the pose.
 const bubble=!fortress&&!acid&&!shock&&rank('bubble')>0,wiring=!neural&&!shock&&!handshake&&rank('wiring')>0;
 // G08 receipt response is separate from the G07 continuous attack cues.
 const fc=fusion?.cues??{};
 const f=(enabled,k)=>active&&enabled?clamp(fc[k]):0;
 const sc=envelope(spit,'spitCharge'),sr=neural?f(true,'spitRelease'):envelope(spit,'spitRelease');
 const mc=kinetic?f(true,'slapCharge'):envelope(slap,'slapCharge'),mr=kinetic?f(true,'slapReach'):envelope(slap,'slapReach');
 const guard=f(fortress,'fortressCharge'),burst=f(fortress,'fortressRelease'),absorb=active&&fortress?clamp(fusion.fortressAbsorb):0,pulse=f(fortress,'fortressPulse');
 const bc=envelope(bubble||shock||acid,'bubbleCharge'),br=envelope(bubble||shock||acid,'bubbleRelease');
 const ec=envelope(wiring||handshake,'electricCharge'),er=envelope(wiring||handshake,'electricRelease');
 // Shock is a charged gut discharge, not a second independent wiring attack.
 const shockCharge=shock?bc:0,shockRelease=shock?br:0;
 const slapHeading=kinetic?fc.slapWorldHeading:cues.slapWorldHeading;
 const angle=Number.isFinite(slapHeading)&&Number.isFinite(heading)?slapHeading-heading:0;
 const dx=Math.sin(angle),dz=Math.cos(angle);
 // Additive cosmetic cues, bounded even when multiple weapons trigger together.
 const body={
  y:clamp(-1.5*sc-.8*mc-1.3*bc+.8*br-.4*ec-.65*guard-.65*absorb+.9*burst+.35*pulse,-3,1.5),
  pitch:clamp(-.14*sc+.19*sr-.10*bc+.13*br-.08*ec+.08*er-.06*guard-.08*absorb+.14*burst+.045*pulse,-.32,.32),
  roll:clamp(-.12*mc+.16*mr*dx+.04*er,-.20,.20)
 };
 const core=[1+.08*sc+.09*bc+.04*er+.055*guard+.035*pulse,1+.06*sc-.09*sr+.08*bc-.07*br-.05*guard-.05*absorb,1+.09*sc+.12*sr+.05*bc+.045*burst+.035*pulse];
 const jaw=[1+.10*sc+.28*sr,1+.13*sc+.65*sr,1+.15*sr];
 const gland=slobber?{visible:true,attachment:'dominant-hand',scale:[3.6+.35*rank('slobber')+1.8*mc,3.2+.30*rank('slobber')+1.6*mc,3.8+.30*rank('slobber')+2.2*mr]}:
 {visible:spit,attachment:'body',scale:[5+3.5*sc,5+4*sc-1.2*sr,5+2*sc+5*sr]};
 const gut={visible:bubble||shock||acid,acid,scale:acid?[8+rank('acid')*.35+3*bc,6+rank('acid')*.4+4*bc-2*br,8+rank('acid')*.35+4*br]:[7+4*bc-1.5*br,8+4*bc-2.4*br,7+3*bc+1.5*br]};
 const antenna={visible:wiring||shock||handshake,spread:9+2*ec+4*er,height:45+3*ec-2*er,tipRadius:3+1.4*ec+2*er};
 // Fused socket positioning is exclusively owned by fusionPose; only base tip radius is supplied here.
 const arms=[-1,1].map(side=>{
  const attack=side===1,wind=attack?mc:0,reach=attack?mr:0;
  const start=[side*9,25,1];
  const middle=[side*(23-4*wind)+dx*reach*7,18+8*wind+4*reach,3-7*wind+dz*reach*8];
  const end=[side*(16-4*wind)+dx*reach*22,15+5*wind+6*reach,4-9*wind+dz*reach*22];
  return {start,middle,end,handRadius:4+(attack?(kinetic?rank('kinetic'):handshake?rank('handshake'):slobber?rank('slobber'):rank('slappy'))*1.2:0),tension:Math.max(wind,reach)};
 });
 return {body,core,jaw,gland,gut,antenna,arms,shockCharge,shockRelease};
}
