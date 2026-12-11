import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareLegacyProfileRollback,openCosmeticProfile,createCosmeticAuthority} from '../src/core/cosmetic-profile.mjs';
import {openProfile} from '../src/core/profile-save.ts';
function fixture(raw){let writes=0;return {get raw(){return raw},get writes(){return writes},getItem(){return raw},setItem(k,v){raw=v;writes++}};}
test('actual purchased and retired ownership prevents lossy downgrade without changing bytes or wallet',()=>{
 const s=fixture('{"version":1,"revision":4,"gold":100}'),a=createCosmeticAuthority('lobby');
 const p=openCosmeticProfile(s,[{id:'amber-chitin',price:25}],a).session;
 assert.equal(p.purchase(p.quote('amber-chitin')),true);assert.equal(p.equip('amber-chitin'),true);
 const raw=s.raw,writes=s.writes;a.revoke();
 const r=prepareLegacyProfileRollback(raw);assert.equal(r.ok,false);assert.equal(r.reason,'paid-ownership');assert.equal(r.originalRaw,raw);
 assert.deepEqual(r.ownedCosmetics,['amber-chitin']);assert.equal(r.selectedCosmetic,'amber-chitin');
 assert.equal(s.raw,raw);assert.equal(s.writes,writes);assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.ownedCosmetics));
 assert.equal(openProfile(s).reason,'unsupported-version');
 const reopened=openCosmeticProfile(s,[],createCosmeticAuthority('lobby'),undefined,{renderableIds:['amber-chitin']}).session;
 assert.equal(reopened.wallet.balance,75);assert.equal(reopened.equippedCosmetic,'amber-chitin');
 assert.equal(prepareLegacyProfileRollback(s.raw).reason,'paid-ownership');
});
test('empty paid ownership projection preserves exact Gold and revision, discloses omitted free selection',()=>{
 const raw='{"version":2,"revision":9,"gold":77,"ownedCosmetics":[],"equippedCosmetic":"survivor"}';
 const r=prepareLegacyProfileRollback(raw);assert.equal(r.ok,true);assert.equal(r.originalRaw,raw);assert.equal(r.omittedSelection,'survivor');
 const copy=fixture(r.legacyRaw),old=openProfile(copy);assert.equal(old.ok,true);
 assert.equal(old.session.wallet.balance,77);assert.equal(old.session.profile.revision,9);assert.equal(copy.writes,0);
 const fresh=openCosmeticProfile(copy,[],createCosmeticAuthority('lobby')).session;
 assert.equal(fresh.selectedCosmetic,'base');assert.equal(fresh.wallet.balance,77);
});
test('legacy versions remain byte-identical and malformed or unsupported profiles fail closed',()=>{
 for(const raw of [' { "version":0,"gold":12 } ','{"version":1,"revision":4,"gold":12}']){
  const r=prepareLegacyProfileRollback(raw);assert.equal(r.ok,true);assert.equal(r.legacyRaw,raw);assert.equal(r.originalRaw,raw);assert.equal(r.omittedSelection,null);
 }
 for(const raw of ['{','null','{"version":2,"gold":1,"revision":0,"ownedCosmetics":["base"],"equippedCosmetic":"base"}','{"version":2,"gold":1,"revision":0,"ownedCosmetics":[],"equippedCosmetic":"amber-chitin"}','{"version":2,"gold":-1,"revision":0,"ownedCosmetics":[],"equippedCosmetic":"base"}']){
  const r=prepareLegacyProfileRollback(raw);assert.equal(r.ok,false);assert.equal(r.reason,'corrupt');assert.equal(r.originalRaw,raw);
 }
 assert.equal(prepareLegacyProfileRollback('{"version":3}').reason,'unsupported-version');assert.equal(prepareLegacyProfileRollback(null).reason,'missing');
});
