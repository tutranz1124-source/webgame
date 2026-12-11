import test from 'node:test';
import assert from 'node:assert/strict';
import {enemyMinimalEnabled,selectEnemySurface} from './enemy-minimal-host.mjs';
test('minimal enemy art is explicit G08 practice only',()=>{
 for(const [q,g,want] of [['practice=1&enemyMinimal=1',true,true],['enemyMinimal=1',true,false],['practice=1&enemyMinimal=1',false,false],['practice=1&enemyMinimal=0',true,false]])assert.equal(enemyMinimalEnabled(new URLSearchParams(q),g),want);
});
test('core and attachment sampling share one exact owner function',()=>{
 const legacy=()=>[1,2,3],minimal=()=>[.8,2,2.8];
 assert.equal(selectEnemySurface(false,legacy,minimal),legacy);
 assert.equal(selectEnemySurface(true,legacy,minimal),minimal);
});
