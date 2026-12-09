import test from 'node:test';
import assert from 'node:assert/strict';
import {recentChallengeRecords,readCodex,recentBuild} from '../src/core/codex-records.ts';
const build=Object.freeze({spit:1});
const archive={entries:[{id:2,difficulty:'chaos',challenge:'pure',outcome:'victory',elapsed:510,kills:50,build},{id:3,difficulty:'chaos',challenge:'pure',outcome:'defeat',elapsed:100,kills:60,build},{id:4,difficulty:'standard',challenge:'classic',outcome:'victory',elapsed:480,kills:20,build}],discoveries:['spit','boss']};
test('records group retained entries and do not treat defeat as fastest victory',()=>{const r=recentChallengeRecords(archive);assert.equal(r.length,8);assert.deepEqual(r.find(x=>x.difficulty==='chaos'&&x.challenge==='pure'),{difficulty:'chaos',challenge:'pure',runs:2,wins:1,bestVictorySeconds:510,mostKills:60});assert.ok(r.filter(x=>x.runs===0).every(x=>x.bestVictorySeconds===null));});
test('codex unlocks only recorded discovery IDs and build lookup is read only',()=>{const c=readCodex(archive);assert.equal(c.length,18);assert.equal(c.filter(x=>x.discovered).length,2);assert.ok(Object.isFrozen(c[0]));assert.equal(recentBuild(archive,2),build);assert.equal(recentBuild(archive,1),null);});
