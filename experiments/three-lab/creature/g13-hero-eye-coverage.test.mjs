import test from 'node:test';
import assert from 'node:assert/strict';
import {facePartPoint} from './species-face.mjs';
import {heroFaceStudyProfile} from './hero-face-study.mjs';
// Orthographic local-eye depth raster: excludes torso, second eye, lighting,
// perspective and renderer culling. This is not a perceptual or WebGL score.
function pupilCoverage(profile,angle,open){
 const n=144,span=3.4,depth=new Float64Array(n*n).fill(-Infinity),id=new Uint8Array(n*n),pupilDepth=new Float64Array(n*n).fill(-Infinity);
 const a=angle*Math.PI/180,v=Math.atan(.56);
 const direction=[Math.sin(a)*Math.cos(v),Math.sin(v),Math.cos(a)*Math.cos(v)],right=[Math.cos(a),0,-Math.sin(a)],up=[-Math.sin(a)*Math.sin(v),Math.cos(v),-Math.cos(a)*Math.sin(v)];
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 function render(part,scale,offset,label){
  const vertices=[];
  for(let y=0;y<=24;y++)for(let x=0;x<=32;x++){
   const t=y*Math.PI/24,s=x*2*Math.PI/32;
   const q=facePartPoint(part,-Math.cos(s)*Math.sin(t),Math.cos(t),Math.sin(s)*Math.sin(t),'player',{heroDetail:true}).map((v,i)=>v*scale[i]+offset[i]);
   vertices.push([(dot(q,right)/span+.5)*n,(dot(q,up)/span+.5)*n,dot(q,direction)]);
  }
  function tri(a,b,c){
   const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
   if(Math.abs(den)<1e-10)return;
   const loX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),hiX=Math.min(n-1,Math.ceil(Math.max(a[0],b[0],c[0]))),loY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),hiY=Math.min(n-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
    const px=x+.5,py=y+.5,u=((b[1]-c[1])*(px-c[0])+(c[0]-b[0])*(py-c[1]))/den,w=((c[1]-a[1])*(px-c[0])+(a[0]-c[0])*(py-c[1]))/den,k=1-u-w;
    if(Math.min(u,w,k)<-1e-9)continue;
    const z=u*a[2]+w*b[2]+k*c[2],i=y*n+x;
    if(label===3)pupilDepth[i]=Math.max(pupilDepth[i],z);
    if(z>depth[i]){depth[i]=z;id[i]=label;}
   }
  }
  for(let y=0;y<24;y++)for(let x=0;x<32;x++){
   const i=y*33+x;
   tri(vertices[i],vertices[i+33],vertices[i+1]);tri(vertices[i+1],vertices[i+33],vertices[i+34]);
  }
 }
 render('socket',profile.socket,[0,0,0],1);
 render('eye',profile.white.map((v,i)=>i===1?v*open:v),[0,0,profile.eyeDepth],2);
 render('pupil',profile.pupil.map((v,i)=>i===1?v*open:v),[0,0,profile.eyeDepth+profile.pupilDepth],3);
 const total=pupilDepth.reduce((s,v)=>s+Number(Number.isFinite(v)),0),visible=id.reduce((s,v)=>s+Number(v===3),0);
 return {total,visible,fraction:visible/total};
}
const baseline=heroFaceStudyProfile(),integrated=heroFaceStudyProfile({kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroFaceStudy:'integrated'});
test('local eye raster preserves open pupil visibility at front and three-quarter angles',()=>{
 for(const angle of [0,30,-30]){
  const a=pupilCoverage(baseline,angle,1),b=pupilCoverage(integrated,angle,1);
  assert.ok(a.total>0&&b.total>0);
  assert.ok(a.fraction>=.95&&b.fraction>=.95);
  assert.ok(a.fraction-b.fraction<=.05);
 }
});
test('local eye raster documents increased side occlusion and retains a finite blink signal',()=>{
 const rows=[];
 for(const open of [1,.5,.1])for(const angle of [0,30,60,90]){
  const a=pupilCoverage(baseline,angle,open),b=pupilCoverage(integrated,angle,open);
  for(const r of [a,b])assert.ok(r.total>0&&r.visible>0&&r.visible<=r.total&&Number.isFinite(r.fraction));
  rows.push({open,angle,baseline:a.fraction,integrated:b.fraction});
 }
 const side=rows.find(r=>r.open===1&&r.angle===90);
 assert.ok(side.baseline-side.integrated>.05);
 // Characterization of this exact study, not an aesthetic pass threshold.
 console.log('G13_LOCAL_PUPIL_COVERAGE '+JSON.stringify(rows));
});
