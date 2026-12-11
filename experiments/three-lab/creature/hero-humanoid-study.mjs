// G14 visual prototype only. Proposed body-local coordinates for B/D review.
// +Y up, +Z face, arena/root unchanged. Never use these as simulation hitboxes.
export const HUMANOID_PALETTE=Object.freeze({skin:0x24485a,ventral:0x20a6b5,armor:0x76e8d0,claw:0xffd16a,shadow:0x17212f});
export const HUMANOID_JOINTS=Object.freeze({
 bodyLift:16, head:Object.freeze([0,46,0]), neck:Object.freeze([0,37,0]),
 pelvis:Object.freeze([0,9,0]), shoulderY:32, shoulderX:10.5, hipY:8, hipX:5.5,
 footX:8, footY:2.4, footZ:2.5, elbowX:17, elbowY:22, wristX:15,wristY:11,
 legUpper:15,legLower:16,faceScale:.72,
});
export function humanoidStudyEnabled({kind,heroDetail,morphology,heroForm,heroHumanoidStudy}={}){
 return kind==='player'&&heroDetail===true&&morphology===true&&heroForm==='athletic'&&heroHumanoidStudy==='upright';
}
export function humanoidLimbAnchors(side){
 if(side!==-1&&side!==1)throw RangeError('Expected left or right side');
 const j=HUMANOID_JOINTS;
 return {hip:[side*j.hipX,j.hipY,0],foot:[side*j.footX,j.footY,j.footZ],
  arm:{start:[side*j.shoulderX,j.shoulderY,0],middle:[side*j.elbowX,j.elbowY,1.5],end:[side*j.wristX,j.wristY,4]}};
}
// Proposed neutral head-local face anchors; no change to expression timing.
export function humanoidFaceLayout(){
 return {eyes:[[-3.2,3.1,5.4],[3.1,1.8,6.1]],jaw:[.2,-4.0,6.7],lip:[.2,-4.0,5.9]};
}
