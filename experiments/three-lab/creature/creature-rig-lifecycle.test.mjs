import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureLimbRig} from './creature-rig-lifecycle.mjs';
function verify(createCreatureLimbRig,check){
 const actor=()=>({root:{name:'root'},body:{name:'body'},legs:Array.from({length:4},()=>[{visible:true},{visible:true}]),arms:Array.from({length:2},()=>Array.from({length:4},()=>({visible:true}))),gait:{},feet:{}});
 const a=actor(),calls=[];
 const factory=(parent,count,type,index)=>{const limb={mesh:{visible:true},disposed:0,dispose(){this.disposed++;}};calls.push({parent,count,type,index,limb});return limb;};
 const rig=createCreatureLimbRig(a,factory);
 check('one mesh per limb',rig.legs.length===4&&rig.arms.length===2&&calls.length===6);
 check('correct coordinate parent and topology',calls.slice(0,4).every(x=>x.parent===a.root&&x.count===3)&&calls.slice(4).every(x=>x.parent===a.body&&x.count===4));
 check('legacy rods hidden and hands retained',a.legs.flat().every(x=>!x.visible)&&a.arms.every(x=>x.slice(0,3).every(y=>!y.visible)&&x[3].visible));
 check('initial dynamic buffers hidden',calls.every(x=>!x.limb.mesh.visible));
 for(const x of calls)x.limb.mesh.visible=true;
 a.gait={};a.feet={};
 check('reuse resets visibility and motion state',rig.reset()&&a.gait===null&&a.feet===null&&calls.every(x=>!x.limb.mesh.visible));
 check('reuse retains GPU resources',calls.every(x=>x.limb.disposed===0));
 check('no allocation during reuse',calls.length===6);
 check('final discard disposes every owned limb',rig.dispose()&&calls.every(x=>x.limb.disposed===1));
 check('final discard is idempotent',!rig.dispose()&&calls.every(x=>x.limb.disposed===1)&&rig.disposed);
 check('discarded rig cannot be reset',!rig.reset());
 const b=actor(),before=calls.length;let threw=false;
 try{createCreatureLimbRig(b,(...args)=>{if(calls.length===before+2)throw Error('factory failure');return factory(...args);});}catch{threw=true;}
 check('partial allocation rolled back',threw&&calls.slice(before).every(x=>x.limb.disposed===1));
 check('failed construction preserves legacy visibility',b.legs.flat().every(x=>x.visible)&&b.arms.flat().every(x=>x.visible));
}
verify(createCreatureLimbRig,(name,ok)=>test(name,()=>assert.ok(ok)));
