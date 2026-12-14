// G18 immutable A source + independently vendored host core guard.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

// Git SHA-256 blob IDs, not raw file SHA-256. Pin the accepted owner source,
// never derive expected IDs from the candidate's mutable manifest.
const gameplay=Object.freeze({
 'bridgebound.ts':'3598d8ba2e7a7f52be18ce4689fccaef038edc2eea03480d2628ff8ebc297cbc',
 'bridgebound-g16.ts':'be9978eb3003ba7b66c1762955081421946272eabdf5c3e368f4561ed2dbe0c1',
 'feasibility.ts':'58ee8337eb5111cdf44ee5681270c3365c54466cd316e49447bf3799c40acb4a',
 'bridgebound-weapon-roster.ts':'6f3461b8d6e9de51b4491e11b4e485892227de2654f10f692e3aa56f256a08aa',
 'bridgebound-weapon-skills.ts':'8c9618b58a0034504bf15fa143fc5f8ae59d9b06c4ec821099e964fe20c6ac65'
});
const adapter=Object.freeze({
 'g18-presentation-contract.mjs':'edabac978bdc7e6aa5a4299a912da117a7c9964812e754554d9cf3a7e3bddbef',
 'g18-presentation-host.mjs':'6cdac5ea0a5cac66e9abf1ff6fcbf1142c8310b507d86e7695702197725eda5b'
});
const sourceRoot=fileURLToPath(new URL('../',import.meta.url));
const gitBlob=bytes=>createHash('sha256').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
function assertBlob(bytes,expected,path){
 assert.equal(gitBlob(bytes),expected,'Frozen owner blob mismatch: '+path);
}
async function verify(root,dir,entries){
 for(const [name,expected] of Object.entries(entries)){
  const path=resolve(root,dir,name);
  assertBlob(await readFile(path),expected,path);
 }
}

test('Git SHA-256 framing uses byte length and rejects altered bytes',()=>{
 const original=Buffer.from('é\n','utf8');
 const expected=createHash('sha256').update(Buffer.concat([Buffer.from('blob 3\0'),original])).digest('hex');
 assertBlob(original,expected,'known UTF-8 fixture');
 assert.throws(()=>assertBlob(Buffer.from('e\n'),expected,'tampered'),/Frozen owner blob mismatch: tampered/);
});

test('all five immutable source gameplay blobs and two adapter blobs',async()=>{
 await verify(sourceRoot,'src/core',gameplay);
 await verify(sourceRoot,'src/core',adapter);
});

// Supply the separately checked out D candidate explicitly. Do not silently
// fall back to top-level src/core in an integrated checkout.
const hostRoot=process.env.G18_HOST_ROOT;
test('exact integrated vendored core, adapter, and live host constructor', {skip:!hostRoot},async()=>{
 const root=resolve(hostRoot);
 const pinned='bridgebound/g16-pins/a/src/core';
 await verify(root,pinned,gameplay);
 await verify(root,'src/core',adapter);
 const core=await import(pathToFileURL(resolve(root,pinned,'bridgebound.ts')).href);
 const host=await import(pathToFileURL(resolve(root,'bridgebound/g16-diagnostic.mjs')).href);
 assert.equal(host.R,core.BRIDGEBOUND_V1,'Host must export the exact pinned rules object');
 for(const weaponId of ['warGauntlets','dualBlades','claws']){
  const run=host.createG16Run({runId:'g18-a-pin-'+weaponId,seed:0,profile:'g17OpenCrossing',weaponId});
  assert.ok(run instanceof core.BridgeboundRun,'Host must instantiate the pinned constructor: '+weaponId);
  assert.equal(run.snapshot().tick,0);
 }
});
