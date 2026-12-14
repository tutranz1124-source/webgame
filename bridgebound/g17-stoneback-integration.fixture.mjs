import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';

test('G17 actual natural Stoneback host opt-in, exact committed phase and core parity',()=>{
 const scenes=[new THREE.Scene(),new THREE.Scene()],opts={runId:'g17-heavy-pair',seed:0,weaponId:'warGauntlets',profile:'g17OpenCrossing'};
 const hosts=[];
 const poseRows=h=>h.diagnostics().visual.elite.actors.filter(a=>a.kind==='active').map(a=>a.pose);
 const channels=p=>[p.brace,p.armRaise,p.slamDrive];
 const identity=({brace,armRaise,slamDrive,...p})=>p;
 let active=0,changed=0,contacts=0,receipts=0,windup=0;
 try{
  hosts.push(createThreeStarterReview(THREE,scenes[0],{...opts,stonebackFeelFirst:false}));
  hosts.push(createThreeStarterReview(THREE,scenes[1],opts));
  assert.equal(hosts[0].diagnostics().visual.elite.feelFirst,false);
  assert.equal(hosts[1].diagnostics().visual.elite.feelFirst,true);
  for(let i=0;i<21600;i++){
   const intent={autoEngage:true,...earnedStarterIntent(hosts[0].snapshot())};
   const a=hosts[0].step(intent),b=hosts[1].step(intent);
   assert.deepEqual(a,b);assert.deepEqual(hosts[0].snapshot(),hosts[1].snapshot());
   const snap=hosts[1].snapshot();assert.equal(snap.tick,i+1);assert.equal(snap.status,'running');
   const x=poseRows(hosts[0]),y=poseRows(hosts[1]);assert.deepEqual(x.map(identity),y.map(identity));
   for(let j=0;j<y.length;j++){
    const p=y[j],q=x[j],actor=snap.creatures.find(c=>c.id===p.actorId);
    assert.ok(actor&&actor.species==='stoneback'&&actor.state==='active');
    assert.equal(p.tick,snap.tick);assert.ok(channels(p).every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    active++;if(p.phase==='windup')windup++;
    if(channels(p).some((v,k)=>Math.abs(v-channels(q)[k])>1e-9))changed++;
    if(p.phase==='contact'){contacts++;assert.deepEqual(channels(p),channels(q));}
   }
   receipts+=b.filter(e=>e.kind==='contact'&&e.definitionId==='stonebackSlam').length;
  }
  const s=hosts[1].snapshot();assert.ok(active>0&&windup>0&&changed>0&&contacts>0&&receipts>0);
  console.log('G17_D_HEAVY '+JSON.stringify({tick:s.tick,hp:s.player.hp,xp:s.xp,active,windup,changed,contacts,receipts,elite:hosts[1].diagnostics().visual.elite}));
 }finally{hosts.forEach(h=>h.dispose());}
 for(const scene of scenes)assert.equal(scene.children.length,0);
});
