import test from 'node:test';
import assert from 'node:assert/strict';
import {longTermProgress} from '../src/core/progression-goals.ts';
const a={version:1,revision:0,nextId:1,activeId:null,entries:[],discoveries:[],achievements:[],totalRuns:0,victories:0,totalKills:0,bestVictorySeconds:null};
test('fresh profile has no cosmetic unlock or completed goal',()=>{const p=longTermProgress(a);assert.ok(p.cosmetics.every(x=>!x.unlocked));assert.ok(p.goals.every(x=>!x.complete));assert.ok(Object.isFrozen(p.goals));});
test('goals cap display progress and derive cosmetic unlocks without mutation',()=>{const archive={...a,victories:7,totalKills:1200,achievements:['first-victory','thousand-kills','fusion-discovery'],discoveries:['shock-bubbles']};const before=JSON.stringify(archive),p=longTermProgress(archive);assert.equal(p.goals.find(g=>g.id==='five-wins').current,5);assert.equal(p.cosmetics.filter(c=>c.unlocked).length,3);assert.equal(p.discoveries[0],'shock-bubbles');assert.equal(JSON.stringify(archive),before);});
