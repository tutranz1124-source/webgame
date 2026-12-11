import test from 'node:test';
import assert from 'node:assert/strict';
import {openProfileHost,PROFILE_LOCK_NAME} from './profile-host.mjs';
function fixture(raw=null){
  let owner=false, reads=0,writes=0;
  const locks={async request(key,options,callback){
    assert.equal(key,PROFILE_LOCK_NAME);assert.deepEqual(options,{mode:'exclusive',ifAvailable:true});
    if(owner)return callback(null);
    owner=true;try{return await callback({name:key});}finally{owner=false;}
  }};
  const storage={getItem(){reads++;return raw;},setItem(_,v){writes++;raw=v;}};
  // Test double for the synchronous commit-before-balance contract in A4.
  const openProfile=(s,key)=>{
    const value=s.getItem(key);if(value==='corrupt')return {ok:false,reason:'corrupt',raw:value};
    const session={credit(){try{s.setItem(key,'written');return true;}catch{return false;}}};
    return {ok:true,session,migrationPending:false};
  };
  const open=overrides=>openProfileHost({locks,getStorage:()=>storage,openProfile,...overrides});
  return {open,counts:()=>({owner,reads,writes,raw})};
}
test('exclusive ownership blocks second tab before touching storage',async()=>{
  const f=fixture(),a=await f.open();assert.equal(a.ok,true);assert.equal(a.active,true);
  assert.equal((await f.open()).reason,'lock-busy');assert.equal(f.counts().reads,1);
  await a.close();assert.equal(f.counts().owner,false);const b=await f.open();assert.equal(b.ok,true);await b.close();
});
test('stale references cannot write after synchronous ownership revocation',async()=>{
  const f=fixture(),a=await f.open();assert.equal(a.session.credit(),true);
  const closing=a.close();assert.equal(a.active,false);assert.equal(a.session.credit(),false);
  await closing;await a.close();assert.equal(f.counts().writes,1);
});
test('missing Web Locks never reads or writes storage',async()=>{
  const f=fixture();const a=await f.open({locks:undefined});assert.equal(a.reason,'lock-unavailable');assert.equal(f.counts().reads,0);
});
test('request rejection fails closed',async()=>{
  const f=fixture();const a=await f.open({locks:{request:async()=>{throw Error('denied');}}});assert.equal(a.reason,'lock-unavailable');assert.equal(f.counts().reads,0);
});
test('corrupt profile is returned intact and releases lock',async()=>{
  const f=fixture('corrupt');assert.deepEqual(await f.open(),{ok:false,reason:'corrupt',raw:'corrupt'});assert.deepEqual(f.counts(),{owner:false,reads:1,writes:0,raw:'corrupt'});
});
test('storage getter failure releases lock and permits later recovery',async()=>{
  const f=fixture();assert.equal((await f.open({getStorage:()=>{throw Error('blocked');}})).reason,'unavailable');assert.equal(f.counts().owner,false);const a=await f.open();await a.close();
});
test('profile initialization exception does not retain ownership',async()=>{
  const f=fixture();const r=await f.open({openProfile(){throw Error('init');}});assert.equal(r.reason,'unavailable');assert.equal(f.counts().owner,false);assert.equal(f.counts().writes,0);
});

test('optional archive opens under the exact same guard, with separate key and ownership lifetime',async()=>{
  const f=fixture();let walletGuard,archiveGuard,opened=0;
  const openProfile=(s,key)=>{walletGuard=s;return {ok:true,session:{credit(){s.setItem(key,'wallet');}},migrationPending:false};};
  const openArchive=s=>{opened++;archiveGuard=s;s.getItem('archive');return {ok:true,session:{write(){s.setItem('archive','archive');}}};};
  const a=await f.open({openProfile,openArchive});
  assert.equal(a.ok,true);assert.equal(walletGuard,archiveGuard);assert.equal(a.archive.ok,true);assert.equal(opened,1);
  assert.equal((await f.open({openProfile,openArchive})).reason,'lock-busy');assert.equal(opened,1);
  a.session.credit();a.archive.session.write();assert.equal(f.counts().writes,2);
  const closing=a.close();assert.throws(()=>a.archive.session.write(),/ownership ended/);assert.throws(()=>a.session.credit(),/ownership ended/);
  await closing;assert.equal(f.counts().writes,2);
});
test('archive corruption fails closed before wallet exposure, returns exact recovery data and releases lock',async()=>{
  const f=fixture();const corrupt={ok:false,reason:'corrupt',raw:'{bad archive'};
  const a=await f.open({openArchive:()=>corrupt});
  assert.equal(a.ok,false);assert.equal(a.reason,'archive-unavailable');assert.equal(a.archive,corrupt);assert.equal(a.session,undefined);
  assert.equal(f.counts().owner,false);assert.equal(f.counts().writes,0);
  const b=await f.open();assert.equal(b.ok,true);await b.close();
});
test('profile failure never opens archive and old callers never receive archive field',async()=>{
  const f=fixture('corrupt');let calls=0;
  const a=await f.open({openArchive:()=>{calls++;return {ok:true};}});assert.equal(a.reason,'corrupt');assert.equal(calls,0);
  const g=fixture(),b=await g.open();assert.equal(Object.hasOwn(b,'archive'),false);await b.close();
});
test('archive opener exception releases lock and leaves durable storage untouched',async()=>{
  const f=fixture();const a=await f.open({openArchive(){throw Error('archive read denied');}});
  assert.equal(a.ok,false);assert.equal(a.reason,'unavailable');assert.equal(f.counts().owner,false);assert.equal(f.counts().writes,0);
});
test('unavailable locks never open archive and invalid opener cannot expose wallet',async()=>{
  const f=fixture();let calls=0;const a=await f.open({locks:undefined,openArchive(){calls++;}});
  assert.equal(a.reason,'lock-unavailable');assert.equal(calls,0);assert.equal(f.counts().reads,0);
  const b=await f.open({openArchive:null});assert.equal(b.reason,'archive-unavailable');assert.equal(b.session,undefined);assert.equal(f.counts().owner,false);
});
