import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {openRunArchive} from '../src/core/run-archive.ts';
import {openCosmeticProfile,createCosmeticAuthority} from '../src/core/cosmetic-profile.mjs';
import {createCosmeticAvailability} from '../src/core/cosmetic-catalog.mjs';

test('isolated opt-in defeat settlement, contribution totals, archive unlock and cosmetic purchase share one truthful flow',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const config=createCosmeticAvailability({'amber-chitin':2},['amber-chitin']);
 const authority=createCosmeticAuthority('lobby'),opened=openCosmeticProfile(storage,config.catalog,authority,undefined,config);
 assert.equal(opened.ok,true);const profile=opened.session,archive=openRunArchive(storage).session,id=archive.beginRun().id;
 authority.setMode('combat');const s=new VisualCombat(true,profile.wallet,true,false,{cosmeticOnlyGold:true,settleDefeatGold:true,chitinBlades:true},true,true);
 s.setPause('start',false);s.progression.spit=0;s.progression.chitinBlades=1;
 s.enemies.push({id:100,x:706,y:600,hp:1});s.updateChitinBlades(0);
 assert.equal(s.combatContributions.bySource.chitinBlades.kills,1);assert.equal(s.combatContributions.total.kills,s.kills);
 assert.equal(s.gold,0);s.hp=1;s.hurtPlayer(8,{x:620,y:600},'contact','contact');
 assert.equal(s.settlementOutcome,'defeat');assert.equal(s.runReport,null);assert.equal(profile.quote('amber-chitin'),null);
 assert.equal(s.settleRun(),true);assert.equal(s.gold,2);assert.equal(s.settleRun(),false);
 assert.equal(archive.stageRun(id,s.runReport),'ok');assert.equal(archive.readUnlockEvidence(false).evidence.bestKills,0);
 assert.equal(archive.commitStaged(),'ok');assert.equal(archive.readUnlockEvidence(false).evidence.bestKills,1);
 authority.setMode('terminal');assert.equal(authority.updateLegacyEvidence(archive.readUnlockEvidence(false).evidence),true);
 assert.equal(profile.purchase(profile.quote('amber-chitin')),true);assert.equal(profile.equip('amber-chitin'),true);
 assert.equal(profile.wallet.balance,0);assert.equal(s.runReport.result.walletBalance,2);
 assert.equal(archive.snapshot.totalRuns,1);assert.equal(archive.snapshot.entries[0].goldCollected,2);
 authority.revoke();assert.equal(profile.wallet.credit(1),false);
 const retired=createCosmeticAvailability({},['amber-chitin']),reopened=openCosmeticProfile(storage,retired.catalog,createCosmeticAuthority('lobby'),undefined,retired).session;
 assert.equal(reopened.equippedCosmetic,'amber-chitin');assert.equal(reopened.quote('amber-chitin'),null);
});
