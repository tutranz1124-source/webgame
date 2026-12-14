import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AnimationClip, AnimationMixer, Bone, Group, VectorKeyframeTrack} from 'three';
import {createReforgedKnightDriver, KNIGHT_CLIPS, sampleAttack} from '../experiments/three-lab/creature/animation/bridgebound-reforged-knight.mjs';

function rig() {
 const root=new Group(), hips=new Bone(), chest=new Bone();
 hips.name='hips';chest.name='chest';root.add(hips);hips.add(chest);
 const clips=new Map(Object.values(KNIGHT_CLIPS).map(name=>[name,new AnimationClip(name,1,[
  new VectorKeyframeTrack('hips.position',[0,1],[0,0,0,0,1,0]),
  new VectorKeyframeTrack('chest.position',[0,1],[0,0,0,0,1,0]),
 ])]));
 const mixer=new AnimationMixer(root);
 return {hips,mixer,driver:createReforgedKnightDriver({root,mixer,clips},{grounding:false})};
}

function frame(tick,{paused=false,speed=40,attack=null,weaponId='dualBlades'}={}) {
 return {version:1,runId:'same-id',tick,paused,weaponId,status:'running',receipts:[],
  hero:{id:0,hp:100,speed,velocity:{x:0,y:speed},facing:{x:0,y:1},attack}};
}

test('a paused initial sample cannot consume the first live locomotion pose',t=>{
 const {driver,hips}=rig();t.after(()=>driver.dispose());
 assert.equal(driver.step({frame:frame(0,{paused:true})}),null);
 const resumed=driver.step({frame:frame(0)});
 assert.equal(resumed.clip,KNIGHT_CLIPS.run);
 assert.equal(resumed.stridePhase,0);
 const moving=driver.step({frame:frame(1)});
 assert.ok(moving.stridePhase>0);
 assert.ok(hips.position.y>0);
 assert.equal(driver.step({frame:frame(1,{paused:true})}),moving);
 assert.equal(driver.step({frame:frame(1)}),moving);
 driver.reset();
 assert.equal(driver.step({frame:frame(0)}).stridePhase,0);
 assert.equal(hips.position.y,0);
});

test('earned Dual echo samples a distinct authored chop on the real second contact',()=>{
 const windows=[{windowId:0,tick:14},{windowId:1,tick:32}];
 const attack={id:1,windows,startTick:0,endTick:64,windowId:0,phase:'contact'};
 assert.equal(sampleAttack(frame(14,{attack})).clip,KNIGHT_CLIPS.cross);
 const preparation={...attack,windowId:1,phase:'windup',phaseStartTick:25};
 assert.equal(sampleAttack(frame(25,{attack:preparation})).u,0);
 assert.equal(sampleAttack(frame(31,{attack:preparation})).contact,false);
 const echo=sampleAttack(frame(32,{attack:{...preparation,phase:'contact'}}));
 assert.equal(echo.clip,KNIGHT_CLIPS.chop);
 assert.equal(echo.windowId,1);
 assert.equal(echo.contact,true);
});

test('an interrupted attack returns to live gait and survives catch-up and restart',t=>{
 const {driver,mixer,hips}=rig();t.after(()=>driver.dispose());
 driver.step({frame:frame(0)});
 driver.step({frame:frame(1)});
 const attack={id:1,windows:[{windowId:0,tick:14}],startTick:2,endTick:52,windowId:0,phase:'windup'};
 assert.equal(driver.step({frame:frame(2,{attack})}).mode,'attack');
 let moving;
 for(let tick=3;tick<=11;tick++)moving=driver.step({frame:frame(tick)});
 assert.equal(moving.mode,'loop');
 assert.deepEqual(moving.weights,{[KNIGHT_CLIPS.run]:1});
 assert.equal(moving.attackId,null);
 assert.ok(moving.stridePhase>0);
 assert.ok(hips.position.y>0);
 assert.equal(mixer.time,0,'mixer must not advance independently of fixed ticks');
 driver.reset();
 assert.equal(driver.step({frame:frame(0)}).stridePhase,0);
});
