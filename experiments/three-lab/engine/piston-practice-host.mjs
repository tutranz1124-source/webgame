// G14D19: first playable practice weapon; exact A/B/C modules own rules, pose, art.
export function pistonPracticeEnabled(params,{g08,art,director,profile,available}={}){
 return g08===true&&art===true&&director===true&&profile===true&&params.get('practice')==='1'&&params.get('benchmark')!=='1'&&params.get('pistonReview')==='1'&&Array.isArray(available)&&available.includes('pistonFist');
}
export function pistonCoreOptions(enabled,preset){
 return enabled===true&&preset==='piston-fist'?{pistonFist:true,starterWeapon:'pistonFist',selectableStartersOnly:true}:{};
}
// The C6 art scales unit-sphere axes by at most 1.53 (including ribs).
// 1.6 is conservative for the actual authored rank1..5 shape, not a hitbox.
export const PISTON_PROTECTED_RADIUS_FACTOR=1.6;
export function pistonHandClearance({geometry,hand},bodyMatrix,floorBottom){
 if(!geometry?.boundingBox||!hand?.visible||!hand?.rotation||[hand.rotation.x,hand.rotation.y,hand.rotation.z].some(v=>v!==0)||typeof floorBottom!=='function')return false;
 const center=hand.position.toArray(),scale=hand.scale.toArray();
 if(!center.every(Number.isFinite)||!scale.every(v=>Number.isFinite(v)&&v>0))return false;
 const bottom=floorBottom(geometry.boundingBox,center,scale,bodyMatrix);
 return Number.isFinite(bottom)&&bottom>=-1e-6;
}
