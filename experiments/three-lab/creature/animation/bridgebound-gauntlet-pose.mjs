// G15B01: isolated War Gauntlet choreography. No core, receipt, clock, root or mesh writes.
export function sampleGauntletPose(input={}) {
  // Presentation-local phase labels, NOT the gameplay event schema.
  // Right/+X, left/-X, up/+Y, forward/+Z; wrists relative to shoulders,
  // normalized by actual total arm length. Feet and actor root are untouched.
  const {phase='guard',progress=0,hand='right',reduced=false,terminal=false,variant='standard'}=input;
  if (!['standard','followup'].includes(variant) || !['guard','windup','contact','follow-through','recovery'].includes(phase) ||
      !['right','left'].includes(hand) || !Number.isFinite(progress) || progress<0 || progress>1)
    throw new RangeError('Invalid Gauntlet pose sample');
  if(terminal) return null; // Death owner supplies entire pose.
  const keys=[
    {strike:[-.12,-.28,.52],guard:[-.12,-.28,.52],body:[.045,0,0,-.45]},
    {strike:[.16,-.26,.27],guard:[.20,-.20,.58],body:[-.055,.13,-.045,-.95]},
    {strike:[-.19,-.08,.89],guard:[.17,-.22,.49],body:[.12,-.19,.045,-.65]},
    {strike:[-.30,-.25,.66],guard:[.12,-.22,.52],body:[.075,-.12,.06,-.8]},
  ];
  const edge={guard:[0,0],windup:[0,1],contact:[1,2],'follow-through':[2,3],recovery:[3,0]}[phase];
  // The earned opposite-hand follow-up uses a late acceleration and
  // quicker recoil. Sample the same authored path with a different rhythm;
  // do not shift contact, alter endpoint geometry or imply greater damage.
  const p=variant==='followup'?(phase==='windup'?Math.pow(progress,.8):
    phase==='contact'?Math.pow(progress,1.65):
    phase==='follow-through'?Math.pow(progress,.72):progress):progress;
  const u=p*p*(3-2*p);
  const mix=(a,b)=>a.map((v,i)=>v+(b[i]-v)*u);
  const a=keys[edge[0]],b=keys[edge[1]];
  const s=mix(a.strike,b.strike),g=mix(a.guard,b.guard),v=mix(a.body,b.body);
  const right=hand==='right',sign=right?1:-1;
  // Guard endpoint is authored for the opposite arm, not the striking arm.
  const wrists=right?[s,[-g[0],g[1],g[2]]]:[[g[0],g[1],g[2]],[-s[0],s[1],s[2]]];
  // Guard must not change merely because the next strike uses another hand.
  if(phase==='guard'||(phase==='windup'&&progress===0)||(phase==='recovery'&&progress===1)){
    wrists[0]=[-.12,-.28,.52];wrists[1]=[.12,-.28,.52];
  }
  // For continuity the off-hand guard is inward-facing at the neutral key.
  // Reduced motion retains legible wrists, while lowering body accent.
  const gain=reduced?.35:1;
  return {wrists, pitch:v[0]*gain,yaw:v[1]*sign*gain,roll:v[2]*sign*gain,bodyY:v[3]*gain};
}
