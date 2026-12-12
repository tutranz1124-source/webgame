import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
const shell=read('../../../bridgebound/index.html');
const css=read('../../../bridgebound/shell.css');
const config=read('../../../vite.config.ts');
const legacy=read('../../../index.html');
test('G15 isolated entry and explicit art-only module',()=>{
  assert.match(config,/bridgebound:\s*['"]bridgebound\/index\.html['"]/);
  assert.match(config,/game:\s*['"]index\.html['"]/);
  assert.match(config,/creature:\s*['"]experiments\/three-lab\/creature\/preview\.html['"]/);
  assert.doesNotMatch(legacy,/bridgebound\/shell\.css/);
  assert.equal((shell.match(/<script\b/g)||[]).length,1);
  assert.match(shell,/src="\.\/equipment-preview\.mjs"/);
  for(const name of ['equipment-preview','equipment-model','preview-stage']){
    const source=read('../../../bridgebound/'+name+'.mjs');
    assert.doesNotMatch(source,/localStorage|sessionStorage|src\/core|wallet|BridgeboundRun/);
  }
});
test('foundation never advertises an integrated playable starter',()=>{
  assert.match(shell,/<button[^>]*\bdisabled\b[^>]*>Start run<\/button>/);
  assert.match(shell,/NOT SELECTABLE/);
  assert.match(shell,/Full warrior rig pending integration/);
  assert.match(shell,/aria-describedby="start-reason"/);
  assert.match(shell,/id="start-reason"/);
  assert.doesNotMatch(shell,/<form\b|<input\b|<select\b/i);
});
test('portrait layout and safe return are explicit',()=>{
  assert.match(shell,/href="\.\.\/"/);
  assert.match(shell,/name="viewport"/);
  assert.match(css,/@media\(max-width:700px\)/);
  assert.match(css,/grid-template-columns:1fr/);
});
