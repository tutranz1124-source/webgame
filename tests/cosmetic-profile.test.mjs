import test from 'node:test';
import assert from 'node:assert/strict';
import { openCosmeticProfile, createCosmeticAuthority } from '../src/core/cosmetic-profile.mjs';
import { createPaidCosmeticCatalog, createCosmeticAvailability, legacySkinEntitlements, PAID_SKIN_DESIGNS } from '../src/core/cosmetic-catalog.mjs';
import { openProfile, PROFILE_KEY } from '../src/core/profile-save.ts';

const catalog=[{id:'test-amber',price:25},{id:'test-violet',price:40}];
function fixture(data={version:1,gold:100,revision:4},items=catalog,options) {
  let raw=data===null?null:JSON.stringify(data),writes=0,blocked=false,hook=null,readHook=null;
  const authority=createCosmeticAuthority('lobby');
  const storage={getItem(){if(readHook)readHook();return raw;},setItem(key,value){assert.equal(key,PROFILE_KEY);if(blocked)throw Error('quota');if(hook)hook();raw=value;writes++;}};
  const opened=openCosmeticProfile(storage,items,authority,PROFILE_KEY,options);
  return {opened,s:opened.session,storage,authority,get raw(){return raw;},get writes(){return writes;},
    block(value){blocked=value;},hook(fn){hook=fn;},readHook(fn){readHook=fn;}};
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
test('reload, later credits preserve metadata and direct spends are blocked; legacy reader fails closed',()=>{
  const f=fixture();f.s.purchase(f.s.quote('test-amber'));f.s.equip('test-amber');
  const reopened=openCosmeticProfile(f.storage,catalog,createCosmeticAuthority('lobby'));assert.equal(reopened.ok,true);
  const s=reopened.session;assert.equal(s.equippedCosmetic,'test-amber');assert.equal(s.wallet.credit(12),true);
  assert.equal(s.wallet.spend(2),false);assert.equal(s.profile.gold,87);assert.deepEqual(s.ownedCosmetics,['test-amber']);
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
  const f=fixture(),other=openCosmeticProfile(f.storage,catalog,createCosmeticAuthority('lobby')).session,q=other.quote('test-amber');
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

test('authority required, single-use, and practice cannot open persistent storage',()=>{
  const f=fixture();let reads=0;
  const storage={getItem(){reads++;return null;},setItem(){throw Error('unexpected write');}};
  for(const authority of [undefined,{},f.authority,createCosmeticAuthority('practice')]){
    assert.equal(openCosmeticProfile(storage,catalog,authority).reason,'unauthorized');
  }
  const revoked=createCosmeticAuthority('lobby');revoked.revoke();
  assert.equal(openCosmeticProfile(storage,catalog,revoked).reason,'unauthorized');
  assert.equal(reads,0);
  const failed=createCosmeticAuthority('lobby');
  assert.equal(openCosmeticProfile({getItem(){throw Error('unavailable');}},catalog,failed).reason,'unavailable');
  assert.equal(openCosmeticProfile(storage,catalog,failed).reason,'unauthorized');
});
test('combat and pause cannot shop, but combat credits remain available',()=>{
  const f=fixture(),q=f.s.quote('test-amber');
  for(const mode of ['combat','paused']){
    assert.equal(f.authority.setMode(mode),true);assert.equal(f.s.mode,mode);
    assert.equal(f.s.quote('test-amber'),null);assert.equal(f.s.purchase(q),false);
    assert.equal(f.s.equip('base'),false);assert.equal(f.s.wallet.spend(1),false);
  }
  assert.equal(f.writes,0);
  f.authority.setMode('combat');assert.equal(f.s.wallet.credit(2),true);
  f.authority.setMode('terminal');assert.equal(f.s.purchase(q),false);
  assert.equal(f.s.purchase(f.s.quote('test-amber')),true);assert.equal(f.s.wallet.balance,77);
});
test('mode roundtrip invalidates quote even without revision change',()=>{
  const f=fixture(),q=f.s.quote('test-amber');
  f.authority.setMode('paused');f.authority.setMode('lobby');
  assert.equal(f.s.profile.revision,4);assert.equal(f.s.purchase(q),false);
  const fresh=f.s.quote('test-amber');assert.equal(f.authority.setMode('lobby'),true);
  assert.equal(f.s.purchase(fresh),true);assert.equal(f.writes,1);
});
test('practice mode blocks every durable mutation and recovery',()=>{
  const f=fixture(),q=f.s.quote('test-amber');f.block(true);assert.equal(f.s.purchase(q),false);f.block(false);
  f.authority.setMode('practice');
  assert.equal(f.s.retryStorage(),false);assert.equal(f.s.wallet.credit(5),false);
  assert.equal(f.s.wallet.spend(5),false);assert.equal(f.s.purchase(q),false);assert.equal(f.s.equip('base'),false);
  assert.equal(f.writes,0);assert.equal(f.s.wallet.balance,100);
  f.authority.setMode('lobby');assert.equal(f.s.retryStorage(),true);assert.equal(f.s.purchase(q),false);
});
test('revocation disables old wallet and quote references permanently',()=>{
  const f=fixture(),q=f.s.quote('test-amber'),wallet=f.s.wallet;
  f.authority.revoke();assert.equal(f.authority.active,false);assert.equal(f.s.status,'lock-lost');
  assert.equal(f.authority.setMode('lobby'),false);assert.equal(wallet.credit(1),false);
  assert.equal(wallet.spend(1),false);assert.equal(f.s.quote('test-amber'),null);
  assert.equal(f.s.purchase(q),false);assert.equal(f.s.equip('base'),false);
  assert.equal(f.s.retryStorage(),false);assert.equal(f.writes,0);assert.equal(wallet.balance,100);
});
test('revocation or mode switch during CAS read blocks write before commit',()=>{
  const f=fixture(),q=f.s.quote('test-amber');f.readHook(()=>f.authority.revoke());
  assert.equal(f.s.purchase(q),false);assert.equal(f.s.status,'lock-lost');assert.equal(f.writes,0);
  const g=fixture(),r=g.s.quote('test-amber');g.readHook(()=>g.authority.setMode('combat'));
  assert.equal(g.s.purchase(r),false);assert.equal(g.s.status,'ready');assert.equal(g.writes,0);
  assert.equal(g.s.wallet.balance,100);
});
test('revocation after successful synchronous write retains committed state',()=>{
  const f=fixture(),q=f.s.quote('test-amber');f.hook(()=>f.authority.revoke());
  assert.equal(f.s.purchase(q),true);assert.equal(f.writes,1);assert.equal(f.s.wallet.balance,75);
  assert.deepEqual(f.s.ownedCosmetics,['test-amber']);assert.equal(f.s.status,'lock-lost');
  assert.equal(f.s.wallet.credit(1),false);
});
test('catalog is snapshotted and direct wallet spending cannot bypass purchase',()=>{
  const items=[{id:'test-amber',price:25}],f=fixture(undefined,items);
  items[0].price=1;items.push({id:'test-extra',price:1});
  assert.equal(f.s.quote('test-extra'),null);assert.equal(f.s.wallet.spend(25),false);
  assert.equal(f.s.quote('test-amber').price,25);assert.equal(f.s.purchase(f.s.quote('test-amber')),true);
  assert.equal(f.s.wallet.balance,75);
});

const evidence=(patch={})=>({durable:true,practice:false,victories:1,bestKills:100,discoveries:['shock-bubbles'],...patch});
test('paid catalog requires configured prices and actual supported visual keys',()=>{
  assert.deepEqual(createPaidCosmeticCatalog({},PAID_SKIN_DESIGNS.map(x=>x.visualKey)),[]);
  assert.deepEqual(createPaidCosmeticCatalog({'amber-chitin':100},[]),[]);
  const config={'amber-chitin':100,'violet-spore':200},items=createPaidCosmeticCatalog(config,['amber-chitin']);
  assert.equal(items.length,1);assert.equal(items[0].id,'amber-chitin');assert.equal(items[0].price,100);
  config['amber-chitin']=1;assert.equal(items[0].price,100);
  assert.equal(Object.isFrozen(items),true);assert.equal(Object.isFrozen(items[0]),true);
  assert.equal(Object.hasOwn(items[0],'damage'),false);assert.equal(Object.hasOwn(items[0],'stats'),false);
  for(const invalid of [{'conductive':1},{unknown:1},{'amber-chitin':0},{'amber-chitin':1.5}]){
    assert.throws(()=>createPaidCosmeticCatalog(invalid,[]),TypeError);
  }
});
test('legacy evidence preserves original unlock thresholds, never practice or non-durable evidence',()=>{
  assert.deepEqual(legacySkinEntitlements(evidence()),['conductive','survivor','predator']);
  assert.deepEqual(legacySkinEntitlements(evidence({durable:false})),[]);
  assert.deepEqual(legacySkinEntitlements(evidence({practice:true})),[]);
  assert.deepEqual(legacySkinEntitlements(evidence({victories:0,bestKills:99,discoveries:[]})),[]);
  assert.deepEqual(legacySkinEntitlements(evidence({victories:0,bestKills:100,discoveries:[]})),['predator']);
  assert.deepEqual(legacySkinEntitlements(null),[]);
});
test('legacy achievement equipment is free, never becomes paid ownership',()=>{
  const f=fixture();assert.equal(f.s.equip('survivor'),false);assert.equal(f.s.quote('survivor'),null);
  assert.equal(f.authority.updateLegacyEvidence(evidence()),true);
  assert.equal(f.s.equip('survivor'),true);assert.equal(f.s.wallet.balance,100);assert.equal(f.writes,1);
  assert.deepEqual(f.s.ownedCosmetics,[]);assert.equal(f.s.equippedCosmetic,'survivor');
  const authority=createCosmeticAuthority('lobby'),r=openCosmeticProfile(f.storage,catalog,authority);
  assert.equal(r.ok,true);assert.equal(r.session.equippedCosmetic,'base');assert.equal(r.session.profile.equippedCosmetic,'survivor');
  authority.updateLegacyEvidence(evidence());assert.equal(r.session.equippedCosmetic,'survivor');assert.equal(f.writes,1);
  authority.updateLegacyEvidence(null);assert.equal(r.session.equippedCosmetic,'base');assert.equal(f.writes,1);
  assert.equal(r.session.wallet.credit(1),true);assert.equal(r.session.profile.equippedCosmetic,'survivor');
});
test('paid and legacy entitlements coexist; evidence changes invalidate stale quotes',()=>{
  const f=fixture(),q=f.s.quote('test-amber');f.authority.updateLegacyEvidence(evidence());
  assert.equal(f.s.purchase(q),false);assert.equal(f.s.purchase(f.s.quote('test-amber')),true);
  assert.equal(f.s.equip('conductive'),true);assert.equal(f.s.wallet.balance,75);
  assert.deepEqual(f.s.ownedCosmetics,['test-amber']);assert.equal(f.s.equip('test-amber'),true);
  f.authority.updateLegacyEvidence(null);assert.equal(f.s.equippedCosmetic,'test-amber');
  f.authority.setMode('practice');assert.equal(f.authority.updateLegacyEvidence(evidence()),false);
  f.authority.revoke();assert.equal(f.authority.updateLegacyEvidence(evidence()),false);
});
test('unsupported art never sells; mapped catalog uses exact configured price',()=>{
  const items=createPaidCosmeticCatalog({'amber-chitin':40,'violet-spore':30},['amber-chitin']),f=fixture(undefined,items);
  assert.equal(f.s.quote('violet-spore'),null);assert.equal(f.s.purchase(f.s.quote('amber-chitin')),true);
  assert.equal(f.s.wallet.balance,60);assert.deepEqual(f.s.ownedCosmetics,['amber-chitin']);
  assert.equal(f.s.equip('amber-chitin'),true);
});

test('retired sale retains owned supported equipment and repricing never charges again',()=>{
  const config=createCosmeticAvailability({},['amber-chitin']);
  const f=fixture({version:2,gold:100,revision:4,ownedCosmetics:['amber-chitin'],equippedCosmetic:'amber-chitin'},config.catalog,config);
  assert.equal(f.s.selectedCosmetic,'amber-chitin');assert.equal(f.s.equippedCosmetic,'amber-chitin');
  assert.deepEqual(f.s.equippableCosmetics,['base','amber-chitin']);assert.equal(f.s.quote('amber-chitin'),null);
  assert.equal(f.s.equip('base'),true);assert.equal(f.s.equip('amber-chitin'),true);
  assert.equal(f.s.wallet.balance,100);assert.equal(f.writes,2);
  const repriced=createCosmeticAvailability({'amber-chitin':999},['amber-chitin']);
  const r=openCosmeticProfile(f.storage,repriced.catalog,createCosmeticAuthority('lobby'),PROFILE_KEY,repriced).session;
  assert.equal(r.equippedCosmetic,'amber-chitin');assert.equal(r.quote('amber-chitin'),null);assert.equal(r.wallet.balance,100);
});
test('unsupported owned visual falls back without deleting ownership or selected intent',()=>{
  const data={version:2,gold:100,revision:4,ownedCosmetics:['amber-chitin'],equippedCosmetic:'amber-chitin'};
  const f=fixture(data,[],{renderableIds:[]});
  assert.equal(f.s.equippedCosmetic,'base');assert.equal(f.s.selectedCosmetic,'amber-chitin');
  assert.deepEqual(f.s.ownedCosmetics,['amber-chitin']);assert.deepEqual(f.s.equippableCosmetics,['base']);
  assert.equal(f.s.equip('amber-chitin'),false);assert.equal(f.writes,0);
  assert.equal(f.s.wallet.credit(2),true);assert.equal(JSON.parse(f.raw).equippedCosmetic,'amber-chitin');
  const r=openCosmeticProfile(f.storage,[],createCosmeticAuthority('lobby'),PROFILE_KEY,{renderableIds:['amber-chitin']}).session;
  assert.equal(r.equippedCosmetic,'amber-chitin');assert.equal(r.wallet.balance,102);assert.equal(f.writes,1);
});
test('renderer support does not grant ownership and unsupported sale cannot debit',()=>{
  const f=fixture(undefined,[{id:'amber-chitin',price:25}],{renderableIds:['violet-spore']});
  assert.deepEqual(f.s.renderableCosmetics,['base','violet-spore']);assert.deepEqual(f.s.equippableCosmetics,['base']);
  assert.equal(f.s.quote('amber-chitin'),null);assert.equal(f.s.equip('violet-spore'),false);
  assert.equal(f.s.purchase({id:'amber-chitin',price:25,revision:4}),false);assert.equal(f.s.wallet.balance,100);assert.equal(f.writes,0);
});
test('legacy achievement entitlement and renderer support are independent',()=>{
  const f=fixture(undefined,[],{renderableIds:['survivor']});f.authority.updateLegacyEvidence(evidence());
  assert.deepEqual(f.s.legacyEntitlements,['conductive','survivor','predator']);
  assert.deepEqual(f.s.equippableCosmetics,['base','survivor']);assert.equal(f.s.equip('conductive'),false);
  assert.equal(f.s.equip('survivor'),true);assert.equal(f.s.wallet.balance,100);
  f.authority.updateLegacyEvidence(null);assert.equal(f.s.equippedCosmetic,'base');assert.equal(f.s.selectedCosmetic,'survivor');
  f.authority.updateLegacyEvidence(evidence());assert.equal(f.s.equippedCosmetic,'survivor');assert.equal(f.writes,1);
});
test('availability snapshots are immutable and unknown visual keys do not create items',()=>{
  const supported=['amber-chitin','survivor','unknown'];const prices={'amber-chitin':25};
  const config=createCosmeticAvailability(prices,supported);supported.length=0;prices['amber-chitin']=1;
  assert.deepEqual(config.renderableIds,['base','survivor','amber-chitin']);assert.equal(config.catalog[0].price,25);
  assert.ok(Object.isFrozen(config)&&Object.isFrozen(config.renderableIds)&&Object.isFrozen(config.catalog));
  const mutable=['amber-chitin'];const f=fixture(undefined,config.catalog,{renderableIds:mutable});mutable.push('violet-spore');mutable.shift();
  assert.deepEqual(f.s.renderableCosmetics,['base','amber-chitin']);assert.ok(Object.isFrozen(f.s.equippableCosmetics));
  assert.equal(f.s.purchase(f.s.quote('amber-chitin')),true);
  for(const invalid of [null,{}, {renderableIds:['BAD ID']},{renderableIds:[1]}])
    assert.throws(()=>fixture(undefined,[],invalid),TypeError);
  assert.throws(()=>createCosmeticAvailability({},[1]),TypeError);
});
