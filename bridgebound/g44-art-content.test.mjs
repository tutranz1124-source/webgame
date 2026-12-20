import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundStoneback} from '../experiments/three-lab/creature/bridgebound-stoneback-model.mjs';
import {createBridgeboundCrawler} from '../experiments/three-lab/creature/bridgebound-crawler-model.mjs';
import {createG22Markers} from './g22-expedition-view.mjs';
import {createG21Markers} from './g21-content-view.mjs';
import {createCombatIdentityMarkers} from './g37-combat-identity-view.mjs';
import {evolvedContactVariant} from './g20-combat-cues.mjs';
import {createReforgedImpacts} from './g18-impact-vfx.mjs';
import {BossMechanics,bossStyle,BOSS_STYLES} from './g16-pins/a/src/core/bridgebound-g38-boss.ts';
import {G21Progression} from './g16-pins/a/src/core/bridgebound-g21.ts';
import {G21_CHARMS,G21_CONTRACTS,g21IncomingBonus} from './g16-pins/a/src/core/bridgebound-g21-meta.ts';
import {G22Expedition,G22_STOCK} from './g16-pins/a/src/core/bridgebound-g22.ts';

const noop=()=>{},p={x:600,y:600},bounds={minX:330,maxX:870,minZ:460,maxZ:740};

test('G44 Stoneback uses PBR materials, wrist cuffs and phase-reactive glow',()=>{
 const sb=createBridgeboundStoneback(THREE);
 const plate=sb.root.getObjectByName('stoneback-carapace');
 const eye=sb.root.getObjectByName('stoneback-eye-1');
 assert.ok(plate.material.isMeshPhysicalMaterial);
 assert.ok(sb.root.getObjectByName('stoneback-dorsal-crest'));
 assert.ok(sb.root.getObjectByName('stoneback-arm-1-cuff'));
 const base={runId:'g44',actorId:1,tick:1,root:[600,0,600],yaw:0,phase:'idle',brace:0,armRaise:0,slamDrive:0,recoveryExposure:0,stagger:0,step:0};
 assert.equal(sb.update(base),true);
 const idleIntensity=eye.material.emissiveIntensity;
 assert.equal(sb.update({...base,tick:2,phase:'windup',armRaise:.9,slamDrive:.6}),true);
 assert.ok(eye.material.emissiveIntensity>idleIntensity);
 assert.equal(sb.update({...base,tick:3,phase:'stagger',stagger:.8}),true);
 assert.equal(eye.material.emissive.getHex(),0x88f0cc);
 sb.dispose();
});

test('G44 Crawler uses PBR carapace and emissive eyes with clean disposal',()=>{
 const crawler=createBridgeboundCrawler(THREE,mergeGeometries);
 const core=crawler.root.getObjectByName('crawler-core');
 const eye=crawler.root.getObjectByName('crawler-eye-0');
 assert.ok(core.material.isMeshPhysicalMaterial);
 assert.ok(core.material.clearcoat>0);
 assert.ok(eye.material.emissiveIntensity>0);
 crawler.dispose();
});

test('G44 scenery braziers, region atmosphere, boss aura and combat VFX cues dispose cleanly',()=>{
 const scene=new THREE.Scene();const origBg=new THREE.Color(0x12151b);scene.background=origBg;
 const g22=createG22Markers(THREE,scene),x=new G22Expedition(0);
 x.advance(5400,p,bounds,12,noop,()=>false);
 const snap={status:'running',tick:5400,bounds,player:{position:p},creatures:[{id:2,state:'active',radius:14,position:p}],idle:{endless:true},
  bossMechanics:[{actorId:2,style:'dreadknight',name:BOSS_STYLES.dreadknight.name,phase:3,poise:3,threshold:7,pending:false,exposed:false,enraged:true}],
  expedition:x.snapshot(5400,p,true),contentProgression:{abilities:[],hazards:[],objective:{kind:'supply',position:p,radius:28,progress:0,required:1}}};
 g22.update(snap);
 assert.ok(scene.getObjectByName('g44-bridge-braziers').visible);
 assert.notEqual(scene.background,origBg);
 g22.dispose();assert.equal(scene.background,origBg);assert.equal(scene.children.length,0);
 const idm=createCombatIdentityMarkers(THREE,scene);idm.update(snap);
 const aura=scene.getObjectByName('g44-boss-aura');assert.ok(aura.visible);
 assert.equal(aura.material.color.getHex(),0xff5a3d);
 idm.update({...snap,bossMechanics:[{...snap.bossMechanics[0],exposed:true}]});
 assert.equal(aura.material.color.getHex(),0x8effd4);
 idm.dispose();assert.equal(scene.children.length,0);
 const g21=createG21Markers(THREE,scene);g21.update(snap);g21.dispose();assert.equal(scene.children.length,0);
 const fx=createReforgedImpacts(THREE,scene,{deferDraw:true});
 const baseSnap={runId:'g44-fx',tick:0,status:'running',combatEvolution:{profile:'g20'}};
 const hit=(id,extra)=>({kind:'contact',runId:'g44-fx',eventId:id,tick:id,attackId:id,windowId:0,definitionId:'gauntletStraight',result:'hit',hpDamage:10,sourceId:0,targetId:5,direction:{x:1,y:0},targetPosition:p,...extra});
 assert.equal(evolvedContactVariant(baseSnap,hit(1,{timedCounterBonus:4}),[]),'timedCounter');
 assert.equal(evolvedContactVariant(baseSnap,hit(2,{bossExposureBonus:5}),[]),'bossBreak');
 assert.equal(evolvedContactVariant(baseSnap,hit(3,{chainBonus:6}),[]),'chainFinisher');
 fx.update(baseSnap,[]);fx.update({...baseSnap,tick:1},[hit(1,{timedCounterBonus:4})]);fx.flush();
 assert.equal(fx.diagnostics().rows[0].style,'timedCounter');
 fx.dispose();assert.equal(scene.children.length,0);
});

test('G44 Dreadknight boss, new charms, Cataclysm Oath and expanded merchant stock',()=>{
 assert.equal(bossStyle(25,false),'dreadknight');
 assert.equal(bossStyle(75,false),'dreadknight');
 assert.equal(bossStyle(50,true),'guardian');
 const bm=new BossMechanics();bm.enter(9,25,false,100,100,noop);
 assert.equal(bm.snapshot(0)[0].threshold,7);assert.equal(bm.armor(9,1,100),6);
 bm.enter(9,25,false,55,100,noop);assert.equal(bm.hazard(9),'guardianPulse');
 bm.cast(9);assert.equal(bm.hazard(9),'guardianRing');
 bm.enter(9,25,false,25,100,noop);assert.equal(bm.attackBonus(9),7);

 assert.ok(G21_CHARMS.tempo&&G21_CHARMS.vanguard&&G21_CONTRACTS.cataclysm);
 assert.equal(g21IncomingBonus(20,'cataclysm'),10);
 const tempo=new G21Progression(0,'warGauntlets',{charm:'tempo',contract:'cataclysm'});
 tempo.use(1,'dash',noop);tempo.use(1,'weaponArt',noop);tempo.use(1,'brace',noop);
 assert.equal(tempo.snapshot(1,true).abilities[0].readyTick,221);
 assert.equal(tempo.snapshot(1,true).abilities[2].readyTick,811);
 assert.equal(tempo.brace(2,20),4);
 const vanguard=new G21Progression(0,'warGauntlets',{charm:'vanguard',contract:'standard'});
 vanguard.use(1,'brace',noop);
 assert.equal(vanguard.snapshot(1,true).abilities[1].readyTick,571);
 assert.equal(vanguard.commit(2).edge,2);

 assert.ok(G22_STOCK.tonic&&G22_STOCK.oil);
 const exp=new G22Expedition(5),heals=[];
 for(let i=0;i<15;i++)exp.onKill(i+1,false,false,noop);
 exp.advance(1800,p,bounds,12,noop,()=>false);
 const m=exp.snapshot(1800,p,true).merchant;
 assert.ok(m.options.includes('tonic')&&m.options.includes('oil'));
 assert.equal(exp.purchase(1801,{runId:'r',sequence:m.sequence,id:'tonic'},m.position,noop,n=>heals.push(n)),true);
 assert.deepEqual(heals,[28]);
 assert.equal(exp.purchase(1802,{runId:'r',sequence:m.sequence,id:'oil'},m.position,noop,noop),true);
 assert.equal(exp.rank('edge'),1);assert.equal(exp.rank('art'),1);
});
