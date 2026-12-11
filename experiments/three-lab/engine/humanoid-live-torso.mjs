// G14D7: opt-in live C3 torso study; not the upright limb/face rig.
export function humanoidLiveTorsoEnabled(params,g08,torso){
 return g08===true&&params.get('practice')==='1'&&params.get('humanoidLiveTorso')==='1'&&torso?.heroDetail===true&&torso.heroForm==='athletic';
}
