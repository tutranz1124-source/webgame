import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('actual A21 B18 C18 Piston gameplay pose and native mesh composition',()=>{
 const path=fileURLToPath(new URL('./g14-piston-native-composition.fixture.mjs',import.meta.url));
 const env={...process.env};delete env.NODE_TEST_CONTEXT;
 const child=spawnSync(process.execPath,['--experimental-strip-types','--test','--test-reporter=tap',path],{env,encoding:'utf8',timeout:30000,maxBuffer:1024*1024});
 if(child.error)throw child.error;
 const output=(child.stdout??'')+'\n'+(child.stderr??'');console.log(output);
 assert.equal(child.signal,null,output);assert.equal(child.status,0,output);
 for(const [label,count] of [['tests',2],['pass',2],['fail',0],['cancelled',0],['skipped',0],['todo',0]])assert.match(output,new RegExp('^# '+label+' '+count+'\\s*$','m'),output);
});
