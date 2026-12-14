// Isolated B review using D's frozen exact A/C closure; no host modifications.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createG16Run} from '../../../bridgebound/g16-diagnostic.mjs';
import {earnedStarterIntent} from '../../../bridgebound/g16-three-starter.mjs';
import {BRIDGEBOUND_ELITE} from '../../../bridgebound/g16-pins/a/src/core/bridgebound.ts';
import {sampleBridgeboundStoneback as pose} from './animation/bridgebound-stoneback.mjs';
import {sampleBridgeboundStonebackGait as gait} from './animation/bridgebound-stoneback-gait.mjs';
import {sampleBridgeboundStonebackStance as stance} from './animation/bridgebound-stoneback-stance.mjs';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';

test('actual elite trajectories preserve authoritative contact and review heavy pose against existing C rig',()=>{
 const rows=[];
 for(const weaponId of ['warGauntlets','dualBlades','claws']){
  const run=createG16Run({runId:'g17-heavy-'+weaponId,profile:'g17OpenCrossing',weaponId,seed:0});
  const models=[createBridgeboundStoneback(THREE),createBridgeboundStoneback(THREE)];
  const states=[new Map(),new Map()],bounds=new THREE.Box3();
  const row={weaponId,frames:0,phases:{},contactParity:0,changed:0,minY:[Infinity,Infinity],maxExtraPenetration:0,repeat:0};
  try{
   for(let i=0;i<21600&&run.snapshot().status==='running';i++){
    const before=run.snapshot(),moves=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}],movement=i<240?moves[Math.floor(i/60)]:undefined;
    run.step({autoEngage:i>=240,...(movement?{movement}:{}),...earnedStarterIntent(before)});
    const s=run.snapshot();if(s.status!=='running')break;
    for(const a of s.creatures.filter(a=>a.species==='stoneback'&&a.state==='active'&&a.targetable&&a.hp>0)){
     const frames=[],ys=[];
     for(let j=0;j<2;j++){
      const old=states[j].get(a.id),args={snapshot:s,actorId:a.id,rules:BRIDGEBOUND_ELITE,feelFirst:j===1};
      const p=pose(old?.pose,args);assert.ok(p,weaponId+'/'+s.tick);
      const f=p.frame;assert.deepEqual(f.root,[a.position.x,0,a.position.y]);assert.equal(f.attackId,a.attack?.id??null);
      const g=gait(old?.gait,f);assert.ok(g);
      const feet=[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}));
      const q=stance(old?.stance,g.frame,feet);assert.ok(q);
      assert.ok(models[j].update(f,q.frame),weaponId+'/'+s.tick+'/'+j);
      models[j].root.updateMatrixWorld(true);const low=bounds.setFromObject(models[j].root,true).min.y;
      assert.ok(Number.isFinite(low));ys.push(low);row.minY[j]=Math.min(row.minY[j],low);
      if(j===1&&s.tick%41===0){assert.deepEqual(pose(p.state,args)?.frame,f);row.repeat++;}
      states[j].set(a.id,{pose:p.state,gait:g.state,stance:q.state});frames.push(f);
     }
     const [a0,b]=frames;assert.equal(b.phase,a0.phase);assert.equal(b.yaw,a0.yaw);
     assert.equal(b.progress,a0.progress);
     if(b.phase==='contact'){assert.deepEqual(b,a0);row.contactParity++;}
     if(b.brace!==a0.brace||b.armRaise!==a0.armRaise||b.slamDrive!==a0.slamDrive)row.changed++;
     row.frames++;row.phases[b.phase]=(row.phases[b.phase]??0)+1;
     row.maxExtraPenetration=Math.max(row.maxExtraPenetration,Math.max(0,-ys[1])-Math.max(0,-ys[0]));
    }
   }
   rows.push({...row,tick:run.snapshot().tick,hp:run.snapshot().player.hp});
  }finally{for(const m of models)m.dispose();}
 }
 mkdirSync('preview',{recursive:true});writeFileSync('preview/g17-b-stoneback-weight.json',JSON.stringify(rows));
 console.log('G17_B_STONEBACK '+JSON.stringify(rows));
 assert.ok(rows.some(r=>r.frames>0),'no naturally observed elite');
 assert.ok(rows.reduce((n,r)=>n+r.contactParity,0)>0,'no actual slam contact observed');
 assert.ok(rows.reduce((n,r)=>n+r.changed,0)>0);
 for(const r of rows)if(r.frames)assert.ok(r.maxExtraPenetration<=1e-5,JSON.stringify(r));
});
