import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STEP} from '../src/core/feasibility.ts';
import {LAB_RULES,labHazardAt} from '../src/core/lab-hazards.mjs';
test('hazards are opt-in and resolve once after a visible tell',()=>{for(const enabled of [false,true]){const sim=new VisualCombat(true,new GoldWallet(),false,false,false,false,enabled);sim.setPause('start',false);sim.spawnTimer=1000;sim.elapsed=46.98;const h=labHazardAt(sim.elapsed);sim.position.x=h.x;sim.position.y=h.y;assert.equal(!!sim.labHazard,enabled);sim.advance(STEP,{x:0,y:0});assert.equal(sim.hp,100);sim.advance(STEP,{x:0,y:0});assert.equal(sim.hp,enabled?100-LAB_RULES.damage:100);for(let i=0;i<60;i++)sim.advance(STEP,{x:0,y:0});assert.equal(sim.hp,enabled?100-LAB_RULES.damage:100);}});
