import test from 'node:test';
import assert from 'node:assert/strict';
import {enemyAct} from './motion.mjs';
import {VARIANT_RULES} from '../../src/core/experimental-encounters.mjs';
test('toxic telegraph uses exactly the authoritative pulse radius and ends in recovery',()=>{const e={variant:'toxic',variantState:{phase:'windup',remaining:.5}},rules={variants:VARIANT_RULES,spawn:.45};const tell=enemyAct(e,60,rules,1800);assert.equal(tell.warning.kind,'circle');assert.equal(tell.warning.radius,VARIANT_RULES.toxic.radius);e.variantState.phase='recovery';assert.equal(enemyAct(e,60,rules,1800).warning,null);});
