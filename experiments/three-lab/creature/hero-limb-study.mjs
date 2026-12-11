// Art-only preview gate; no change to anchor, reach or animation contracts.
export function heroLimbStudyEnabled({kind,heroDetail,morphology,heroForm,heroLimbStudy}={}){
 return kind==='player'&&heroDetail===true&&morphology===true&&heroForm==='athletic'&&heroLimbStudy==='sculpted';
}
// Distinct large shapes, with a narrow wrist and rear support taper.
// The tube's collapsed endpoint rings are still owned by organic-limb.
export function heroLimbRadiusFactor(role,u){
 const t=Math.max(0,Math.min(1,Number.isFinite(u)?u:0));
 const bell=(c,w)=>Math.exp(-(((t-c)/w)**2));
 if(role==='combat-arm')return 1+.46*bell(.22,.20)+.30*bell(.66,.17)-.14*bell(.94,.12);
 if(role==='front-support')return 1+.25*bell(.24,.20)+.12*bell(.70,.18);
 if(role==='rear-support')return 1+.18*bell(.23,.21)-.12*bell(.76,.21);
 return 1;
}
// One closed, continuous claw-like palm, not extra fingers or hit geometry.
// Preserve the rear half and local center; keep the original unit envelope.
export function heroClawPoint(x,y,z){
 if(z<=0)return [x,y,z];
 const w=z*z,split=Math.exp(-((x/.23)**2));
 return [x*(1-.12*w),y*(1-.29*w),z*(1-w*(.10+.35*split))];
}
export function createHeroClawGeometry(unit){
 const g=unit.clone();
 try{
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setXYZ(i,...heroClawPoint(p.getX(i),p.getY(i),p.getZ(i)));
  p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();return g;
 }catch(e){g.dispose();throw e;}
}
