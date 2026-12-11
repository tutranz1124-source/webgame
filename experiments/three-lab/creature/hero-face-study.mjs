// G13 art-only study: broad shallow orbital tissue and less protruding eyes.
 // Constants are provisional artist controls, not new gameplay or clearance radii.
const baseline=Object.freeze({socket:Object.freeze([1.22,1.18,.86]),white:Object.freeze([1,1,.85]),pupil:Object.freeze([.38,.5,.30]),pupilDepth:.75,eyeDepth:.30,lip:Object.freeze([1.16,1.22,1.18])});
const integrated=Object.freeze({socket:Object.freeze([1.32,1.26,.65]),white:Object.freeze([.96,.91,.76]),pupil:Object.freeze([.38,.48,.28]),pupilDepth:.62,eyeDepth:.22,lip:Object.freeze([1.18,1.13,1.09])});
export function heroFaceStudyProfile({kind,heroDetail,morphology,heroForm,heroFaceStudy}={}){
 return kind==='player'&&heroDetail===true&&morphology===true&&heroForm==='athletic'&&heroFaceStudy==='integrated'?integrated:baseline;
}
