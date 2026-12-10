import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {newCharger,newShooter,newElite} from '../src/core/encounters.ts';
const cases=[[{},2],[{charger:newCharger()},4],[{shooter:newShooter()},4],[{elite:newElite()},16]];
test('lethal hits produce one gold reward and retain existing XP drops',()=>{for(const [special,reward] of cases){const w=new GoldWallet(),s=new VisualCombat(true,w);s.setPause('start',false);s.enemies.push({id:100,x:700,y:600,hp:1,...special});s.shots.push({id:101,x:700,y:600,vx:0,vy:0,life:1,damage:2});s.advance(1/60,{x:0,y:0});assert.equal(s.kills,1);assert.equal(s.gold,0);assert.equal(s.goldDrops.length,1);assert.equal(s.goldDrops[0].value,reward);assert.equal(s.pickups.length,1);s.position={x:700,y:600};s.advance(1/60,{x:0,y:0});assert.equal(s.gold,reward);assert.equal(s.goldDrops.length,0);assert.equal(s.kills,1);assert.equal(new VisualCombat(true,w).gold,reward);}});
test('paused simulation cannot collect loot',()=>{const w=new GoldWallet(),s=new VisualCombat(true,w);s.setPause('start',false);s.enemies.push({id:100,x:680,y:600,hp:1});s.shots.push({id:101,x:680,y:600,vx:0,vy:0,life:1,damage:2});s.advance(1/60,{x:0,y:0});assert.equal(s.goldDrops.length,1);s.position={x:680,y:600};s.setPause('manual',true);s.advance(.1,{x:0,y:0});assert.equal(s.gold,0);assert.equal(s.goldDrops.length,1);});
