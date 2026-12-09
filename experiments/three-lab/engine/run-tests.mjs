// Discover present 3D suites without relying on shell glob expansion.
import {existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const integration=process.argv.includes('--integration');
const suites=[];
for(const folder of ['', 'engine', 'creature', 'world', 'ui', 'audio']){
  const dir=join(root,folder);
  if(!existsSync(dir))continue;
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    if(entry.isFile()&&entry.name.endsWith('.test.mjs'))suites.push(join(dir,entry.name));
  }
}
const contracts=['creature-pool-contract.integration.mjs','renderer-contract.integration.mjs'].map(name=>join(root,'creature',name));
if(integration){
  if(contracts.some(file=>!existsSync(file))||!suites.some(file=>file.startsWith(join(root,'creature')+'/')||file.startsWith(join(root,'creature')+'\\'))){
    console.error('Integration requires creature suites and both B/D renderer and pool contracts.');process.exit(1);
  }
  suites.push(...contracts);
}
if(!suites.length){console.error('No 3D tests found.');process.exit(1);}
suites.sort();
const result=spawnSync(process.execPath,['--test',...suites],{stdio:'inherit'});
if(result.error)throw result.error;
process.exit(result.status??1);
