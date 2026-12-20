import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recordIdleContact,readIdleTelemetry,readIdleShake,resetIdleTelemetry,streakTitle} from './g45-idle-telemetry.mjs';
import {feelFirstCamera} from './g17-feel-camera.mjs';
import {synthCombatSound,createCombatAudio} from './combat-audio.mjs';

const bounds={minX:330,maxX:870,minZ:460,maxZ:740};

test('G47 kill streak, burst screen flash and bounded camera shake respect decay and pause',()=>{
 resetIdleTelemetry();
 const snap=(tick,paused=false)=>({runId:'g47-run',tick,paused,status:'running',bounds,player:{position:{x:600,y:600}},creatures:[],idle:{endless:true}});
 const fatal=(tick,eventId,extra={})=>({kind:'contact',runId:'g47-run',tick,eventId,sourceId:0,targetId:eventId+1,result:'fatal',hpDamage:35,...extra});
 for(let i=1;i<=5;i++)recordIdleContact(snap(i*20),[fatal(i*20,i)]);
 const t=readIdleTelemetry('g47-run',100,5);
 assert.equal(t.streak,5);assert.equal(t.bestStreak,5);assert.equal(t.streakLabel,'RAMPAGE x5');
 assert.equal(streakTitle(10),'UNSTOPPABLE x10');assert.equal(streakTitle(20),'GODLIKE x20');

 const shake=readIdleShake('g47-run',100);
 assert.ok(shake&&shake.every(n=>Number.isFinite(n)&&Math.abs(n)<=1.7));
 assert.equal(readIdleShake('g47-run',108),null,'shake decays after 8 ticks');

 recordIdleContact(snap(120),[fatal(120,6,{g23Ultimate:true,g23DamageBonus:40})]);
 assert.equal(readIdleTelemetry('g47-run',121,6).flash,'ultimate');
 assert.equal(readIdleTelemetry('g47-run',139,6).flash,null);

 const activeCam=feelFirstCamera(null,snap(120,false),1.5,bounds,'default');
 const pausedCam=feelFirstCamera(null,snap(120,true),1.5,bounds,'default');
 assert.equal(activeCam.distance,pausedCam.distance);
 assert.notDeepEqual(activeCam.position,pausedCam.position,'live burst adds bounded camera shake');
 assert.deepEqual(pausedCam.position,[pausedCam.baseline.target[0],pausedCam.baseline.target[1]+.6*pausedCam.distance,pausedCam.baseline.target[2]+.8*pausedCam.distance]);
});

test('G47 procedural audio synthesizes burst, boss break, loot chime and stage clear cues cleanly',async()=>{
 for(const kind of ['ultimateBurst','timedCounter','bossBreak','chainFinisher','lootChime','stageClear']){
  const pcm=synthCombatSound(kind,48000);
  assert.ok(pcm.length>0&&pcm.length<=18000);
  assert.equal(pcm[0],0);assert.equal(pcm[pcm.length-1],0);
  assert.ok(pcm.every(x=>Number.isFinite(x)&&Math.abs(x)<=.5));
 }
 const live=new Set();
 const ctx={sampleRate:48000,currentTime:0,state:'suspended',destination:{},
  createGain:()=>({gain:{setValueAtTime(){}},connect(){},disconnect(){}}),
  createBuffer:(_c,n)=>{const s=new Float32Array(n);return {getChannelData:()=>s};},
  createBufferSource:()=>({connect(){},disconnect(){},start(){live.add(this);},stop(){live.delete(this);this.onended?.();}}),
  async resume(){ctx.state='running';},async close(){ctx.state='closed';}
 };
 const audio=createCombatAudio({createContext:()=>ctx});
 try{
  const s={runId:'g47-audio',tick:10,paused:false,status:'running',combatEvolution:{profile:'g20'},idle:{endless:true},bossMechanics:[]};
  audio.setRun(s);assert.equal(await audio.setEnabled(true),true);
  audio.consume(s,[
   {runId:'g47-audio',tick:10,eventId:1,kind:'bossExposed',actorId:2,untilTick:130},
   {runId:'g47-audio',tick:10,eventId:2,kind:'lootDropped',item:{id:1,rarity:4,slot:'weapon'}},
   {runId:'g47-audio',tick:10,eventId:3,kind:'idleStage',cleared:5,reward:50,boss:true}
  ]);
  const counts=audio.diagnostics().counts;
  assert.equal(counts.bossBreak,1);assert.equal(counts.lootChime,1);assert.equal(counts.stageClear,1);
 }finally{audio.dispose();}
});
