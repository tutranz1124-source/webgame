import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
const shell=read('../../../bridgebound/index.html');
const css=read('../../../bridgebound/shell.css');
const config=read('../../../vite.config.ts');
const legacy=read('../../../index.html');
test('G15 has a separate production entry and no legacy entry import',()=>{
  assert.match(config,/bridgebound:\s*['"]bridgebound\/index\.html['"]/);
  assert.match(config,/game:\s*['"]index\.html['"]/);
  assert.match(config,/creature:\s*['"]experiments\/three-lab\/creature\/preview\.html['"]/);
  assert.doesNotMatch(legacy,/bridgebound\/shell\.css/);
  assert.doesNotMatch(shell,/<script\b|<iframe\b|<canvas\b/i);
});
test('foundation never advertises a playable starter or fabricated preview',()=>{
  assert.match(shell,/<button[^>]*\bdisabled\b[^>]*>Start run<\/button>/);
  assert.match(shell,/NOT SELECTABLE/);
  assert.match(shell,/Awaiting approved 3D assets/);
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
