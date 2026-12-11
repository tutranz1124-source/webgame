import test from 'node:test';
import assert from 'node:assert/strict';
import { openCosmeticProfile } from '../src/core/cosmetic-profile.mjs';
import { openProfile, PROFILE_KEY } from '../src/core/profile-save.ts';

const catalog=[{id:'test-amber',price:25},{id:'test-violet',price:40}];
function fixture(data={version:1,gold:100,revision:4},items=catalog) {
  let raw=data===null?null:JSON.stringify(data),writes=0,blocked=false,hook=null;
  const storage={getItem(){return raw;},setItem(key,value){assert.equal(key,PROFILE_KEY);if(blocked)throw Error('quota');if(hook)hook();raw=value;writes++;}};
  const opened=openCosmeticProfile(storage,items);
  return {opened,s:opened.session,storage,get raw(){return raw;},get writes(){return writes;},
    block(value){blocked=value;},hook(fn){hook=fn;}};
}
test('v0 lazy migration and v1 credit do not create cosmetic schema',()=>{
  const f=fixture({version:0,gold:100});assert.equal(f.opened.migrationPending,true);assert.equal(f.writes,0);
  assert.equal(f.s.wallet.credit(5),true);assert.deepEqual(JSON.parse(f.raw),{version:1,gold:105,revision:1});
});
test('purchase commits exact debit and ownership in one write; equip separate',()=>{
  const f=fixture();const q=f.s.quote('test-amber');assert.equal(Object.isFrozen(q),true);
  assert.equal(f.s.purchase(q),true);assert.equal(f.writes,1);assert.equal(f.s.wallet.balance,75);
  assert.deepEqual(JSON.parse(f.raw),{version:2,revision:5,gold:75,ownedCosmetics:['test-amber'],equippedCosmetic:'base'});
  assert.equal(f.s.equip('test-amber'),true);assert.equal(f.writes,2);assert.equal(f.s.wallet.balance,75);
  assert.equal(f.s.equip('test-amber'),true);assert.equal(f.writes,2);
  assert.equal(f.s.equip('base'),true);assert.equal(f.writes,3);
});
test('reload, later credits and spends preserve metadata; legacy reader fails closed',()=>{
  const f=fixture();f.s.purchase(f.s.quote('test-amber'));f.s.equip('test-amber');
  const reopened=openCosmeticProfile(f.storage,catalog);assert.equal(reopened.ok,true);
  const s=reopened.session;assert.equal(s.equippedCosmetic,'test-amber');assert.equal(s.wallet.credit(12),true);
  assert.equal(s.wallet.spend(2),true);assert.equal(s.profile.gold,85);assert.deepEqual(s.ownedCosmetics,['test-amber']);
  const old=openProfile(f.storage);assert.equal(old.ok,false);assert.equal(old.reason,'unsupported-version');assert.equal(old.raw,f.raw);
  assert.equal(Object.isFrozen(s.profile),true);assert.equal(Object.isFrozen(s.profile.ownedCosmetics),true);
});
test('insufficient, unknown, forged, cross-session, stale and duplicate quotes never debit',()=>{
  const f=fixture({version:1,gold:30,revision:4}),other=fixture({version:1,gold:30,revision:4});
  assert.equal(f.s.quote('missing'),null);assert.equal(f.s.purchase(f.s.quote('test-violet')),false);
  const q=f.s.quote('test-amber');assert.equal(f.s.purchase({...q}),false);assert.equal(f.s.purchase(other.s.quote('test-amber')),false);
  assert.equal(f.s.equip('test-amber'),false);assert.equal(f.writes,0);
  f.s.wallet.credit(1);assert.equal(f.s.purchase(q),false);assert.equal(f.s.purchase(f.s.quote('test-amber')),true);
  assert.equal(f.s.purchase(q),false);assert.equal(f.s.quote('test-amber'),null);assert.equal(f.s.wallet.balance,6);assert.equal(f.writes,2);
});
test('quota failure has no partial ownership/debit; recovery never replays purchase',()=>{
  const f=fixture(),q=f.s.quote('test-amber');f.block(true);
  assert.equal(f.s.purchase(q),false);assert.equal(f.s.status,'write-failed');assert.equal(f.s.wallet.balance,100);
  assert.deepEqual(f.s.ownedCosmetics,[]);assert.equal(f.s.retryStorage(),false);assert.equal(f.writes,0);
  f.block(false);assert.equal(f.s.retryStorage(),true);assert.equal(f.s.wallet.balance,100);assert.deepEqual(f.s.ownedCosmetics,[]);
  assert.equal(f.s.purchase(q),true);assert.equal(f.s.wallet.balance,75);
});
test('stale storage session conflicts without overwrite',()=>{
  const f=fixture(),other=openCosmeticProfile(f.storage,catalog).session,q=other.quote('test-amber');
  f.s.wallet.credit(2);const raw=f.raw;assert.equal(other.purchase(q),false);assert.equal(other.status,'conflict');
  assert.equal(other.wallet.balance,100);assert.equal(other.retryStorage(),false);assert.equal(f.raw,raw);
});
test('equip failure and storage callback reentry leave atomic state',()=>{
  const f=fixture();const q=f.s.quote('test-amber');f.hook(()=>{
    assert.equal(f.s.purchase(q),false);assert.equal(f.s.wallet.credit(7),false);assert.equal(f.s.retryStorage(),false);
  });
  assert.equal(f.s.purchase(q),true);f.hook(null);f.block(true);
  assert.equal(f.s.equip('test-amber'),false);assert.equal(f.s.equippedCosmetic,'base');assert.equal(f.s.wallet.balance,75);
  f.block(false);assert.equal(f.s.retryStorage(),true);
  f.hook(()=>{assert.equal(f.s.wallet.credit(1),false);assert.equal(f.s.equip('test-amber'),false);});
  assert.equal(f.s.equip('test-amber'),true);assert.equal(f.s.wallet.balance,75);
});
test('revision exhausted, invalid catalog and corrupt ownership fail closed',()=>{
  const f=fixture({version:1,gold:100,revision:Number.MAX_SAFE_INTEGER});
  assert.equal(f.s.purchase(f.s.quote('test-amber')),false);assert.equal(f.s.status,'revision-exhausted');assert.equal(f.writes,0);
  assert.throws(()=>fixture(undefined,[{id:'base',price:2}]),TypeError);
  assert.throws(()=>fixture(undefined,[{id:'test-amber',price:0}]),TypeError);
  assert.throws(()=>fixture(undefined,[catalog[0],catalog[0]]),TypeError);
  for(const data of [{version:2,gold:100,revision:1,ownedCosmetics:['test-amber','test-amber'],equippedCosmetic:'base'},
    {version:2,gold:100,revision:1,ownedCosmetics:[],equippedCosmetic:'test-amber'},
    {version:2,gold:100,revision:1,ownedCosmetics:['conductive'],equippedCosmetic:'base'}]) {
    const bad=fixture(data);assert.equal(bad.opened.ok,false);assert.equal(bad.opened.reason,'corrupt');assert.equal(bad.writes,0);
  }
});
test('retired catalog IDs retain durable ownership and use safe display fallback',()=>{
  const f=fixture({version:2,gold:100,revision:4,ownedCosmetics:['retired-skin'],equippedCosmetic:'retired-skin'});
  assert.equal(f.s.equippedCosmetic,'base');assert.deepEqual(f.s.ownedCosmetics,['retired-skin']);
  assert.equal(f.s.wallet.credit(1),true);assert.equal(JSON.parse(f.raw).equippedCosmetic,'retired-skin');
  assert.equal(f.s.equip('base'),true);assert.deepEqual(f.s.ownedCosmetics,['retired-skin']);
});
test('empty profile stays unwritten until transaction and snapshots cannot mutate',()=>{
  const f=fixture(null);assert.equal(f.writes,0);assert.equal(f.s.wallet.balance,0);
  assert.equal(f.s.wallet.credit(25),true);assert.equal(f.s.purchase(f.s.quote('test-amber')),true);
  assert.throws(()=>f.s.ownedCosmetics.push('test-violet'),TypeError);
  assert.equal(f.s.wallet.balance,0);assert.equal(f.writes,2);
});
