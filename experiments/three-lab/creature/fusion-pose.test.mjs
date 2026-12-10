import test from 'node:test';
import assert from 'node:assert/strict';
import {fusionPose,applyFusionPose} from './fusion-pose.mjs';
function verifyFusion(fusionPose,applyFusionPose,check){
 const sample=(p,t,shock,extra={})=>fusionPose(p,{time:t,shock,...extra});
 const initial=sample(null,0,0),start=sample(initial.state,2,1),mid=sample(start.state,2.36,1),end=sample(mid.state,2.73,1);
 check('unfused baseline',!initial.fused&&initial.center.join()==='-10,20,-1');
 check('accepted transition starts at zero',start.fused&&start.progress===0&&start.center.join()===initial.center.join());
 check('interpolation is continuous',mid.progress>0&&mid.progress<1&&mid.center[2]>-1&&mid.center[2]<7);
 check('settled anatomy connects to gut',end.progress===1&&end.tips.every(p=>Math.hypot(p.start[0]-end.center[0],p.start[1]-end.center[1],p.start[2]-end.center[2])===5));
 check('loaded fusion starts settled',sample(null,3,2).progress===1);
 check('rank change does not replay',sample(end.state,3,4).progress===1);
 const reduced=sample(start.state,2.1,1,{reduced:true,charge:1,release:1});
 check('reduced motion settles immediately',reduced.progress===1&&reduced.state.started===null);
 check('reduced toggle off does not replay',sample(reduced.state,2.2,1).progress===1);
 check('reset restores baseline',sample(end.state,0,0).center.join()===initial.center.join());
 const invalid=sample(null,NaN,NaN,{charge:Infinity,release:NaN});
 check('invalid numeric inputs remain finite',JSON.stringify(invalid).indexOf('null')>=0&&invalid.center.every(Number.isFinite)&&invalid.tips.every(p=>[...p.start,...p.end,p.width,p.tipScale].every(Number.isFinite)));
 const vector=(x=1,y=1,z=1)=>({x,y,z,set(a,b,c){this.x=a;this.y=b;this.z=c;},multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;}});
 const actor={kind:'player',gut:{position:vector(),scale:vector()},antennae:[0,1].map(()=>[{visible:false},{visible:false,position:vector(),scale:vector()}])};
 const calls=[];applyFusionPose(actor,end,(...args)=>calls.push(args));
 check('adapter positions existing organs and bones',calls.length===2&&actor.gut.position.z===7&&actor.antennae.every(([r,t])=>r.visible&&t.visible));
 applyFusionPose(actor,initial,()=>{throw Error('unexpected bone');});
 check('adapter restores gut socket on unfused frame',actor.gut.position.x===-10&&actor.gut.position.z===-1);
}
verifyFusion(fusionPose,applyFusionPose,(name,ok)=>test(name,()=>assert.ok(ok)));
