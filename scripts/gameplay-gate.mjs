// Run from a real checkout with pinned dependencies already installed. No deployment or Git writes.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const args=process.argv.slice(2);
if(args.length>1||(args.length&&args[0]!=='--smoke'))throw new Error('Usage: node scripts/gameplay-gate.mjs [--smoke]');
const seconds=args[0]==='--smoke'?60:720;
const node=process.versions.node.split('.').map(Number);
assert.ok(node[0]===22&&node[1]>=12,'Use the project Node 22.12+ runtime');
const results=[];
function run(label,command,argv,capture=false,windowsNpm=false){
 const r=spawnSync(command,argv,{cwd:root,encoding:'utf8',stdio:capture?['ignore','pipe','pipe']:'inherit',maxBuffer:32*1024*1024,shell:windowsNpm&&process.platform==='win32'});
 if(r.error)throw r.error;
 if(capture&&r.stderr)process.stderr.write(r.stderr);
 assert.equal(r.status,0,`${label} failed (signal ${r.signal??'none'})`);
 results.push(label);
 return r.stdout??'';
}
const head=run('git-head','git',['rev-parse','HEAD'],true).trim();
const dirtyBefore=run('git-status-before','git',['status','--porcelain'],true)!=='';
const npm=process.platform==='win32'?'npm.cmd':'npm';
run('native-tests',npm,['test'],false,true);
run('3d-tests',npm,['run','test:3d'],false,true);
run('build',npm,['run','build'],false,true);
const probeArgs=['--experimental-strip-types','scripts/balance-probe.mjs',String(seconds)];
const first=run('balance-probe-1',process.execPath,probeArgs,true);
const second=run('balance-probe-2',process.execPath,probeArgs,true);
assert.equal(first,second,'Headless balance output differs between repeated runs');
const report=JSON.parse(first);
assert.equal(report.schema,1);assert.equal(report.simulationSecondsLimit,seconds);
assert.equal(report.scenarios.length,18,'Update explicit scenario gate when the catalog changes');
assert.equal(new Set(report.scenarios.map(s=>s.id)).size,18);
for(const s of report.scenarios){
 assert.ok(['victory','defeat','abandoned','sample-limit'].includes(s.reason),`Unknown outcome ${s.id}`);
 if(s.reason==='sample-limit')assert.ok(s.final.elapsed>=seconds-0.02,`Host step ceiling reached early: ${s.id}`);
 else assert.equal(s.terminalReport?.result.outcome,s.reason,`Missing terminal receipt: ${s.id}`);
}
const endHead=run('git-head-after','git',['rev-parse','HEAD'],true).trim();
assert.equal(head,endHead,'Checkout HEAD changed during gate');
const dirtyAfter=run('git-status-after','git',['status','--porcelain'],true)!=='';
console.log(JSON.stringify({head,node:process.versions.node,dirtyBefore,dirtyAfter,mode:seconds===720?'full-headless':'smoke',checks:results,scenarioCount:report.scenarios.length,probeSha256:createHash('sha256').update(first).digest('hex'),outcomes:report.scenarios.map(s=>({id:s.id,reason:s.reason,elapsed:s.final.elapsed})),browserAcceptance:'not-run',releaseApproval:false},null,2));
