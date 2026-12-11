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

// Provisional bridge to B's sampleHumanoidKinematics input, not an activation.
// B pairs are RIGHT(+X), LEFT(-X); legacy arm array is LEFT, RIGHT.
// B foot ends are sole targets (y=0); C's visible ankle center is 2.4 above.
export const HUMANOID_KINEMATIC_PROFILE=Object.freeze({halfWidth:HUMANOID_JOINTS.footX,forward:HUMANOID_JOINTS.footZ,thigh:HUMANOID_JOINTS.legUpper,shin:HUMANOID_JOINTS.legLower,upperArm:13,forearm:13,armHang:21,armSwing:3.5});
export function humanoidRootJointInputs(transform,{hipDeltas=[[0,0,0],[0,0,0]],shoulderDeltas=[[0,0,0],[0,0,0]]}={}){
 const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 if(typeof transform!=='function'||![hipDeltas,shoulderDeltas].every(p=>Array.isArray(p)&&p.length===2&&p.every(vec)))throw RangeError('Invalid humanoid joint inputs');
 const rows=[1,-1].map((side,i)=>{
  const a=humanoidLimbAnchors(side);
  const map=v=>{const q=transform(v);if(!vec(q))throw RangeError('Invalid root-local transform');return q.slice();};
  return {hip:map(a.hip.map((v,k)=>v+.35*hipDeltas[i][k])),shoulder:map(a.arm.start.map((v,k)=>v+.45*shoulderDeltas[i][k])),hand:map(a.arm.end),sole:[a.foot[0],0,a.foot[2]]};
 });
 return {hips:rows.map(r=>r.hip),shoulders:rows.map(r=>r.shoulder),handTargets:rows.map(r=>r.hand),soleTargets:rows.map(r=>r.sole),ankleOffset:HUMANOID_JOINTS.footY,profile:HUMANOID_KINEMATIC_PROFILE};
}
export function humanoidRefinementEnabled(options={}){
 return humanoidStudyEnabled(options)&&options.heroHumanoidRefinement==='carapace';
}
export const HUMANOID_PARTS=Object.freeze(['chest','shoulder','skull','boot','palm']);
// Smooth unit-space shaping, retaining centers, topology and +Z orientation.
// These are decorative meshes; torso/socket surface and IK remain unchanged.
export function humanoidPartPoint(part,x,y,z){
 if(!HUMANOID_PARTS.includes(part)||![x,y,z].every(Number.isFinite))throw RangeError('Invalid humanoid part');
 const w=Math.max(0,1-y*y),front=Math.max(0,z),back=Math.max(0,-z);
 if(part==='chest')return [x*(1+w*(.19*y+.12)),y,z*(1-.21*front*w)];
 if(part==='shoulder')return [x*(1+.18*w),y*(1-.24*w),z*(1-.12*front*w)];
 if(part==='skull')return [x*(1-.17*Math.max(0,-y)*back+.08*Math.max(0,y)*back),y,z*(1-.12*back*w)];
 if(part==='boot')return [x*(1-.09*front),y*(1-.20*front),z*(1+.10*front)];
 // Taper the forward palm and introduce a central two-lobe groove without new fingers.
 const split=Math.exp(-((x/.27)**2)),f=front*front;
 return [x*(1-.20*f),y*(1-.32*f),z*(1-f*(.08+.38*split))];
}
export function createHumanoidPartGeometry(unit,part){
 const g=unit.clone();
 try{const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setXYZ(i,...humanoidPartPoint(part,p.getX(i),p.getY(i),p.getZ(i)));
  p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();return g;
 }catch(e){g.dispose();throw e;}
}
