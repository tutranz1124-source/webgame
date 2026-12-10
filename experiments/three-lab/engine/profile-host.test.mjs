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
