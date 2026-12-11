import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// The shared 3D runner executes plain JS. Only this cross-layer fixture needs
// the same TypeScript stripping flag as the repository's gameplay suite.
test('actual core to presentation receipt contract (three native callbacks)',()=>{
 const path=fileURLToPath(new URL('./g13-live-pilot-links.fixture.mjs',import.meta.url));
 // A fresh child test runner must not inherit the parent's recursion guard.
 const env={...process.env};delete env.NODE_TEST_CONTEXT;
 const child=spawnSync(process.execPath,['--experimental-strip-types','--test','--test-reporter=tap',path],
  {env,encoding:'utf8',timeout:30000,maxBuffer:1024*1024});
 if(child.error)throw child.error;
 const output=(child.stdout??'')+'\n'+(child.stderr??'');
 // Retain the child verdict and diagnostics in the native CI log.
 console.log(output);
 assert.equal(child.signal,null,output);
 assert.equal(child.status,0,output);
 for(const [label,count] of [['tests',3],['pass',3],['fail',0],['cancelled',0],['skipped',0],['todo',0]]){
  assert.match(output,new RegExp('^# '+label+' '+count+'\\s*$','m'),output);
 }
});
