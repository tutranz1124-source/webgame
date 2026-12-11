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

const ARCHIVE='mutation-mayhem:run-archive';
function archiveFixture({walletRaw=null,archiveRaw=null}={}){
 const values=new Map([[PROFILE_LOCK_NAME,walletRaw],[ARCHIVE,archiveRaw]]),calls=[];
 let owner=false,guard;
 const locks={async request(key,options,cb){assert.equal(key,PROFILE_LOCK_NAME);calls.push('lock');if(owner)return cb(null);owner=true;try{return await cb({name:key});}finally{owner=false;}}};
 const storage={getItem(k){assert.equal(owner,true);calls.push('read:'+k);return values.get(k)??null;},setItem(k,v){assert.equal(owner,true);calls.push('write:'+k);values.set(k,v);}};
 const openProfile=(s,k)=>{const raw=s.getItem(k);return raw==='corrupt'?{ok:false,reason:'corrupt',raw}:{ok:true,session:{status:'ready'},migrationPending:false};};
 const openArchive=(s,k)=>{guard=s;const raw=s.getItem(k);return raw==='corrupt'?{ok:false,reason:'corrupt',raw}:{ok:true,session:{read:()=>s.getItem(k),write:v=>s.setItem(k,v)}};};
 const open=overrides=>openProfileHost({locks,getStorage:()=>storage,openProfile,openArchive,archiveKey:ARCHIVE,...overrides});
 return {open,calls,values,get guard(){return guard;},get owner(){return owner;}};
}
test('archive uses the profile lock once and blocks competing tabs before archive reads',async()=>{
 const f=archiveFixture(),p=await f.open();assert.equal(p.ok,true);assert.equal(p.archive.ok,true);
 assert.deepEqual(f.calls,['lock','read:'+PROFILE_LOCK_NAME,'read:'+ARCHIVE]);
 assert.equal((await f.open()).reason,'lock-busy');
 p.archive.session.write('archive-only');assert.equal(f.values.get(PROFILE_LOCK_NAME),null);
 assert.equal(p.archive.session.read(),'archive-only');await p.close();assert.equal(f.owner,false);
});
test('archive references cannot access wallet or other keys, including after close',async()=>{
 const f=archiveFixture(),p=await f.open();
 for(const key of [PROFILE_LOCK_NAME,'other']){assert.throws(()=>f.guard.getItem(key),/Unexpected archive key/);assert.throws(()=>f.guard.setItem(key,'bad'),/Unexpected archive key/);}
 const closing=p.close();assert.throws(()=>p.archive.session.write('late'),/ownership ended/);assert.throws(()=>p.archive.session.read(),/ownership ended/);await closing;
 assert.equal(f.values.get(ARCHIVE),null);assert.equal(f.values.get(PROFILE_LOCK_NAME),null);
});
test('corrupt archive is returned untouched without destroying healthy wallet session',async()=>{
 const f=archiveFixture({archiveRaw:'corrupt'}),p=await f.open();assert.equal(p.ok,true);assert.deepEqual(p.archive,{ok:false,reason:'corrupt',raw:'corrupt'});
 assert.equal(f.values.get(ARCHIVE),'corrupt');assert.equal(p.active,true);await p.close();
});
test('failed wallet and invalid archive config never open archive',async()=>{
 const f=archiveFixture({walletRaw:'corrupt'});assert.equal((await f.open()).reason,'corrupt');assert.deepEqual(f.calls,['lock','read:'+PROFILE_LOCK_NAME]);assert.equal(f.owner,false);
 const g=archiveFixture(),p=await g.open({archiveKey:PROFILE_LOCK_NAME});assert.equal(p.archive.reason,'invalid-archive-config');assert.deepEqual(g.calls,['lock','read:'+PROFILE_LOCK_NAME]);await p.close();
});
test('archive initialization throw is isolated and no archive is opened by default',async()=>{
 const f=archiveFixture(),p=await f.open({openArchive(){throw Error('blocked');}});assert.equal(p.archive.reason,'unavailable');await p.close();
 const g=archiveFixture(),q=await g.open({openArchive:null});assert.equal('archive' in q,false);assert.deepEqual(g.calls,['lock','read:'+PROFILE_LOCK_NAME]);await q.close();
});
