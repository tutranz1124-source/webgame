import {createContactTraceReader} from './engine/contact-trace-host.mjs';
import {combatTraceEnabled,traceTargets,traceActor,createCombatTrace} from './engine/combat-trace-host.mjs';
import {bridgePracticeEnabled,bridgeCoreOptions,createBridgeHost,bridgeObservation,bridgeAutoMode,bridgeOpeningOptions,bridgeSizeOptions,bridgeDeckLabel} from './engine/bridge-practice-host.mjs';
import {createFocusedBattlefield} from './world/focused-battlefield.mjs';
import {spinePracticeEnabled,spineCoreOptions,emptySpineEvidence,observeSpineReceipts} from './engine/spine-practice-host.mjs';
import {createReturningSpineArt} from './creature/returning-spine-art.mjs';
import {duelCameraEnabled,duelDiagnosticsEnabled,duelCameraTarget,combatCameraOffset} from './engine/duel-camera.mjs';
import {pistonPracticeEnabled,pistonCoreOptions,pistonHandClearance,PISTON_PROTECTED_RADIUS_FACTOR} from './engine/piston-practice-host.mjs';
import {createPistonWristHost} from './engine/piston-wrist-host.mjs';
import {availableSelectableStarterWeapons} from '../../src/core/xp-weapon-registry.ts';
import {sampleArsenalFrame} from './creature/animation/arsenal-frame.mjs';
import {createPistonHandArt} from './creature/piston-hand-art.mjs';
import {crowdedHeroReviewStatus} from './engine/crowded-hero-review.mjs';
import {inspectPosedArmPacket} from './engine/humanoid-posed-clearance.mjs';
import {humanoidJointDeformationEnabled,inspectLiveHumanoidMesh} from './engine/humanoid-joint-deformation.mjs';
import {selectLiveHumanoidPalette,pigmentSignature} from './engine/humanoid-live-palette.mjs';
import {humanoidTalonsEnabled,createHumanoidTalonsHost,extremityFloorBottom} from './engine/humanoid-talons-host.mjs';
import {humanoidLiveHeadEnabled,createHumanoidLiveHeadHost} from './engine/humanoid-live-head.mjs';
import {humanoidLiveArmsEnabled,selectHumanoidLiveArms,articulatedArmAnchors} from './engine/humanoid-live-arms.mjs';
import {humanoidBipedEnabled,createHumanoidBipedHost} from './engine/humanoid-biped-host.mjs';
import {humanoidLiveTorsoEnabled} from './engine/humanoid-live-torso.mjs';
import {applyHumanoidTorsoPigment} from './creature/hero-humanoid-study.mjs';
import {humanoidJointReviewEnabled,createHumanoidJointReview} from './engine/humanoid-joint-review.mjs';
import {warningPerimeterEnabled,createWarningPerimeter} from './engine/warning-perimeter-host.mjs';
import {pilotLinksEnabled,capturePilotBatches} from './engine/pilot-links-host.mjs';
import {combatContrastEnabled,combatPalette,sweepOpacity,combatMaterialEvidence} from './engine/combat-contrast-host.mjs';
import {arenaContrastEnabled,createArenaContrast} from './engine/arena-contrast-host.mjs';
import {heroFramingEnabled,heroDangerEnabled,heroDangerContext,heroThreatContext,heroFramingTarget,sampleHeroFraming,projectedHeroBounds} from './engine/hero-framing-host.mjs';
import {cameraFraming,sampleCamera,heroReviewConfig} from './engine/camera-framing.mjs';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {createFocusedEnemyBank} from './creature/focused-enemy-art.mjs';
import {createFocusedEnemyVisual} from './creature/focused-enemy-visual.mjs';
import {focusedEnemyReviewEnabled,focusedEnemyRoots,focusedEnemyCritical} from './engine/focused-enemy-host.mjs';
import {createFocusedEnemyLimbAdapter} from './creature/focused-enemy-limb-adapter.mjs';
import {focusedLimbEnabled,focusedLimbFrame} from './engine/focused-limb-host.mjs';
import {velocityReviewEnabled,sampleLiveVelocity,resetLiveVelocity} from './engine/velocity-posture-host.mjs';
import {layerReviewEnabled,sampleEnemyLayer,resetEnemyLayer} from './engine/combat-layer-host.mjs';
import {meleePostureEnabled} from './engine/weapon-posture-host.mjs';
import {enemyMinimalEnabled,selectEnemySurface} from './engine/enemy-minimal-host.mjs';
import { anatomyProfile,sculptPoint,minimalEnemyPoint,limbProfile,fleshMotion } from './anatomy.mjs';
import { stepFeet,footLocal,solveTwoLink } from './ik.mjs';
import { VisualCombat } from '../../src/core/visual-combat.ts';
import { openProfile } from '../../src/core/profile-save.ts';
import { GoldWallet } from '../../src/core/gold-economy.ts';
import { autoPilot } from '../../src/core/auto-pilot.ts';
import { openProfileHost } from './engine/profile-host.mjs';
import { createRunHost } from './engine/run-host.mjs';
import { createRunUI } from './ui/run-ui.mjs';
import {mutationTrayEnabled} from './ui/mutation-tray.mjs';
import {skinTextureSize,createSkinTextureHost} from './engine/skin-texture-host.mjs';
import {floorPanelRequested,createFloorSurfaceHost} from './engine/floor-surface-host.mjs';
import {acidTrailEnabled,acidPoolContract,createAcidTrailHost} from './engine/acid-trail-host.mjs';
import {parasiteSeedsEnabled,createParasiteHost} from './engine/parasite-seeds-host.mjs';
import {chitinContract,chitinEnabled,createChitinHost} from './engine/chitin-blades-host.mjs';
import {toxicContract,toxicEnabled,createToxicHost} from './engine/toxic-glands-host.mjs';
import {createToxicCloud} from './engine/toxic-cloud.mjs';
import {hornContract,hornEnabled,createHornHost} from './engine/bioelectric-horn-host.mjs';
import {createHornArcs} from './engine/horn-arcs.mjs';
import {createRegionalSurfaceHost} from './engine/regional-surface-host.mjs';
import {bleedContract,bleedEnabled,createBleedHost} from './engine/serrated-tissue-host.mjs';
import {adaptiveContract,adaptiveEnabled,createAdaptiveHost} from './engine/adaptive-membrane-host.mjs';
import {heroMaterialsEnabled,createHeroMaterialEvidence} from './engine/hero-material-host.mjs';
import {heroAnimationConfig,createHeroAnimationEvidence} from './engine/hero-animation-host.mjs';
import {createMutationGrowthReader} from './engine/mutation-growth-reader.mjs';
import {organMotionInput,organMotionEvidence} from './engine/organ-motion-host.mjs';
import {cosmeticOnlyGoldPolicy} from './ui/economy-policy.mjs';
import {createPolishUI} from './ui/polish-ui.mjs';
import {createRunJournal} from './engine/run-journal.mjs';
import {visualPilotConfig,createVisualPilot} from './engine/visual-pilot.mjs';
import {ARCHIVE_KEY,openRunArchive} from '../../src/core/run-archive.ts';
import {createArchiveRunHost} from './engine/archive-run-host.mjs';
import {createArchiveRecoveryUI} from './ui/archive-recovery-ui.mjs';
import { createCombatAudio } from './audio/combat-audio.mjs';
import { createArenaDetails } from './world/arena-details.mjs';
import { WORLD } from '../../src/core/feasibility.ts';
import {VARIANT_RULES} from '../../src/core/experimental-encounters.mjs';
import {BOSS_RULES,newBoss} from '../../src/core/boss-director.ts';
import { BUBBLE_RULES,WIRING_RULES,SHOCK_RULES,ACID_RULES } from '../../src/core/progression.ts';
import {EXPLODER,SPLITTER,newExploder} from '../../src/core/ecosystem.ts';
import {CONTROLLER_RULES,newTactical,tacticalHp} from '../../src/core/tactical-enemies.ts';
import {tacticalVisual,controlWarning,shieldVisible} from './creature/ecosystem-presentation.mjs';
import { gaitSample,enemyAct } from './motion.mjs';
import { CHARGER,SHOOTER,ELITE,SPAWN_WARNING,newElite,newShooter } from '../../src/core/encounters.ts';
import { weaponPose } from './weapon-pose.mjs';
import * as impactModule from './impact.mjs';
import {sampleContactChoreography} from './creature/animation/contact-choreography.mjs';
import {createContactChoreographyHost} from './engine/contact-choreography-host.mjs';
import {heavyImpactEnabled,routeHeavyImpact} from './engine/heavy-impact-host.mjs';
const {combineImpactPoses,indexImpactsByTarget,activeImpacts,impactParticle,MAX_IMPACTS}=impactModule;
import {deathPose,deathEvents,corpseEvictions} from './death.mjs';
import {createFrameLoop,createFrameMetrics} from './engine/frame-loop.mjs';
import {benchmarkEnabled,createGameBenchmark,benchmarkState,BENCHMARK_STEP} from './engine/game-benchmark.mjs';
import {createSphereBatch} from './engine/sphere-batch.mjs';
import {createBurstEffects} from './engine/burst-effects.mjs';
import {createCombatFeedback,impactColor} from './engine/combat-feedback.mjs';
import {createCombatStreaks,effectBudget} from './engine/combat-streaks.mjs';
import {createFusionHost,sweepScale} from './engine/fusion-host.mjs';
import {createEvolutionHost,createEvolutionEffects} from './engine/evolution-host.mjs';
import {g08PracticeConfig,bossArtLifecycle} from './engine/g08-world-host.mjs';
import {crowdCount,crowdLayout,CROWD_WINDOW} from './engine/crowd-benchmark.mjs';
import {createRigidCreatureBatch,rigidBatchEnabled} from './engine/rigid-creature-batch.mjs';
import {createInterceptionEffects,directorEnabled} from './engine/interception-effects.mjs';
import {createEnemyAttackReader} from './engine/enemy-attack-host.mjs';
import {createCreatureArtHost,corpsePresentation} from './engine/creature-art-host.mjs';
import {artDetailConfig,createArtDetailHost,biomeEvidence} from './engine/art-detail-host.mjs';
import {bossPracticeConfig,seedBossFixture,createBossTelegraph} from './engine/boss-telegraph.mjs';
import {createCreaturePool} from './engine/creature-pool.mjs';
import {createCreatureVisibility} from './engine/spatial-visibility.mjs';
import {resolutionConfig,createAdaptiveResolution} from './engine/adaptive-resolution.mjs';
import {qualityPresetConfig,initialQualityPreset} from './engine/quality-presets.mjs';
import {samplePlayerPresentation,creatureSurfaceTint} from './creature/creature-presentation.mjs';
import {createOrganicLimb} from './creature/organic-limb.mjs';
import {createCreatureLimbRig} from './creature/creature-rig-lifecycle.mjs';
import {normalizeCreatureWarning,runCreatureCleanup} from './creature/renderer-contract.mjs';
import {createHeroTorsoHost} from './engine/hero-torso-host.mjs';
import {createPlayerMutationRig} from './creature/player-mutation-rig.mjs';
import {createOrganicMaterialBank} from './creature/materials.mjs';
import {applyLivingSkin,createTorsoMaterialBank} from './creature/living-skin.mjs';
import {selectCreatureDetail,createAdaptiveOrganicLimb} from './creature/detail-feedback.mjs';
import {createCreatureDetailRig,sampleCreatureDetails} from './creature/creature-details.mjs';
import {sampleBossDetails} from './creature/run-combat-details.mjs';
import {silhouetteScale} from './creature/visual-polish.mjs';
import {ecosystemVisualKind,visualRigKind,visualBulk,muscleRadiusScale,localDirection,eyeLook,directionalMark,roleAccentScale,ROLE_KEYS} from './creature/biological-feedback.mjs';
import {geneticVisualProfile,applyGeneticEyes} from './creature/genetic-visuals.mjs';
import {sampleEnemyTransition} from './creature/combat-transition.mjs';
import {enemyArmOffsets} from './creature/enemy-personality.mjs';
import {creatureVisualKind,faceLayout,facePose,applyFacePose,createSpeciesTeeth} from './creature/species-face.mjs';

const $=id=>document.getElementById(id),stage=$('stage'),status=$('status');
const rules={bubble:BUBBLE_RULES,wiring:WIRING_RULES,shock:SHOCK_RULES,acid:ACID_RULES},enemyRules={charger:CHARGER,shooter:SHOOTER,elite:ELITE,spawn:SPAWN_WARNING,variants:VARIANT_RULES,exploder:EXPLODER};
const scene=new THREE.Scene();scene.background=new THREE.Color(0x263934);scene.fog=new THREE.FogExp2(0x263934,.00045);
const camera=new THREE.PerspectiveCamera(43,1,1,4000);
let cameraState=null;
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){status.textContent='WebGL 2 unavailable: '+error.message;throw error;}
const params=new URLSearchParams(window.location.search),profiling=params.get('profile')==='1';
// Vite resolves optional modules only when the reviewed B/C trees are present.
const optionalArt=import.meta.glob(['./world/biome-dressing.mjs','./creature/boss-metamorph.mjs','./creature/appendage-art.mjs','./creature/animation/appendage-pose.mjs','./creature/animation/boss-accent.mjs','./creature/animation/director.mjs','./creature/animation/enemy-attack-snapshot.mjs','./creature/species-face.mjs','./creature/species-ornaments.mjs','./creature/skin-textures.mjs','./world/floor-surface.mjs','./world/acid-pool-art.mjs','./creature/chitin-blade-art.mjs'],{eager:true});
const biomeModule=optionalArt['./world/biome-dressing.mjs'],bossModule=optionalArt['./creature/boss-metamorph.mjs'],surfaceModule=optionalArt['./creature/appendage-art.mjs'],tendrilModule=optionalArt['./creature/animation/appendage-pose.mjs'],bossAccentModule=optionalArt['./creature/animation/boss-accent.mjs'];
const g08=g08PracticeConfig(params,VisualCombat,{biome:biomeModule?.createBiomeDressing,boss:bossModule?.createBossMetamorphRig,surface:surfaceModule?.surfaceFrame,tendril:tendrilModule?.sampleTendrilAnchors,bossAccent:bossAccentModule?.sampleBossAccent});
const acidCoreModules=import.meta.glob('../../src/core/acid-trail.ts',{eager:true});
const acidContract=acidPoolContract(acidCoreModules['../../src/core/acid-trail.ts']?.acidTrailStats);
const acidTrail=!!acidContract&&acidTrailEnabled(params,g08.enabled,VisualCombat),acidArtFactory=optionalArt['./world/acid-pool-art.mjs']?.createAcidPoolArt;
const acidTrailHost=createAcidTrailHost({THREE,scene,enabled:acidTrail,contract:acidContract,artFactory:params.get('acidPoolArt')==='1'?acidArtFactory:null});
stage.dataset.acidTrail=String(acidTrail);stage.dataset.acidPoolArtSupported=String(typeof acidArtFactory==='function');
const parasiteSeeds=parasiteSeedsEnabled(params,g08.enabled,VisualCombat),parasiteHost=createParasiteHost({THREE,scene,enabled:parasiteSeeds});stage.dataset.parasiteSeeds=String(parasiteSeeds);
const chitinModules=import.meta.glob('../../src/core/chitin-blades.ts',{eager:true}),chitinModule=chitinModules['../../src/core/chitin-blades.ts'];
const chitinSpec=chitinContract(chitinModule?.chitinStats,chitinModule?.CHITIN_RULES),chitinBlades=chitinEnabled(params,g08.enabled,VisualCombat,chitinSpec),chitinArt=optionalArt['./creature/chitin-blade-art.mjs'];
stage.dataset.chitinBlades=String(chitinBlades);
const toxicModules=import.meta.glob('../../src/core/toxic-glands.ts',{eager:true}),toxicModule=toxicModules['../../src/core/toxic-glands.ts'];
const toxicSpec=toxicContract(toxicModule?.toxicStats,toxicModule?.TOXIC_GLAND_RULES),toxicGlands=toxicEnabled(params,g08.enabled,VisualCombat,toxicSpec),toxicHost=createToxicHost({THREE,scene,enabled:toxicGlands,contract:toxicSpec});
stage.dataset.toxicGlands=String(toxicGlands);
const toxicCloudEnabled=toxicGlands&&params.get('toxicCloud')==='1',toxicCloud=createToxicCloud({THREE,scene,enabled:toxicCloudEnabled});
stage.dataset.toxicCloudEnabled=String(toxicCloudEnabled);
const hornModules=import.meta.glob('../../src/core/bioelectric-horn.ts',{eager:true}),hornModule=hornModules['../../src/core/bioelectric-horn.ts'];
const hornSpec=hornContract(hornModule?.hornStats,hornModule?.HORN_RULES),bioelectricHorn=hornEnabled(params,g08.enabled,VisualCombat,hornSpec),hornHost=createHornHost({THREE,scene,enabled:bioelectricHorn,contract:hornSpec});
stage.dataset.bioelectricHorn=String(bioelectricHorn);
const hornArcsEnabled=bioelectricHorn&&params.get('hornArcs')==='1',hornArcs=createHornArcs({THREE,scene,enabled:hornArcsEnabled});
stage.dataset.hornArcsEnabled=String(hornArcsEnabled);
const bleedModules=import.meta.glob('../../src/core/serrated-tissue.ts',{eager:true}),bleedModule=bleedModules['../../src/core/serrated-tissue.ts'];
const bleedSpec=bleedContract(bleedModule?.serratedDamage,bleedModule?.SERRATED_RULES),serratedTissue=bleedEnabled(params,g08.enabled,VisualCombat,bleedSpec),bleedHost=createBleedHost({THREE,scene,enabled:serratedTissue,contract:bleedSpec});
stage.dataset.serratedTissue=String(serratedTissue);
const adaptiveModules=import.meta.glob(['../../src/core/adaptive-membrane.ts','../../src/core/incoming-damage.ts'],{eager:true}),adaptiveModule=adaptiveModules['../../src/core/adaptive-membrane.ts'];
const adaptiveSpec=adaptiveContract(adaptiveModule?.ADAPTIVE_RULES,adaptiveModules['../../src/core/incoming-damage.ts']?.DAMAGE_SOURCES),adaptiveMembrane=adaptiveEnabled(params,g08.enabled,VisualCombat,adaptiveSpec),adaptiveHost=createAdaptiveHost({THREE,scene,enabled:adaptiveMembrane,contract:adaptiveSpec});
stage.dataset.adaptiveMembrane=String(adaptiveMembrane);
const useDirector=directorEnabled(params,g08.enabled,VisualCombat,optionalArt['./creature/animation/director.mjs']?.PLAYER_ATTACK_IDS);
stage.dataset.g08=String(g08.enabled);stage.dataset.biome=g08.theme;stage.dataset.director=String(useDirector);
const enemyAttackReader=createEnemyAttackReader(params,g08.enabled,VisualCombat,optionalArt['./creature/animation/enemy-attack-snapshot.mjs']?.indexEnemyAttackSnapshots);
stage.dataset.enemyDirector=String(enemyAttackReader.enabled);
const bossPractice=bossPracticeConfig(params,g08.enabled,VisualCombat,enemyAttackReader.enabled),bossTelegraph=bossPractice.enabled?createBossTelegraph(THREE,scene):null;
stage.dataset.advancedBoss=String(bossPractice.enabled);
const creatureArt=createCreatureArtHost({params,g08:g08.enabled,THREE,faceFactory:optionalArt['./creature/species-face.mjs']?.createFaceGeometryBank,spineSampler:tendrilModule?.sampleSpinePose});
stage.dataset.faceArt=String(creatureArt.faceEnabled);stage.dataset.spineArt=String(creatureArt.spineEnabled);
const heavyImpact=heavyImpactEnabled(params,g08.enabled,impactModule.weightImpactPose);
stage.dataset.heavyImpact=String(heavyImpact);
const pilotLinks=pilotLinksEnabled(params,g08.enabled,useDirector);stage.dataset.pilotImpactLinks=String(pilotLinks);
let pilotBatches,framePilotLinks=null;
let playerAttacks=[],directorPose=null,organEvidence=null,chitinBodyResponse=null;
const growthPilot=useDirector&&g08.enabled&&params.get('practice')==='1'&&params.get('localGrowth')==='1';
const growthReader=createMutationGrowthReader();let growthWindow,growthPeak={},growthOrgans={};
stage.dataset.localGrowthEnabled=String(growthPilot);
const heroAnimation=heroAnimationConfig(params,{g08:g08.enabled,director:useDirector,localGrowth:growthPilot});
const heroAnimationEnabled=Object.values(heroAnimation).some(Boolean),heroAnimationEvidence=createHeroAnimationEvidence();stage.dataset.heroAnimationConfig=JSON.stringify(heroAnimation);
let resolution=resolutionConfig(params,window.devicePixelRatio),adaptive=createAdaptiveResolution(resolution);
const detailLOD=params.get('creatureLOD')==='1',damageMarks=params.get('damageMarks')==='1',directionalMarks=params.get('directionalMarks')==='1',torsoBank=createTorsoMaterialBank();
renderer.setPixelRatio(adaptive.ratio);stage.append(renderer.domElement);
renderer.outputColorSpace=THREE.SRGBColorSpace;
const ambient=new THREE.HemisphereLight(0xe4f8df,0x55464c,2.1);scene.add(ambient);
const sun=new THREE.DirectionalLight(0xffe5bc,2.8);sun.position.set(-200,500,250);scene.add(sun);
const rim=new THREE.DirectionalLight(0x83c9c2,1.4);rim.position.set(250,120,-300);scene.add(rim);
const mat=(color,roughness=.55)=>new THREE.MeshStandardMaterial({color,roughness});
const ball=new THREE.SphereGeometry(1,16,12),flat=new THREE.CircleGeometry(1,20);
const detailConfig=artDetailConfig(params,g08.enabled),artDetails=createArtDetailHost({enabled:detailConfig.sculpted,unit:ball,bossFactory:bossModule?.createBossPartGeometryBank,sculptOrnament:optionalArt['./creature/species-ornaments.mjs']?.sculptOrnamentGeometry});
stage.dataset.bossPartArt=String(!!artDetails.partGeometry);stage.dataset.ornamentArt=String(artDetails.roleEnabled);
const limbPoints=[new THREE.Vector2(0,-.58),...Array.from({length:9},(_,i)=>new THREE.Vector2(limbProfile(i/8),-.5+i/8)),new THREE.Vector2(0,.58)];
const rod=new THREE.LatheGeometry(limbPoints,8);
const enemyMinimal=enemyMinimalEnabled(params,g08.enabled),enemySurface=selectEnemySurface(enemyMinimal,sculptPoint,minimalEnemyPoint);stage.dataset.enemyMinimal=String(enemyMinimal);
function sculptGeometry(kind){
 const g=ball.clone(),p=g.attributes.position;
 for(let i=0;i<p.count;i++)p.setXYZ(i,...enemySurface(p.getX(i),p.getY(i),p.getZ(i),kind));
 applyLivingSkin(THREE,g,ball,kind);p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();return g;
}
const palettes={player:0x687d5d,enemy:0x73766b,biter:0x94664e,intern:0x648a91,reject:0x876277,professor:0x766989,swarm:0xa08b58,armored:0x87969b,toxic:0x749b50,support:0xa58bbc};
const mats=Object.fromEntries(Object.entries(palettes).map(([k,v])=>[k,mat(v,anatomyProfile(k).roughness)]));
const cores=Object.fromEntries(Object.keys(palettes).map(k=>[k,sculptGeometry(k)]));
const skinTextureFactory=optionalArt['./creature/skin-textures.mjs']?.createSkinTextureBank;
const skinTextureHost=createSkinTextureHost({THREE,size:skinTextureSize(params,g08.enabled),factory:skinTextureFactory,geometries:Object.values(cores)});
const chitinArtSupported=typeof chitinArt?.createChitinBladeArt==='function'&&typeof chitinArt?.chitinBladeTransform==='function';
const heroOrgans=g08.enabled&&params.get('practice')==='1'&&params.get('heroOrgans')==='1';
stage.dataset.heroOrgans=String(heroOrgans);
const chitinHost=createChitinHost({THREE,scene,enabled:chitinBlades,contract:chitinSpec,artFactory:params.get('chitinArt')!=='0'&&chitinArtSupported?chitinArt.createChitinBladeArt:null,artTransform:chitinArt?.chitinBladeTransform,heroFactory:heroOrgans?chitinArt?.createHeroChitinBank:null,skinTextures:skinTextureHost.borrowMaps()});
stage.dataset.chitinArtSupported=String(chitinArtSupported);
stage.dataset.skinTextureSupported=String(skinTextureHost.supported);stage.dataset.skinTextureSize=String(skinTextureHost.size);
$('skin-texture-status').textContent=skinTextureHost.size?'PBR torso '+skinTextureHost.size+' px':'Vertex skin (baseline)';$('skin-texture-links').hidden=!g08.enabled||!skinTextureHost.supported;
const heroMaterials=heroMaterialsEnabled(params,g08.enabled),heroMaterialEvidence=createHeroMaterialEvidence();stage.dataset.heroMaterials=String(heroMaterials);
if(heroMaterials)mats.player.roughness=.50;
const coreMats=Object.fromEntries(Object.entries(mats).map(([k,v])=>{const m=v.clone();m.vertexColors=true;return [k,skinTextureHost.apply(m)];}));
const flashMats=Object.fromEntries(Object.entries(coreMats).map(([k,v])=>{const m=v.clone();m.color.lerp(new THREE.Color(0xffe1b9),.55);return [k,skinTextureHost.apply(m)];}));
const teethByKind=Object.fromEntries(Object.keys(palettes).map(k=>[k,createSpeciesTeeth(THREE,mergeGeometries,k)]));
const ivory=mat(0xe4e2bd,.35),pupil=mat(0x191d20,.3),mouthMat=mat(0x34212c),organMat=mat(0x9bbd67,.3),bubbleMat=mat(0x71c4ac,.28),electricMat=mat(0x93d8e9,.25);
const rigidBatch=rigidBatchEnabled(params)?createRigidCreatureBatch({THREE,scene,geometry:ball,materials:[...Object.values(mats),ivory,pupil,mouthMat,bubbleMat,electricMat]}):null;
const shadowMat=new THREE.MeshBasicMaterial({color:0x101b19,transparent:true,opacity:.35,depthWrite:false});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(WORLD,WORLD),mat(0x40534e,.95));floor.rotation.x=-Math.PI/2;floor.position.set(WORLD/2,0,WORLD/2);scene.add(floor);
const grid=new THREE.GridHelper(WORLD,36,0x6b7c71,0x52675e);grid.position.set(WORLD/2,.12,WORLD/2);scene.add(grid);
const floorSurfaceHost=createFloorSurfaceHost({THREE,requested:floorPanelRequested(params,g08.enabled),factory:optionalArt['./world/floor-surface.mjs']?.createFloorSurface,floor,grid});
stage.dataset.floorSurfaceSupported=String(floorSurfaceHost.supported);stage.dataset.floorSurfaceMode=floorSurfaceHost.mode;
$('floor-surface-status').textContent=floorSurfaceHost.mode==='panels'?'Laboratory panels':'Reference grid';$('floor-surface-links').hidden=!g08.enabled||!floorSurfaceHost.supported;
const arenaDetails=g08.enabled?biomeModule.createBiomeDressing(THREE,scene,g08.theme,WORLD,{seed:8,quality:params.get('biomeQuality')==='low'?'low':'high',depth:detailConfig.depth}):createArenaDetails(THREE,scene,WORLD);
const environmentEvidence=biomeEvidence(arenaDetails);stage.dataset.biomeDepth=environmentEvidence.depth;
if(g08.enabled){const theme=arenaDetails.theme;floor.material.color.setHex(theme.floor);scene.background.setHex(theme.fog);scene.fog.color.setHex(theme.fog);ambient.color.setHex(theme.ambient);sun.color.setHex(theme.key);rim.color.setHex(theme.rim);grid.material.color.setHex(theme.rail);}
const arenaContrast=arenaContrastEnabled(params,g08.enabled),arenaContrastHost=createArenaContrast({THREE,enabled:arenaContrast,floor,grid,background:scene.background,fog:scene.fog});stage.dataset.arenaContrast=JSON.stringify(arenaContrastHost.snapshot());
const heroReview=heroReviewConfig(params,g08.enabled);
const heroFraming=heroFramingEnabled(params,g08.enabled,heroReview.hero);stage.dataset.heroFraming=String(heroFraming);
const heroDanger=heroDangerEnabled(params,heroFraming);stage.dataset.heroDanger=String(heroDanger);
const dangerFixture=heroDanger&&['shooter','incoming','outgoing'].includes(params.get('dangerFixture'))?params.get('dangerFixture'):null;
const visualConfig=visualPilotConfig(params,g08.enabled),visualPilot=createVisualPilot({THREE,config:visualConfig,ambient,sun,rim,fog:scene.fog,shadowMaterial:shadowMat});
stage.dataset.visualPilot=JSON.stringify(visualPilot.snapshot());
stage.dataset.heroReview=JSON.stringify(heroReview);
if(heroReview.hero){const option=document.createElement('option');option.value='hero';option.textContent='Hero (practice review)';$('camera-mode').append(option);$('camera-mode').value='hero';}
const mesh=(g,m,parent)=>{const o=new THREE.Mesh(g,m);parent.add(o);return o;};
const orb=(parent,m,x,y,z,sx,sy,sz,geometry=ball)=>{const o=mesh(geometry,m,parent);o.position.set(x,y,z);o.scale.set(sx,sy,sz);return o;};
const axis=new THREE.Vector3(0,1,0),delta=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
function bone(o,x1,y1,z1,x2,y2,z2,width){a.set(x1,y1,z1);b.set(x2,y2,z2);delta.subVectors(b,a);const length=Math.max(.01,delta.length());o.position.copy(a).addScaledVector(delta,.5);o.quaternion.setFromUnitVectors(axis,delta.normalize());o.scale.set(width,length,width);}
const combatContrast=combatContrastEnabled(params,g08.enabled),combatColors=combatPalette(combatContrast);stage.dataset.combatContrast=String(combatContrast);
const warnPlane=new THREE.PlaneGeometry(1,1),warnMat=new THREE.MeshBasicMaterial({color:combatColors.warning,transparent:true,opacity:combatColors.warningOpacity,depthWrite:false,side:THREE.DoubleSide}),spawnMat=new THREE.MeshBasicMaterial({color:combatColors.spawn,transparent:true,opacity:combatColors.spawnOpacity,depthWrite:false,side:THREE.DoubleSide});
const controlMat=new THREE.MeshBasicMaterial({color:combatColors.control,transparent:true,opacity:combatColors.controlOpacity,depthWrite:false,side:THREE.DoubleSide});
const warningPerimeter=warningPerimeterEnabled(params,g08.enabled,combatContrast),warningPerimeterHost=createWarningPerimeter({THREE,enabled:warningPerimeter,warning:warnMat});stage.dataset.warningPerimeter=String(warningPerimeter);
function makeWarning(){const root=new THREE.Group();root.visible=false;const parts=[mesh(warnPlane,warnMat,root),mesh(flat,warnMat,root),mesh(flat,warnMat,root)];for(const p of parts)p.rotation.x=-Math.PI/2;return {root,parts};}
function updateWarning(o,e,raw){const {root,parts}=o,w=normalizeCreatureWarning(e,raw);root.visible=!!w;if(!w)return;root.position.set(w.x,.55,w.z);root.rotation.y=w.heading||0;const [lane,near,far]=parts,r=w.radius;lane.visible=far.visible=w.kind==='lane';const base=w.attackKind==='control-active'?controlMat:w.style==='spawn'?spawnMat:warnMat;lane.material=base;near.material=far.material=warningPerimeterHost.circle(base);near.scale.set(r,r,1);near.position.set(0,0,0);if(w.kind==='lane'){lane.scale.set(r*2,w.length,1);lane.position.set(0,0,w.length/2);far.position.set(0,0,w.length);far.scale.set(r,r,1);}}
function makeCreature(visualKind){
 const kind=visualRigKind(visualKind),root=new THREE.Group();
 const skin=mats[visualKind],body=new THREE.Group();root.add(body);
 const core=mesh(cores[visualKind],coreMats[visualKind],body);core.position.set(0,24,0);core.scale.set(...anatomyProfile(visualKind).core);
 const faceGeometry=part=>creatureArt.geometry(visualKind,part,ball);
 const lip=orb(body,skin,0,20,11,8,4,3.5,faceGeometry('lip')),jaw=orb(body,mouthMat,0,20,12,7,3,3);
 mesh(teethByKind[visualKind],ivory,jaw);
 const eyeRigs=[],eyeSockets=[],eyePupils=[];
 for(const [,,r] of (kind==='player'?[[0,0,4.5],[0,0,3.5]]:faceLayout(visualKind).eyes)){eyeSockets.push(orb(body,skin,0,0,0,r*1.22,r*1.18,r*.86,faceGeometry('socket')));const eye=new THREE.Group();body.add(eye);orb(eye,ivory,0,0,0,r,r,r*.85,faceGeometry('eye'));eyePupils.push({mesh:orb(eye,pupil,0,0,r*.75,r*.38,r*.5,r*.30,faceGeometry('pupil')),radius:r});eyeRigs.push(eye);}
 const legs=Array.from({length:kind==='reject'||visualKind==='swarm'?6:4},()=>[mesh(rod,skin,root),mesh(rod,skin,root)]);
 const arms=Array.from({length:2},()=>[mesh(rod,skin,body),mesh(rod,skin,body),mesh(rod,skin,body),orb(body,skin,0,0,0,4,4,4)]);
 const gland=orb(body,organMat,10,21,5,5,5,5),gut=orb(body,bubbleMat,-10,20,-1,7,8,7);
 const antennae=[-1,1].map(side=>[mesh(rod,skin,body),orb(body,electricMat,side*7,43,0,3,3,3)]);
 const shadow=mesh(flat,shadowMat,root);shadow.rotation.x=-Math.PI/2;shadow.position.y=.25;shadow.scale.set(22,15,1);
 const accents=[];const accent=(material,d,scale)=>{const node=orb(body,material,0,0,0,...scale,artDetails.ornament(visualKind));accents.push({node,d,scale});return node;};
 if(visualKind==='swarm')for(const side of [-1,1])accent(skin,[side*.64,0,-.76],[4,5,9]);
 if(visualKind==='armored')for(const side of [-1,1])for(let i=0;i<3;i++)accent(ivory,[side*(.65-i*.12),.12+i*.3,-.68],[6,4,9]).rotation.z=side*.25;
 if(visualKind==='toxic')for(const [x,y,z,r] of [[-.7,.35,-.4,6],[.5,.7,-.4,7],[.3,0,-.8,5],[-.5,-.35,-.5,4]])accent(bubbleMat,[x,y,z],[r,r*1.1,r]);
 if(visualKind==='support')for(const side of [-1,1])accent(electricMat,[side*.65,.6,-.2],[4,8,4]);
 const mark=directionalMarks?orb(body,mouthMat,0,0,0,1,1,1):null;if(mark)mark.visible=false;
 const actor={root,body,core,lip,jaw,eyeRigs,eyeSockets,eyePupils,accents,mark,legs,arms,gland,gut,antennae,kind,visualKind,shadow,gait:null,feet:null,presentationState:null,enemyTransition:null,warning:kind==='player'?null:makeWarning()};
 actor.detail='high';
 if(rigidBatch&&kind!=='player'&&visualKind!=='professor')actor.rigidParts=[lip,...eyeSockets,...eyeRigs.flatMap(e=>e.children),...arms.map(a=>a[3]),...accents.map(a=>a.node),...antennae.map(a=>a[1])];
 actor.limbRig=createCreatureLimbRig(actor,(parent,count)=>createAdaptiveOrganicLimb(THREE,parent,skin,count,detailLOD&&kind!=='player'&&visualKind!=='professor'));
 try{if(kind!=='player'&&(damageMarks||visualKind==='professor'&&!g08.enabled))actor.detailRig=createCreatureDetailRig(visualKind,body,(parent,key)=>mesh(ball,key.startsWith('scar')?mouthMat:skin,parent));
  if(g08.enabled&&visualKind==='professor')actor.bossArt=bossArtLifecycle(bossModule.createBossMetamorphRig({THREE,parent:body,geometry:ball,partGeometry:artDetails.partGeometry,materials:{armor:ivory,organ:organMat,core:electricMat}}));}
 catch(error){runCreatureCleanup([()=>actor.detailRig?.dispose(),()=>actor.bossArt?.dispose(),()=>actor.limbRig.dispose()],'Creature art construction cleanup failed');throw error;}
 applyFacePose(actor,facePose(visualKind,core.scale.toArray(),anatomyProfile(visualKind).jaw));
 return actor;
}
// Reuse Three.js curve interpolation and matrices; never allocate geometry in the animation loop.
const hipScratch=new THREE.Vector3(),armCurve=new THREE.QuadraticBezierCurve3(),curveStart=new THREE.Vector3();
function poseCreature(o,t,id,heading,moving,p,w,reduced,act={phase:'approach',wind:0,recovery:0},hit=null,dt=0,defeated=false,fatalImpact=null,health=null){
 hit=routeHeavyImpact(hit,{enabled:heavyImpact,weight:impactModule.weightImpactPose,actor:o,health,act,reduced});
 const isPlayer=o.kind==='player';if(isPlayer)pistonWristHost?.prepare();
 const gait=o.gait,bounce=(gait?.lift||0)*(.45+(p.speed||0)*.25),gaitRoll=(gait?.sway||0)*.035;
 let visual=null,enemy=null,bossTrack=null,bossAccent=null;
 if(o.bossArt){const tier=health?.boss?.tier;bossTrack=o.bossArt.advance(bossModule.sampleBossMetamorph,{tier,time:t,reduced});bossAccent=bossAccentModule.sampleBossAccent({act,tier,stage:g08.theme,reduced,defeated,metamorph:bossTrack});}
 if(!o.genetics||o.genetics.id!==id)o.genetics={id,profile:geneticVisualProfile(o.visualKind,id)};
 const genes=o.genetics.profile;const plan=isPlayer?playerMutation.sync(p,t,reduced||defeated||['settlement','victory','abandoned','defeat'].includes(sim.runPhase)):null;
 const quiet=isPlayer&&(defeated||['settlement','victory','abandoned','defeat'].includes(sim.runPhase));if(quiet)hit=null;
 if(isPlayer){
  visual=samplePlayerPresentation(o.presentationState,{progression:p,cues:w,heading,time:t,dt,reduced,defeated,fatalImpact,bounce,gaitRoll,hitTilt:useDirector?0:hit?.tilt||0,...(useDirector?{animation:{attacks:playerAttacks,hit:latestHits.get(-1),paused:sim.paused,...(heroAnimationEnabled?heroAnimation:{}),...(pilotLinks?{pilotImpactLinks:pilotBatches}:{}),...(growthPilot?{localGrowth:true,mutationReceipts:growthWindow}:{})}}:{}),id,gait,runPhase:sim.runPhase,runOutcome:sim.runResult?.outcome,fusionResponse:fusionHost.response(sim),evolutionResponse:evolutionHost.response(sim),...(chitinBlades?{chitinResponse:{receipts:chitinHost.snapshot().contacts,paused:sim.paused}}:{})});
  o.presentationState=visual.state;framePilotLinks=visual.pilotImpactLinks??null;if(profiling&&heroAnimationEnabled)heroAnimationEvidence.sample(visual,quiet);if(growthPilot){growthOrgans=visual.localGrowth??{};for(const [id,row] of Object.entries(growthOrgans))growthPeak[id]=Math.max(growthPeak[id]??0,row.weight);}heading=visual.heading;directorPose=visual.animation??null;chitinBodyResponse=visual.chitinResponse??null;if(directorPose)w=directorPose.cues;
 }else{
  const transition=sampleEnemyTransition(o.enemyTransition,{kind:ROLE_KEYS.includes(o.visualKind)?o.visualKind:o.kind,act,gait:gait||{},time:t,reduced});
  o.enemyTransition=transition.state;enemy=transition.pose;if(bossAccent&&typeof bossAccentModule.composeBossPosture==='function')enemy=bossAccentModule.composeBossPosture(enemy,bossAccent);
 }
 const bulk=visualBulk(o.visualKind);
 o.root.rotation.set(0,heading,0);o.root.scale.setScalar(bulk);
 if(!isPlayer){const distance=camera.position.distanceTo(o.root.position),pixels=(o.kind==='reject'?105:65)*viewportHeight/(2*Math.tan(camera.fov*Math.PI/360)*Math.max(1,distance));o.detail=selectCreatureDetail(o.detail,{enabled:detailLOD,kind:o.visualKind,critical:!!hit||['windup','charge','recovery'].includes(act.phase),projectedPixels:pixels});}
 const choreography=(!isPlayer&&contactChoreographyReview&&(bridgeVisual?.mode==='bridge'||(combatTraceFixture&&activePreset==='piston-fist')))?sampleContactChoreography({enabled:true,actorId:id,time:t,heading,ordinaryContacts:choreographyContacts,impacts,reduced,quiet:sim.paused,terminal:!!sim.runResult,emerging:!!act.emerging,specialAction:health?.ordinaryContact!==true||act.phase!=='approach'}):null;
 o.contactChoreography=choreography;
 const strike=choreography?.strike,reaction=choreography?.reaction;
 const velocityActive=velocityReview&&bridgeVisual?.mode==='bridge',velocityEligible=isPlayer||health?.ordinaryContact===true&&o.visualKind==='enemy';
 const velocityCombat=!!hit||!!strike||!!reaction||(isPlayer?playerAttacks.some(a=>a.phase==='anticipation'||a.phase==='active'||a.phase==='release'||a.phase==='recovery')||visual.attack?.gland?.visible===true&&visual.attack.gland.attachment==='dominant-hand':act.phase!=='approach'||!!act.warning||!!act.attackSnapshot||!!o.warning?.root.visible);
 const layerActive=!isPlayer&&combatLayerReview&&(bridgeVisual?.mode==='bridge'||(combatTraceFixture&&activePreset==='piston-fist'))&&health?.ordinaryContact===true&&o.visualKind==='enemy'&&act.phase==='approach'&&!act.warning&&!act.attackSnapshot&&!o.warning?.root.visible;
 const velocity=velocityActive&&velocityEligible&&!layerActive?sampleLiveVelocity(o,{enabled:true,runId:arsenalRunId,actorId:isPlayer?-1:id,time:t,heading,snapshot:isPlayer?velocityPlayer:velocityEnemies.get(id),paused:sim.paused,reduced,quiet:!!quiet,terminal:defeated||!!sim.runResult,emerging:!!act.emerging,combatPriority:velocityCombat}):null;
 if(!velocity)resetLiveVelocity(o);
 const layered=layerActive?sampleEnemyLayer(o,{enabled:true,ordinary:true,runId:arsenalRunId,actorId:id,time:t,heading,snapshot:velocityActive?velocityEnemies.get(id):null,ordinaryContacts:choreographyContacts,impacts,paused:sim.paused,reduced,quiet:!!quiet,terminal:defeated||!!sim.runResult,emerging:!!act.emerging},{y:(reduced?0:bounce)+enemy.bodyY,pitch:enemy.pitch,roll:enemy.roll,scale:[1,1,1]},reduced?0:hit?.tilt??0):null;
 if(!layered)resetEnemyLayer(o);
 const body=layered?.body||visual?.body||{y:(reduced?0:bounce)+enemy.bodyY+(velocity?.bodyY??0),pitch:enemy.pitch+(strike?.pitch??0)+(reaction?.pitch??0)+(velocity?.pitch??0),roll:enemy.roll+(strike?.roll??0)+(reduced?0:reaction?.roll??hit?.tilt??0)+(velocity?.roll??0),scale:[1,1,1]};
 o.body.position.set(defeated?0:hit?.offsetX||0,body.y,defeated?0:hit?.offsetZ||0);
 o.body.rotation.set(body.pitch,0,body.roll);o.body.scale.set(...body.scale);
 const profile=anatomyProfile(o.visualKind),charge=reduced||defeated||quiet?0:isPlayer?w.spitCharge||0:act.wind||0,release=reduced||defeated||quiet?0:isPlayer?w.spitRelease||0:act.phase==='charge'?1:act.recovery||0;
 const flesh=fleshMotion(t,id,charge,release,reduced||defeated||quiet);
 const coreFactor=visual?.attack.core||enemy.core,jawFactor=visual?.attack.jaw||enemy.jaw;
 const variant=isPlayer?plan.body.scale:silhouetteScale(o.visualKind,id);
 o.core.scale.set(...profile.core.map((v,i)=>v*variant[i]*coreFactor[i]*(i===0?1+flesh.breath:i===1?1+flesh.jiggle:1)));
 const bossDetail=o.visualKind==='professor'?sampleBossDetails(health?.boss,act,reduced,bossTrack):null;if(bossDetail)o.core.scale.y*=bossDetail.cranialScale;
 if(hit&&!defeated){o.core.scale.y*=hit.compress;o.core.scale.x*=hit.spread;o.core.scale.z*=hit.spread;}
 o.core.material=isPlayer?(hit?.flash>.22?flashMats.player:coreMats.player):torsoBank.get(hit&&hit.flash>.22?flashMats[o.visualKind]:coreMats[o.visualKind],o.visualKind,id);
 const shift=name=>isPlayer?playerMutation.anchorDelta(name,o.core.scale.toArray(),o.core.position.toArray()):[0,0,0];
 if(isPlayer){const j=shift('jaw');o.jaw.position.set(j[0],20+j[1],12+j[2]);o.lip.position.set(j[0],20+j[1],11+j[2]);o.jaw.scale.set(...profile.jaw.map((v,i)=>v*jawFactor[i]));o.lip.scale.set(...o.jaw.scale.toArray().map((v,i)=>v*[1.16,1.22,1.18][i]));for(let i=0;i<2;i++){const d=shift(i?'eyeRight':'eyeLeft'),base=i?[5,28,9,3.5]:[-5,32,8,4.5];o.eyeSockets[i].position.set(base[0]+d[0],base[1]+d[1],base[2]+d[2]);o.eyeRigs[i].position.set(base[0]+d[0],base[1]+d[1],base[2]+base[3]*.30+d[2]);o.eyeRigs[i].scale.set(1,visual.death.active?visual.death.eyeOpen:flesh.blink,1);}}
 else {applyFacePose(o,facePose(o.visualKind,o.core.scale.toArray(),profile.jaw.map((v,i)=>v*jawFactor[i]*genes.jaw),flesh.blink*(bossDetail?.eyeOpen??1)));applyGeneticEyes(o,genes);}
 if(isPlayer&&humanoidLiveHead)humanoidLiveHead.poseFace(o.jaw.scale.toArray(),visual.death.active?visual.death.eyeOpen:flesh.blink);
 const gaze=health?.gaze?localDirection(health.gaze[0],health.gaze[1],heading):null;
 for(const eye of o.eyePupils)eye.mesh.position.set(...eyeLook(gaze,eye.radius,reduced,quiet));
 const posedScale=o.core.scale.toArray();
 const point=direction=>{const n=Math.hypot(...direction),d=direction.map(x=>x/n);return isPlayer?playerMutation.surfacePoint(d,posedScale,o.core.position.toArray()):enemySurface(...d,o.visualKind).map((v,i)=>v*posedScale[i]+o.core.position.getComponent(i));};
 const accentPulse=roleAccentScale(o.visualKind,act,reduced);for(const a of o.accents){a.node.position.set(...point(a.d));a.node.scale.set(...a.scale.map(v=>v*accentPulse));}
 if(o.mark){const m=directionalMark(latestHits.get(isPlayer?-1:id),t,heading,reduced,quiet);o.mark.visible=!!m;if(m){o.mark.position.set(...point(m.direction));o.mark.scale.set(...m.scale);o.mark.rotation.set(0,Math.atan2(m.direction[0],m.direction[2]),0);}}
 o.body.updateMatrix();let jointSample=null,arsenalMotion=null;
 if(isPlayer&&arsenalPacket){arsenalMotion=sampleArsenalFrame(arsenalState,{...arsenalPacket,runId:arsenalRunId,heading:visual.animation?.heading??heading,enabled:pistonReview||spineReview,reduced,quiet:!!quiet});arsenalState=arsenalMotion.state;}
 if(isPlayer&&humanoidJointReview){const map=v=>new THREE.Vector3(...v).applyMatrix4(o.body.matrix).toArray();jointSample=humanoidReview.sample({x:o.root.position.x,z:o.root.position.z,heading,scale:bulk,time:t,world:WORLD,body,bodyOffset:[o.body.position.x,o.body.position.z],hipDeltas:[shift('hipFrontRight'),shift('hipFrontLeft')],shoulderDeltas:[shift('armRight'),shift('armLeft')],legacyHands:[map(visual.arms[1].end),map(visual.arms[0].end)],visual,attacks:playerAttacks,starterInput:arsenalMotion?.starterInput??null,groundedCombat:groundedBridgeReview&&bridgeVisual?.mode==='bridge',meleePosture:meleePostureReview&&(bridgeVisual?.mode==='bridge'||combatTraceFixture||params.get('pistonFixture')==='1'),preset:activePreset,velocityPostureEnabled:velocityActive,velocityPosture:velocity,stance:visual.combatStyle?.stance,gait,moving,speed:p.speed||0,reduced,terminal:!!quiet,paused:sim.paused});}
 const legAnchors=[],limbStudy=!isPlayer&&focusedLimbReview&&bridgeVisual?.mode==='bridge'&&o.visualKind==='enemy'&&health?.ordinaryContact===true?{legs:[],arms:[]}:null;o.focusedLimbAnchors=limbStudy;
 if(isPlayer&&humanoidBiped){legAnchors.push(...humanoidBiped.pose(jointSample,{type:'leg',kind:o.kind,floor:0,reduced,detail:o.detail,radiusScale:(plan?.body.legTaper??1)*1.42,...(humanoidJointDeformation?{preserveJointCenters:true}:{})},humanoidTalons));}
 else{
 o.feet=stepFeet(o.feet,{x:o.root.position.x,z:o.root.position.z,heading,scale:bulk,t,count:o.legs.length,speed:p.speed||0,reduced:reduced||defeated,world:WORLD,stance:visual?.combatStyle?.stance});
 for(let i=0;i<o.legs.length;i++){
  const side=i%2?-1:1,row=Math.floor(i/2),z=5-row*8;
  const d=shift('hip'+(row===0?'Front':'Rear')+(side<0?'Left':'Right'));hipScratch.set(side*6+d[0],17+d[1],z+d[2]).applyMatrix4(o.body.matrix);
  const hip=[hipScratch.x,hipScratch.y,hipScratch.z],foot=footLocal(o.feet.feet[i],o.root.position.x,o.root.position.z,heading,bulk);
  const ik=solveTwoLink(hip,foot,[side,0,.15*(1-row)],15,16);
  if(isPlayer)legAnchors.push([hip,ik.knee,ik.foot]);if(limbStudy)limbStudy.legs.push([hip,ik.knee,ik.foot]);
  o.limbRig.legs[i].update([hip,ik.knee,ik.foot],{type:'leg',kind:o.kind,stretch:ik.stretch,floor:0,reduced,detail:o.detail,radiusScale:plan?.body.legTaper??genes.leg});
 }
 }
 const liveArms=isPlayer&&humanoidLiveArms?selectHumanoidLiveArms(jointSample,visual):null;
 for(let i=0;i<2;i++){
  const side=i?1:-1,offset=enemy?enemyArmOffsets(enemy,side):null;
  const armAccent=layered?.accent??strike;if(offset&&armAccent){offset.x+=armAccent.armSide;offset.y+=armAccent.armLift;offset.z+=armAccent.armForward;}
  const arm=liveArms?.arms?.[i]||visual?.arms[i]||{start:[side*9,25,1],middle:[side*23+offset.x,18+offset.y,3+offset.z*.5],end:[side*16+offset.x,15+offset.y,4+offset.z],handRadius:(o.kind==='biter'?7:4)*offset.handScale,tension:offset.tension};
  let anchors;
  if(liveArms?.arms)anchors=articulatedArmAnchors(arm);
  else{const d=shift(i?'armRight':'armLeft');armCurve.v0.set(...arm.start.map((v,k)=>v+d[k]));armCurve.v1.set(...arm.middle);armCurve.v2.set(...arm.end);anchors=Array.from({length:4},(_,j)=>armCurve.getPoint(j/3,curveStart).toArray());}
  if(limbStudy)limbStudy.arms.push([anchors[0],anchors[1],anchors[3]]);
  o.limbRig.arms[i].update(anchors,{type:'arm',kind:o.kind,...(isPlayer&&humanoidJointDeformation&&liveArms?.arms?{preserveJointCenters:true}:{}),tension:arm.tension,reduced,detail:o.detail,radiusScale:genes.arm*muscleRadiusScale(arm.tension,isPlayer&&i===1?(p.handshake||p.slobber||p.slappy||0):0,reduced||quiet)});
  if(isPlayer&&humanoidLiveHead)humanoidLiveHead.poseShoulder(i,anchors[0]);
  const hand=o.arms[i][3];hand.position.set(...arm.end);hand.scale.setScalar(arm.handRadius);
 }
 o.gland.visible=!!visual?.attack.gland.visible;o.gut.visible=!!visual?.attack.gut.visible;
 if(visual){
  o.gland.position.set(...visual.glandPosition);o.gland.scale.set(...visual.attack.gland.scale);o.gut.scale.set(...visual.attack.gut.scale);
 }
 const antenna=visual?.attack.antenna;
 for(let i=0;i<2;i++){const [rod,tip]=o.antennae[i],side=i?1:-1,enabled=antenna?antenna.visible:o.kind==='intern';rod.visible=tip.visible=enabled;const x=side*(antenna?.spread??9),y=antenna?.height??45;bone(rod,side*4,34,0,x,y,0,1.5);tip.position.set(x,y,0);tip.scale.setScalar(antenna?.tipRadius??3);}
 if(visual){
  pistonArt?.prepare();humanoidTalons?.prepare();const talonsAllowed=liveArms?.mode==='articulated'&&!quiet;
  const bounds=o.eyeRigs.map((eye,i)=>({id:'eye'+i,center:eye.position.toArray(),radius:i?4.5:5.5}));bounds.push({id:'jaw',center:o.jaw.position.toArray(),radius:Math.max(...o.jaw.scale.toArray())});
  for(let i=0;i<2;i++){const hand=o.arms[i][3];bounds.push({id:'hand'+i,center:hand.position.toArray(),radius:Math.max(...hand.scale.toArray())*Math.max(humanoidTalons?.handRadiusFactor(i,talonsAllowed)??1,i===1&&pistonArt&&p.pistonFist>0?PISTON_PROTECTED_RADIUS_FACTOR:1)});}

  if(humanoidLiveHead)bounds.push(...humanoidLiveHead.protectedBounds());
  const organMotion=organMotionInput(visual,{director:useDirector,reduced,terminal:quiet});
  const clearance=playerMutation.pose({elapsed:t,weapon:quiet?{}:w,organMotion,localGrowth:heroOrgans?visual.localGrowth:undefined,quiet:!!quiet,hit:hit?.flash||0,reduced:reduced||quiet,protectedBounds:bounds,legAnchors,shockProgress:visual.fusion.progress,attachment:visual.attachment,fusion:visual.fusion,acidMorph:visual.acidMorph,fusionResponse:visual.fusionResponse,evolutionResponse:visual.evolutionResponse,actorHeading:heading,sampleTendrilPose:tendrilModule?.sampleTendrilAnchors,sampleSpinePose:creatureArt.sampleSpine});
  const talonResult=humanoidTalons?.applyHands({allowed:talonsAllowed,time:t});
  if(isPlayer&&spineReview)spineEvidence={runId:arsenalRunId,time:t,paused:sim.paused,reduced,rank:p.returningSpine??0,spit:p.spit,motion:arsenalMotion?.motion??null,catchPose:arsenalMotion?.starterInput?.spineCatch??null,accepted:liveArms?.accepted??[],mode:liveArms?.mode??null,receipts:spineReceiptsEvidence,hand:o.arms[0][3].position.toArray(),snapshot:arsenalPacket?.spine??null};
  if(pistonArt){
   const hand=o.arms[1][3],ordinary=[ball];
   if(talonResult?.hands[1]?.mode==='talon')ordinary.push(hand.geometry);
   let wristAlignment={mode:pistonWristReview?'unavailable':'disabled'};
   const art=pistonArt.apply({enabled:talonsAllowed,progression:p,ordinaryGeometries:ordinary,acceptGeometry:row=>{
    if(pistonWristHost){wristAlignment=pistonWristHost.propose({enabled:talonsAllowed,arm:liveArms?.arms?.[1],geometry:row.geometry,bodyMatrix:o.body.matrix});if(wristAlignment.mode==='aligned')return true;}
    return pistonHandClearance(row,o.body.matrix,extremityFloorBottom);
   }});
   if(art.mode==='piston'&&wristAlignment.mode==='aligned'){if(!pistonWristHost.apply(wristAlignment))wristAlignment={mode:'apply-rejected'};}else if(wristAlignment.mode==='aligned')wristAlignment={mode:'art-rejected'};
   pistonEvidence={runId:arsenalRunId,time:t,paused:sim.paused,reduced,rank:p.pistonFist??0,spit:p.spit,art,mode:liveArms?.mode??null,motion:arsenalMotion?.motion??null,accepted:liveArms?.accepted??[],receiptCount:pistonReceiptCount,receipt:pistonLastReceipt,wristAlignment,handQuaternion:hand.quaternion.toArray(),grounded:jointSample?.grounded??null,meleePosture:jointSample?.meleePosture??null,appliedBody:[o.body.position.y,o.body.rotation.x,o.body.rotation.z],hand:hand.position.toArray(),handGeometryVertices:hand.geometry.attributes.position.count};
  }
  if(humanoidJointDeformation){jointDeformationEvidence=inspectLiveHumanoidMesh(THREE,o,jointSample,liveArms,humanoidBiped.footMeshes());
   if(params.get('humanoidPosedClearance')==='1')jointDeformationEvidence.posedClearance=inspectPosedArmPacket(THREE,o,jointSample,liveArms,[{id:'torso',mesh:o.core},{id:'jaw',mesh:o.jaw},{id:'gland',mesh:o.gland},{id:'gut',mesh:o.gut},...o.eyeSockets.map((mesh,i)=>({id:'eye-socket-'+i,mesh})),...(humanoidLiveHead?.clearanceMeshes()??[])]);
  }
  humanoidLiveHead?.record(t,clearance);
  if(liveArms){const hands=o.arms.map(a=>a[3].position.toArray());liveArmEvidence={time:t,paused:sim.paused,reduced,mode:liveArms.mode,reason:liveArms.reason,requested:liveArms.requested??false,accepted:liveArms.accepted??[],hands,expected:liveArms.arms?.map(a=>a.end)??null,handBottoms:liveArms.handBottoms??null,unresolvedOrganProxies:clearance.unresolved.length};}
  if(profiling)organEvidence=organMotionEvidence(organMotion,clearance);
  if(profiling&&heroOrgans){const layout=clearance.layouts.find(r=>r.id==='bioelectricHorn');stage.dataset.heroHorn=JSON.stringify(layout?{rank:p.bioelectricHorn,coreScale:layout.coreScale,factor:layout.factor}:null);}
  for(const limb of [...o.limbRig.legs,...o.limbRig.arms])limb.mesh.material=playerSkin.get('player','skin',{hit:hit?.flash||0});
 }
 if(o.detailRig)o.detailRig.update(sampleCreatureDetails({kind:o.visualKind,id,coreScale:o.core.scale.toArray(),hp:damageMarks?health?.hp:undefined,maxHp:damageMarks?health?.maxHp:undefined,bossDetail:o.bossArt?null:bossDetail}));
 if(o.bossArt)o.bossArt.render({sampleSurface:direction=>surfaceModule.surfaceFrame((x,y,z)=>sculptPoint(x,y,z,o.visualKind),direction,posedScale,o.core.position.toArray()),bossPose:bossAccent,reduced});
}
const actors=new Map(),corpses=new Map(),player=makeCreature('player');scene.add(player.root);
stage.dataset.heroFace=JSON.stringify(creatureArt.heroFaceSnapshot());
const regionalSurface=createRegionalSurfaceHost({THREE,factory:heroMaterials?optionalArt['./creature/skin-textures.mjs']?.createHeroOrganSurfaceParams:optionalArt['./creature/skin-textures.mjs']?.createOrganSurfaceParams,borrowed:skinTextureHost.borrowMaps(),unit:ball,enabled:params.get('organSurface')!=='0',profiling});
stage.dataset.organSurfaceEnabled=String(regionalSurface.enabled);
const organicBank=createOrganicMaterialBank(THREE.MeshStandardMaterial,{organSurfaceParams:regionalSurface.params,heroMaterials}),playerFlashSkin=mats.player.clone();
const playerSkin={get(kind,tag,cues){return tag==='skin'?(cues?.hit>.22?playerFlashSkin:mats.player):regionalSurface.track(heroMaterialEvidence.track(organicBank.get(kind,tag,cues),cues),tag);}};
const heroRankReview=profiling&&heroOrgans&&params.get('heroRankReview')==='1';stage.dataset.heroRankReview=String(heroRankReview);
const heroTorso=createHeroTorsoHost({params,g08:g08.enabled,THREE,unitGeometry:ball});
const humanoidLiveTorso=humanoidLiveTorsoEnabled(params,g08.enabled,heroTorso);stage.dataset.humanoidLiveTorso=String(humanoidLiveTorso);
const humanoidJointReview=humanoidJointReviewEnabled(params,g08.enabled,useDirector,heroTorso.heroForm),humanoidReview=createHumanoidJointReview(humanoidJointReview,humanoidJointReview&&params.get('humanoidCombatReview')==='1',humanoidJointReview&&params.get('humanoidCombatReview')==='1'&&params.get('humanoidAttachmentReview')==='1');stage.dataset.humanoidJointReview=String(humanoidJointReview);
const livePalette=selectLiveHumanoidPalette(params,humanoidLiveTorso,humanoidJointReview);stage.dataset.humanoidPalette=livePalette?.id??'off';
const humanoidBiped=humanoidBipedEnabled(params,humanoidLiveTorso,humanoidJointReview)?createHumanoidBipedHost({THREE,actor:player,unit:ball,palette:livePalette?.colors}):null;stage.dataset.humanoidBiped=String(!!humanoidBiped);
const humanoidLiveArms=humanoidLiveArmsEnabled(params,humanoidBiped,params.get('humanoidCombatReview')==='1');stage.dataset.humanoidLiveArms=String(humanoidLiveArms);let liveArmEvidence=null;
const humanoidLiveHead=humanoidLiveHeadEnabled(params,humanoidBiped,humanoidLiveArms)?createHumanoidLiveHeadHost({THREE,actor:player,unit:ball,palette:livePalette?.colors}):null;stage.dataset.humanoidLiveHead=String(!!humanoidLiveHead);
const humanoidTalons=humanoidTalonsEnabled(params,humanoidLiveHead)?createHumanoidTalonsHost({THREE,mergeGeometries,actor:player,unit:ball,palette:livePalette?.colors}):null;stage.dataset.humanoidTalons=String(!!humanoidTalons);
const humanoidJointDeformation=humanoidJointDeformationEnabled(params,humanoidBiped,humanoidLiveArms);stage.dataset.humanoidJointDeformation=String(humanoidJointDeformation);let jointDeformationEvidence=null;
 const pistonReview=pistonPracticeEnabled(params,{g08:g08.enabled,art:!!(humanoidTalons&&humanoidJointDeformation),director:useDirector,profile:profiling,available:availableSelectableStarterWeapons({pistonFistEnabled:true})});
 const pistonArt=pistonReview?createPistonHandArt({THREE,hand:player.arms[1][3]}):null;
 const pistonWristReview=!!pistonArt&&params.get('pistonWrist')==='1',pistonWristHost=pistonWristReview?createPistonWristHost(player.arms[1][3]):null;stage.dataset.pistonWristReview=String(pistonWristReview);
 const spineReview=spinePracticeEnabled(params,{g08:g08.enabled,art:!!(humanoidTalons&&humanoidJointDeformation),director:useDirector,profile:profiling,available:availableSelectableStarterWeapons({returningSpineEnabled:true})});
 const spineArt=spineReview?createReturningSpineArt({THREE,parent:scene}):null;
 let spineReceiptsEvidence=emptySpineEvidence(),spineEvidence=null;
 stage.dataset.spineReview=String(spineReview);
 let arsenalPacket=null,arsenalState=null,arsenalRunId=0,pistonLastReceipt=null,pistonReceiptCount=0,pistonEvidence=null;
 stage.dataset.pistonReview=String(pistonReview);
 const duelCamera=duelCameraEnabled(params,{piston:pistonReview||spineReview,heroFraming,heroDanger});stage.dataset.duelCamera=String(duelCamera);
 const duelDiagnostics=duelDiagnosticsEnabled(params,duelCamera);stage.dataset.duelDiagnostics=String(duelDiagnostics);
stage.dataset.heroTorso=JSON.stringify(heroTorso.snapshot(player.core.geometry));stage.dataset.heroForm=heroTorso.heroForm;
const playerMutation=createPlayerMutationRig({THREE,actor:player,unitGeometry:ball,heroDetail:heroTorso.heroDetail,heroForm:heroTorso.heroForm,...(humanoidLiveTorso?{heroTorsoStudy:'integrated',torsoPigment:livePalette?(T,g,u)=>applyHumanoidTorsoPigment(T,g,u,livePalette.colors):applyHumanoidTorsoPigment}:{}),heroMaterials,torsoUnitGeometry:heroTorso.unitGeometry,baseGeometry:cores.player,bank:playerSkin,bodyDuration:.45,torsoMaterial:base=>base===playerFlashSkin?flashMats.player:coreMats.player});
// Only detached enemy rigs are pooled; corpses keep their lease until removal.
const creaturePool=createCreaturePool({scene,create:makeCreature,
 onReuse:actor=>runCreatureCleanup([()=>actor.focusedLimbAdapter?.prepare(),()=>{actor.focusedLimbAnchors=null;actor.focusedLimbEvidence=null;resetLiveVelocity(actor);resetEnemyLayer(actor);},()=>actor.limbRig.reset(),()=>actor.detailRig?.reset(),()=>actor.bossArt?.reset(),()=>{actor.detail='high';actor.genetics=null;actor.enemyTransition=null;}],'Creature reuse failed'),onDiscard:actor=>runCreatureCleanup([()=>actor.focusedEnemyVisual?.dispose(),()=>actor.focusedLimbAdapter?.dispose(),()=>actor.limbRig.dispose(),()=>actor.detailRig?.dispose(),()=>actor.bossArt?.dispose()],'Creature discard failed')});
const deathRingGeo=new THREE.RingGeometry(.82,1,32),deathRingMat=new THREE.MeshBasicMaterial({color:0xd0b58e,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide});
const combatFeedback=createCombatFeedback(),fusionHost=createFusionHost(),evolutionHost=createEvolutionHost(),impactTint=new THREE.Color();
$('impact-camera').checked=params.get('impactCamera')==='1';
let impacts=[],impactGroups=new Map();const latestHits=new Map();const particles=new THREE.InstancedMesh(ball,new THREE.MeshBasicMaterial({color:0xffffff}),MAX_IMPACTS*6);particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);particles.frustumCulled=false;particles.count=0;particles.setColorAt(0,impactTint.setHex(0xd4bf8a));particles.instanceColor.setUsage(THREE.DynamicDrawUsage);scene.add(particles);const particleTransform=new THREE.Object3D();
function updateImpacts(reduced,rewards,budget,batch){const {events,cue}=combatFeedback.consume(batch===undefined?sim.drainImpacts():batch,sim.elapsed,rewards);polish.push(events);if(cue)audio.cue(cue);queueDeaths(events,reduced);impacts=activeImpacts(impacts,events,sim.elapsed);impactGroups=indexImpactsByTarget(impacts);latestHits.clear();let count=0;for(const event of impacts){latestHits.set(event.target,event);if(!budget.particles)continue;impactTint.setHex(impactColor(event));for(let i=0;i<budget.particles;i++){const p=impactParticle(event,i,sim.elapsed);particleTransform.position.set(p.x,p.y,p.z);particleTransform.scale.setScalar(p.size);particleTransform.updateMatrix();particles.setColorAt(count,impactTint);particles.setMatrixAt(count++,particleTransform.matrix);}}particles.count=count;particles.instanceMatrix.needsUpdate=true;if(count)particles.instanceColor.needsUpdate=true;return events;}
function hitFor(id,heading,reduced){const events=impactGroups.get(id);return events?.length?combineImpactPoses(events,sim.elapsed,heading,reduced):null;}
const shotMat=mat(0xadd96b,.32),hostileMat=mat(combatColors.hostile,.45),coinMat=mat(0x70cae5,.32);
const batch=(material,height,size,initialCapacity,geometry=ball)=>createSphereBatch({THREE,scene,geometry,material,height,size,initialCapacity});
const shotBatch=batch(shotMat,12,2.8,32),hostileBatch=batch(hostileMat,12,4,16),bubbleBatch=batch(bubbleMat,12,7,16),xpGeo=new THREE.OctahedronGeometry(1),pickupBatch=batch(coinMat,8,3,128,xpGeo);
const goldMat=mat(0xf6d34e,.24),goldGeo=new THREE.CylinderGeometry(.95,.95,.4,12),goldBatch=batch(goldMat,9,4.8,128,goldGeo);
const roleVisuals={
 swarm:{geometry:new THREE.OctahedronGeometry(1),material:mat(0xf1cb73)},
 armored:{geometry:new THREE.BoxGeometry(1,1,1),material:mat(0xb6bec8)},
 toxic:{geometry:new THREE.IcosahedronGeometry(1),material:mat(0x99db54)},
 support:{geometry:new THREE.TorusGeometry(.65,.23,6,12),material:mat(0xd4a4f0)},
 tank:{geometry:new THREE.BoxGeometry(1,1,.65),material:mat(0x7fa8df)},
 medic:{geometry:new THREE.TorusGeometry(.65,.23,6,12),material:mat(0x9bdac0)},
 controller:{geometry:new THREE.OctahedronGeometry(1),material:mat(0xb39beb)},
 exploder:{geometry:new THREE.IcosahedronGeometry(1),material:mat(0xff8b55)},
 splitter:{geometry:new THREE.BoxGeometry(1,1,1),material:mat(0xf3be73)},
 fragment:{geometry:new THREE.OctahedronGeometry(.65),material:mat(0xf3be73)},
 shield:{geometry:new THREE.TorusGeometry(.85,.14,6,16),material:mat(0x8ad8ed)}
};
const roleItems=Object.fromEntries(Object.keys(roleVisuals).map(k=>[k,[]]));
const roleBatches=Object.fromEntries(Object.entries(roleVisuals).map(([k,v])=>[k,batch(v.material,48,4,8,v.geometry)]));
const itemBatches=[shotBatch,hostileBatch,bubbleBatch,pickupBatch,goldBatch,...Object.values(roleBatches)];
const burstEffects=createBurstEffects({THREE,scene}),combatStreaks=createCombatStreaks({THREE,scene}),evolutionEffects=createEvolutionEffects({THREE,scene}),interceptionEffects=createInterceptionEffects({THREE,scene});
const machineMarker=mesh(new THREE.CylinderGeometry(22,28,32,8),mat(0x8b76a5,.45),scene);machineMarker.visible=false;
const machineRing=mesh(new THREE.RingGeometry(86,90,40),new THREE.MeshBasicMaterial({color:0xd9a8ef,transparent:true,opacity:.45,side:THREE.DoubleSide}),scene);machineRing.rotation.x=-Math.PI/2;machineRing.visible=false;
function removeActor(o){resetLiveVelocity(o);resetEnemyLayer(o);o.focusedEnemyVisual?.prepare();o.focusedLimbAdapter?.prepare();o.focusedLimbEvidence=null;spatial.consumeStale(o);creaturePool.release(o);}
function removeCorpse(id){const c=corpses.get(id);if(c){removeActor(c.actor);if(c.ring)scene.remove(c.ring);corpses.delete(id);}}
function queueDeaths(events,reduced){
 for(const e of deathEvents(events)){
  if(corpses.has(e.target))continue;
  let o=actors.get(e.target);const hadLiveActor=!!o;actors.delete(e.target);
  if(reduced){if(o)removeActor(o);continue;}
  if(!o)o=creaturePool.acquire(e.creature);
  o.focusedEnemyVisual?.prepare();o.focusedLimbAdapter?.prepare();o.focusedLimbEvidence=null;resetLiveVelocity(o);resetEnemyLayer(o);
  if(spatial.consumeStale(o)||!o.gait){o.gait=null;o.feet=null;o.root.position.set(e.x,0,e.y);poseCreature(o,e.born,e.target,Math.atan2(e.dx,e.dy),false,{}, {},false);}
  if(o.warning)o.warning.root.visible=false;
  o.root.visible=true;o.shadow.visible=false;
  const style=deathPose(e,e.born).style,ring=style==='heavy'||style==='burst'?mesh(deathRingGeo,deathRingMat,scene):null;if(ring){ring.rotation.x=-Math.PI/2;ring.position.set(e.x,.65,e.y);}
  corpses.set(e.target,{event:e,actor:o,ring,presentation:corpsePresentation(g08.enabled&&params.get('creatureArt')==='1',hadLiveActor?o:null),heading:o.root.rotation.y,scale:o.root.scale.x,bodyY:o.body.position.y,bodyRoll:o.body.rotation.z});
 }
 for(const id of corpseEvictions([...corpses.values()].map(c=>c.event)))removeCorpse(id);
}
function updateCorpses(reduced){
 for(const [id,c] of corpses){const p=deathPose(c.event,sim.elapsed,c.presentation);if(reduced||p.done){removeCorpse(id);continue;}const o=c.actor;
  o.root.position.set(c.event.x+p.x,p.y,c.event.y+p.z);o.root.rotation.set(p.pitch,c.heading,p.roll);o.root.scale.set(c.scale*p.sx,c.scale*p.sy,c.scale*p.sz);
  if(c.ring){const radius=(p.style==='heavy'?48:32)*Math.min(1,p.u*1.7)+4;c.ring.scale.set(radius,radius,1);c.ring.visible=p.u<.72;}
  o.body.position.y=c.bodyY*(1-p.curl);o.body.rotation.z=c.bodyRoll*(1-p.curl);for(const eye of o.eyeRigs)eye.scale.y=Math.max(.12,1-p.curl);o.core.material=torsoBank.get(coreMats[o.visualKind],o.visualKind,id);
 }
}
function clearMap(map){for(const o of map.values())removeActor(o);map.clear();}
const arcGeo=new THREE.BufferGeometry();const arcPositions=new Float32Array(3*32);arcGeo.setAttribute('position',new THREE.BufferAttribute(arcPositions,3));arcGeo.setDrawRange(0,0);const electricArc=new THREE.Line(arcGeo,new THREE.LineBasicMaterial({color:0xc4f9f3}));electricArc.frustumCulled=false;scene.add(electricArc);
const sweep=mesh(new THREE.RingGeometry(67,78,32,1,-Math.PI/3,Math.PI*2/3),new THREE.MeshBasicMaterial({color:combatColors.sweep,transparent:true,opacity:combatColors.sweepOpacity,side:THREE.DoubleSide}),scene);
sweep.rotation.x=-Math.PI/2;sweep.visible=false;
const combatEvidence=()=>combatMaterialEvidence(combatContrast,{warning:warnMat,spawn:spawnMat,control:controlMat,sweep:sweep.material,hostile:hostileMat});stage.dataset.combatContrastEvidence=JSON.stringify(combatEvidence());
let sim,profile,runHost,journal,archiveHost,recoveryUI,paused=false,heading=0,frames=9,closed=false,activePreset='base';
const practice=params.get('practice')==='1',ecosystem=practice&&params.get('ecosystem')==='1',tacticalPractice=practice&&params.get('tactics')==='1';
 const bridgeReview=bridgePracticeEnabled(params,{duel:duelCamera,practice,deck:typeof createFocusedBattlefield==='function'&&!!arenaDetails.group});
 const bridgeHost=bridgeReview?createBridgeHost({legacy:[floor,grid,arenaDetails.group],factory:bounds=>createFocusedBattlefield(THREE,scene,bounds,{theme:'containment',quality:'high'})}):null;
 let bridgeVisual=null;stage.dataset.bridgeReview=String(bridgeReview);
 const combatTraceFixture=pistonReview&&!bridgeReview&&params.get('pistonFixture')==='1';
 const combatTraceReview=combatTraceEnabled(params,bridgeReview,profiling,combatTraceFixture),combatTrace=combatTraceReview?createCombatTrace():null;stage.dataset.combatTraceReview=String(combatTraceReview);
 const contactTraceReader=createContactTraceReader(combatTraceReview&&params.get('contactTrace')==='1');
 const contactChoreographyReview=combatTraceReview&&params.get('contactChoreography')==='1',contactChoreographyHost=createContactChoreographyHost(contactChoreographyReview);let choreographyContacts=[];stage.dataset.contactChoreographyReview=String(contactChoreographyReview);
 const combatLayerReview=layerReviewEnabled(params,contactChoreographyReview);stage.dataset.combatLayerReview=String(combatLayerReview);
 const focusedEnemyReview=focusedEnemyReviewEnabled(params,{bridge:bridgeReview,rigid:!!rigidBatch,detail:detailLOD,marks:damageMarks||directionalMarks});stage.dataset.focusedEnemyReview=String(focusedEnemyReview);
 const focusedEnemyBank=focusedEnemyReview?createFocusedEnemyBank({THREE,mergeGeometries}):null;
 const focusedLimbReview=focusedLimbEnabled(params,{bridge:bridgeReview,profile:profiling,rigid:!!rigidBatch,detail:detailLOD,marks:damageMarks||directionalMarks});stage.dataset.focusedLimbReview=String(focusedLimbReview);
 const velocityReview=velocityReviewEnabled(params,{bridge:bridgeReview,profile:profiling,biped:!!humanoidBiped,arms:humanoidLiveArms});stage.dataset.velocityReview=String(velocityReview);let velocityPlayer=null,velocityEnemies=new Map();
 const groundedBridgeReview=bridgeReview&&!!humanoidBiped&&humanoidLiveArms&&pistonReview&&params.get('groundedCombat')==='1';stage.dataset.groundedBridgeReview=String(groundedBridgeReview);
 const meleePostureReview=meleePostureEnabled(params,{profile:profiling,biped:!!humanoidBiped,arms:humanoidLiveArms,piston:pistonReview});stage.dataset.meleePostureReview=String(meleePostureReview);
 // G14D18: evaluate after ALL dependencies initialize (including tactics).
 const crowdedStatus=crowdedHeroReviewStatus(params,{jointDeformation:!!humanoidJointDeformation,head:!!humanoidLiveHead,talons:!!humanoidTalons,palette:!!livePalette,framing:heroFraming,danger:heroDanger,lighting:visualConfig.lighting,tactics:tacticalPractice});
 const crowdedHeroReview=crowdedStatus.enabled;stage.dataset.crowdedHeroReview=String(crowdedHeroReview);
 if(params.get('crowdedHeroReview')==='1')stage.dataset.crowdedHeroGate=JSON.stringify(crowdedStatus);
$('tactical-preset').hidden=$('tactical-preset').disabled=!tacticalPractice;
$('acid-trail-preset').hidden=$('acid-trail-preset').disabled=!acidTrail;
$('parasite-seeds-preset').hidden=$('parasite-seeds-preset').disabled=!parasiteSeeds;
$('chitin-blades-preset').hidden=$('chitin-blades-preset').disabled=!chitinBlades;
$('toxic-glands-preset').hidden=$('toxic-glands-preset').disabled=!toxicGlands;
$('bioelectric-horn-preset').hidden=$('bioelectric-horn-preset').disabled=!bioelectricHorn;
$('serrated-tissue-preset').hidden=$('serrated-tissue-preset').disabled=!serratedTissue;
$('adaptive-membrane-preset').hidden=$('adaptive-membrane-preset').disabled=!adaptiveMembrane;
const experimentalFusion=practice&&(g08.enabled||params.get('slobber')==='1'||params.get('fusion')==='1');
for(const id of ['g08-arsenal-preset','g08-fortress-preset','g08-specialist-preset'])$(id).hidden=$(id).disabled=!g08.enabled;
$('slobber-plan-option').hidden=$('slobber-plan-option').disabled=!experimentalFusion;
for(const id of ['slobber-preset','acid-preset','handshake-preset','dual-fusion-preset'])$(id).hidden=$(id).disabled=!experimentalFusion;
if(pistonReview){const option=document.createElement('option');option.value='piston-fist';option.textContent='Piston Fist (practice starter)';$('preset').append(option);}
 if(spineReview){const option=document.createElement('option');option.value='returning-spine';option.textContent='Returning Spine (practice starter)';$('preset').append(option);}
 if(practice&&Array.from($('preset').options).some(o=>!o.disabled&&o.value===params.get('preset')))$('preset').value=params.get('preset');
 if((duelCamera&&['piston-fist','returning-spine'].includes($('preset').value))||(spineReview&&$('preset').value==='returning-spine'&&params.get('spineFixture')==='1'))$('auto').checked=false;
const spatialEnabled=params.get('spatial')==='1',spatial=createCreatureVisibility({THREE,enabled:spatialEnabled});
const itemVisibility=spatialEnabled?spatial.shouldRenderSphere:undefined;
const frameMetrics=createFrameMetrics(),benchmarkMode=benchmarkEnabled(params);
let gameBenchmark=null;
function publishBenchmark(){if(gameBenchmark&&gameBenchmark.status!=='recording'){stage.dataset.benchmark=JSON.stringify(gameBenchmark.report());stage.dataset.benchmarkStatus=gameBenchmark.status;}}
function cancelBenchmark(reason){gameBenchmark?.cancel(reason);publishBenchmark();}
const activeCrowd=()=>crowdCount(params,g08.enabled,tacticalPractice,$('preset').value);
function benchmarkConfig(){return {...(humanoidLiveTorso?{humanoidLiveTorso:true}:{}),warningPerimeter,pilotLinks,combatContrast,heroDanger,heroForm:heroTorso.heroForm,arenaContrast,visualLighting:visualConfig.lighting,visualContact:visualConfig.contact,heavyImpact,adaptiveMembrane,serratedTissue,bioelectricHorn,hornArcs:hornArcsEnabled,toxicGlands,toxicCloud:toxicCloudEnabled,chitinBlades,chitinArt:chitinHost.artSnapshot().mode,parasiteSeeds,acidTrail,acidPoolArt:acidTrailHost.artSnapshot().mapped,skinTexture:skinTextureHost.size,organSurface:regionalSurface.enabled,floorSurface:floorSurfaceHost.mode,biomeDepth:environmentEvidence.depth,bossPartArt:!!artDetails.partGeometry,ornamentArt:artDetails.roleEnabled,faceArt:creatureArt.faceEnabled,heroFace:creatureArt.heroFaceSnapshot().mode,heroTorso:heroTorso.snapshot().mode,heroAnimation,heroMaterials,enemyMinimal,heroFraming,spineArt:creatureArt.spineEnabled,director:useDirector,rigidBatch:!!rigidBatch,crowd:activeCrowd(),preset:$('preset').value,width:viewportWidth,height:viewportHeight,windowWidth:window.innerWidth,windowHeight:window.innerHeight,dpr:adaptive.ratio,quality:resolution.mode,spatial:spatialEnabled,lod:detailLOD,effects:$('combat-effects').value,reduced:$('reduced').checked,camera:$('camera-mode').value,freezeCapture:heroReview.freeze,recoil:$('impact-camera').checked,damage:$('damage-feedback').checked,threat:$('threat-feedback').checked,sound:$('sound').checked,auto:$('auto').checked,policy:ui.policy(),three:THREE.REVISION,ecosystem,tacticalPractice,experimentalFusion,g08:g08.enabled,biome:g08.theme,damageMarks,directionalMarks};}
const audio=createCombatAudio({enabled:()=>$('sound').checked,AudioContext:window.AudioContext||window.webkitAudioContext});
const cosmeticOnlyGold=cosmeticOnlyGoldPolicy(params,practice,g08.enabled);
stage.dataset.cosmeticOnlyGold=String(cosmeticOnlyGold);
const mutationTray=mutationTrayEnabled(params),liveMutation=mutationTray&&typeof VisualCombat.prototype.setPauseOnLevelUp==='function'&&typeof Object.getOwnPropertyDescriptor(VisualCombat.prototype,'pauseOnLevelUp')?.get==='function';
stage.dataset.mutationTray=String(mutationTray);stage.dataset.liveMutation=String(liveMutation);
// Isolated D baseline may not yet carry A's public-hotfix core. Never pretend it supports live selection.
$('pause-on-level-up').disabled=!liveMutation;$('pause-on-level-up').checked=!liveMutation;
const ui=createRunUI({document,mutationTray,cosmeticOnlyGold,getRun:()=>runHost,getProfile:()=>profile,restart,resetClock:()=>frameLoop.resetClock(),confirm:message=>{try{return window.confirm(message);}finally{frameLoop.resetClock();}},retry:retrySave,playSound:kind=>audio.cue(kind)});
const projected=new THREE.Vector3();
const polish=createPolishUI({document,stage,project:(x,y,z)=>projected.set(x,y,z).project(camera),getSim:()=>sim,getJournal:()=>journal,experimental:experimentalFusion,g08:g08.enabled,resetClock:()=>frameLoop.resetClock(),releaseInput:()=>resetInput()});
function retrySave(){if(!profile?.active||!runHost)return false;if(sim.runPhase==='settlement')return runHost.retrySettlement();if(profile.session.status==='write-failed'&&profile.session.retryStorage?.()!==true)return false;if(archiveHost&&runHost.saveBlocked){const result=runHost.retryArchive();recoveryUI?.refresh();return result==='ok'||result==='idle';}return profile.session.status==='ready';}
const skinColors={base:0x687d5d,conductive:0x5d8c9c,survivor:0xb38b54,predator:0xa26877},skinNames={base:'Original',conductive:'Conductive · fuse Shock Bubbles',survivor:'Survivor · win a run',predator:'Predator · 100 kills'};
const skin=$('skin'),flashColor=new THREE.Color(0xffe1b9);
function applySkin(){
 const value=skin.value;if(!journal?.cosmetics().includes(value))return;
 const hex=skinColors[value];mats.player.color.setHex(livePalette?.colors.skin??hex);coreMats.player.color.setHex(humanoidLiveTorso?0xffffff:hex);flashMats.player.color.copy(coreMats.player.color).lerp(flashColor,.55);playerFlashSkin.color.copy(mats.player.color).lerp(flashColor,.55);
}
function refreshCosmetics(){
 const available=journal.cosmetics(),previous=skin.value;
 skin.replaceChildren(...available.map(id=>{const option=document.createElement('option');option.value=id;option.textContent=skinNames[id];return option;}));
 skin.value=available.includes(previous)?previous:'base';skin.disabled=false;applySkin();
}
skin.onchange=applySkin;
function newSimulation(wallet){
 const s=new VisualCombat(true,wallet,experimentalFusion,ecosystem,{...pistonCoreOptions(pistonReview,$('preset').value),...spineCoreOptions(spineReview,$('preset').value),...bridgeCoreOptions(bridgeReview,$('preset').value),...bridgeOpeningOptions(params,bridgeReview,$('preset').value,cosmeticOnlyGold),...bridgeSizeOptions(params,bridgeReview,$('preset').value,cosmeticOnlyGold),exploders:tacticalPractice,splitters:tacticalPractice,tactics:tacticalPractice,synergies:tacticalPractice,advancedBoss:bossPractice.enabled,acidTrail,parasiteSeeds,chitinBlades,toxicGlands,bioelectricHorn,serratedTissue,adaptiveMembrane,cosmeticOnlyGold,pauseOnLevelUp:!liveMutation||$('pause-on-level-up').checked},g08.enabled,g08.enabled,g08.enabled);
 stage.dataset.coreCosmeticOnlyGold=String(s.progression.cosmeticOnlyGold===true);
 if(practice&&bossPractice.fixture&&$('preset').value==='boss'&&seedBossFixture(s,bossPractice.fixture,newBoss,newElite)){s.setPause('start',false);return s;}
 if(practice){const preset=$('preset').value;if(preset==='all')Object.assign(s.progression,{slappy:1,bubble:1,wiring:1,speed:2});if(preset==='shock')Object.assign(s.progression,{slappy:1,shock:1,speed:2});if(preset==='melee')Object.assign(s.progression,{spit:0,slappy:3,speed:1});if(preset==='tank'){Object.assign(s.progression,{health:3,speed:1});s.hp=s.progression.maxHp;}if(preset==='boss'){Object.assign(s.progression,{spit:3,slappy:2,shock:2,health:2,speed:2});s.hp=s.progression.maxHp;s.elapsed=BOSS_RULES.appearAt;}if(preset==='slobber'&&experimentalFusion)Object.assign(s.progression,{spit:0,slappy:0,slobber:3,speed:2});if(preset==='acid'&&experimentalFusion)Object.assign(s.progression,{spit:0,acid:3,speed:2});if(preset==='handshake'&&experimentalFusion)Object.assign(s.progression,{spit:0,handshake:3,speed:2});if(preset==='dual-fusion'&&experimentalFusion)Object.assign(s.progression,{spit:0,acid:3,handshake:3,speed:2});}
 // All rank injections, seeded enemies, projectiles and XP fixtures are practice-only,
 // independently of renderer capability gates or future public expansion enablement.
 if(practice){
 if(acidTrail&&$('preset').value==='acid-trail'){Object.assign(s.progression,{spit:0,acidTrail:1});}
 if(parasiteSeeds&&$('preset').value==='parasite-seeds'){Object.assign(s.progression,{spit:0,parasiteSeeds:1});if(params.get('parasiteTest')==='1'&&!benchmarkMode){s.spawnTimer=1000;s.enemies.push({id:94001,x:s.position.x+70,y:s.position.y,hp:100},{id:94002,x:s.position.x+105,y:s.position.y,hp:100});}}
 if(chitinBlades&&$('preset').value==='chitin-blades'){Object.assign(s.progression,{spit:0,chitinBlades:1});if(params.get('chitinTest')==='1'&&!benchmarkMode){s.spawnTimer=1000;for(const [i,y] of [130,-130].entries())s.enemies.push({id:99001+i,x:s.position.x,y:s.position.y+y,hp:100});}}
 if(toxicGlands&&$('preset').value==='toxic-glands'){Object.assign(s.progression,{spit:0,toxicGlands:1});if(params.get('toxicTest')==='1'&&!benchmarkMode){s.spawnTimer=1000;s.enemies.push({id:95001,x:s.position.x+100,y:s.position.y,hp:100});}}
 if(bioelectricHorn&&$('preset').value==='bioelectric-horn'){Object.assign(s.progression,{spit:0,bioelectricHorn:1});if(params.get('hornTest')==='1'&&!benchmarkMode){s.spawnTimer=1000;for(const [i,x] of [80,130,180].entries())s.enemies.push({id:96001+i,x:s.position.x+x,y:s.position.y,hp:100});}}
 if(serratedTissue&&$('preset').value==='serrated-tissue'){Object.assign(s.progression,{spit:0,slappy:3,serratedTissue:1});if(params.get('bleedTest')==='1'&&!benchmarkMode){s.spawnTimer=1000;s.enemies.push({id:97001,x:s.position.x+32,y:s.position.y,hp:200});}}
 if(adaptiveMembrane&&$('preset').value==='adaptive-membrane'){Object.assign(s.progression,{spit:0,adaptiveMembrane:3,health:3});s.hp=s.progression.maxHp;if(params.get('adaptiveTest')==='1'&&!benchmarkMode){s.spawnTimer=1000;s.enemies.push({id:98001,x:s.position.x+12,y:s.position.y,hp:200});}}
 if(g08.enabled){const preset=$('preset').value;
  if(preset==='g08-arsenal')Object.assign(s.progression,{spit:0,neural:2,kinetic:2,tendril:2,bone:2,membrane:2,regeneration:2});
  if(preset==='g08-fortress'){Object.assign(s.progression,{spit:0,fortress:3});if(tacticalPractice)s.enemies.push({id:10001,x:s.position.x+60,y:s.position.y,hp:tacticalHp('tank'),tactical:newTactical('tank')});}
  if(preset==='g08-specialist'){Object.assign(s.progression,{spit:0,tendril:2,bone:2,membrane:2,regeneration:2});}
 }
 // Rank studies are practice fixtures only, never accepted XP upgrades.
 const heroRank=Number(params.get('heroRank'));
 if(heroOrgans&&[1,3,5].includes(heroRank)&&!benchmarkMode){if(chitinBlades&&$('preset').value==='chitin-blades'){s.progression.chitinBlades=heroRank;s.spawnTimer=1000;}if(bioelectricHorn&&$('preset').value==='bioelectric-horn'){s.progression.bioelectricHorn=heroRank;s.spawnTimer=1000;}}
 if(pistonReview&&$('preset').value==='piston-fist'&&params.get('pistonFixture')==='1'){s.spawnTimer=1000;s.enemies.push({id:99601,x:s.position.x+58,y:s.position.y,hp:500});}
 if(spineReview&&$('preset').value==='returning-spine'&&params.get('spineFixture')==='1'){s.spawnTimer=1000;s.enemies.push({id:99602,x:s.position.x+130,y:s.position.y,hp:500});}
 const crowd=crowdedHeroReview&&$('preset').value==='g08-arsenal'?12:activeCrowd();
 if(crowd){for(const p of crowdLayout(crowd,s.position,WORLD))s.enemies.push({id:p.id,x:p.x,y:p.y,hp:tacticalHp(p.role),tactical:newTactical(p.role)});}
 else if(tacticalPractice&&($('preset').value==='tactical-test'||g08.enabled&&$('preset').value==='g08-arsenal')){
  if($('preset').value==='tactical-test')Object.assign(s.progression,{spit:3,slappy:2,bubble:2,wiring:2});
  const add=(id,dx,dy,hp,extra)=>s.enemies.push({id,x:s.position.x+dx,y:s.position.y+dy,hp,...extra});
  add(10001,120,0,tacticalHp('tank'),{tactical:newTactical('tank')});add(10002,165,55,tacticalHp('support'),{tactical:newTactical('support')});add(10003,-130,0,tacticalHp('controller'),{tactical:newTactical('controller')});add(10004,0,135,EXPLODER.hp,{exploder:newExploder()});add(10005,0,-150,SPLITTER.hp,{splitter:'parent'});
 }
 if(crowdedHeroReview&&$('preset').value==='g08-arsenal')s.enemies.push({id:99101,x:s.position.x+175,y:s.position.y,hp:SHOOTER.hp,shooter:newShooter()});
 if(dangerFixture&&!benchmarkMode&&$('preset').value==='base'){s.progression.spit=0;s.spawnTimer=1000;if(dangerFixture==='shooter')s.enemies.push({id:99101,x:s.position.x+175,y:s.position.y,hp:SHOOTER.hp,shooter:newShooter()});else s.hostileShots.push({id:99102,x:s.position.x+260,y:s.position.y,vx:dangerFixture==='incoming'?-SHOOTER.shotSpeed:SHOOTER.shotSpeed,vy:0,life:SHOOTER.shotLife,damage:SHOOTER.damage});}
 if(useDirector&&params.get('interceptionTest')==='1'&&!benchmarkMode&&$('preset').value==='g08-specialist'){s.spawnTimer=1000;s.hostileShots.push({id:90001,x:s.position.x+60,y:s.position.y,vx:-190,vy:0,life:1,damage:12});}
 if(artDetails.roleEnabled&&params.get('roleArtTest')==='1'&&$('preset').value==='base'){s.progression.spit=0;s.spawnTimer=1000;for(const [i,variant] of ['swarm','armored','toxic','support'].entries()){const a=i*Math.PI/2;s.enemies.push({id:92001+i,x:s.position.x+Math.cos(a)*110,y:s.position.y+Math.sin(a)*110,hp:VARIANT_RULES[variant].hp,variant});}}
 if(practice&&mutationTray&&['1','fusion'].includes(params.get('mutationTrayTest'))&&$('preset').value==='base'){const fusionFixture=params.get('mutationTrayTest')==='fusion';if(fusionFixture)Object.assign(s.progression,{bubble:3,wiring:3});s.spawnTimer=1000;s.pickups.push({id:91001,x:s.position.x,y:s.position.y,value:fusionFixture?s.progression.threshold+6:s.progression.threshold});}
 // Test-only XP pickup fixture: no rank assignments, forced choice, or direct progression writes.
 const xpTestGates={acidTrail,parasiteSeeds,chitinBlades,toxicGlands,bioelectricHorn,serratedTissue,adaptiveMembrane};
 const xpTestId=params.get('expansionXpTest')??(params.get('acidTrailXpTest')==='1'?'acidTrail':'');
 if(practice&&liveMutation&&!benchmarkMode&&$('preset').value==='base'&&Object.hasOwn(xpTestGates,xpTestId)&&xpTestGates[xpTestId]&&Object.values(xpTestGates).filter(Boolean).length===1){
  s.spawnTimer=1000;s.pickups.push({id:93001,x:s.position.x,y:s.position.y,value:18});
 }
 }
 s.setPause('start',false);return s;
}
function resetScene(){
 // Match the actual core rectangle before starting a new render loop.
 bridgeVisual=bridgeHost?.sync(sim)??null;delete stage.dataset.bridgeEvidence;delete stage.dataset.focusedEnemyEvidence;delete stage.dataset.focusedLimbEvidence;delete stage.dataset.velocityEvidence;resetLiveVelocity(player);velocityPlayer=null;velocityEnemies.clear();combatTrace?.reset();contactTraceReader.reset();contactChoreographyHost.reset();choreographyContacts=[];delete stage.dataset.combatTrace;
 stage.dataset.bridgeAutoMode=bridgeAutoMode(params,bridgeReview,sim);stage.dataset.bridgeSize=sim.battlefield==='bridge'?sim.bridgeSize:'arena';
 stage.dataset.bridgeOpeningMode=sim.battlefield==='bridge'&&sim.encounterWavesEnabled&&bridgeOpeningOptions(params,bridgeReview,activePreset,cosmeticOnlyGold).bridgeOpeningPacing===true?'paced':'standard';
 if(bridgeReview){stage.dataset.bridgeMode=bridgeVisual.mode;$('floor-surface-status').textContent=bridgeVisual.mode==='bridge'?bridgeDeckLabel(sim.battleBounds):floorSurfaceHost.mode==='panels'?'Laboratory panels':'Reference grid';if(bridgeVisual.mode==='bridge')$('auto').checked=false;}
 delete stage.dataset.spineEvidence;spineArt?.reset();spineReceiptsEvidence=emptySpineEvidence();spineEvidence=null;delete stage.dataset.duelEvidence;delete stage.dataset.crowdedHeroEvidence;delete stage.dataset.pistonEvidence;pistonWristHost?.reset();pistonArt?.reset();arsenalRunId++;arsenalState=null;arsenalPacket=null;pistonLastReceipt=null;pistonReceiptCount=0;pistonEvidence=null;humanoidReview.reset();humanoidBiped?.reset();humanoidLiveHead?.reset();humanoidTalons?.reset();jointDeformationEvidence=null;delete stage.dataset.humanoidJointDeformationEvidence;delete stage.dataset.humanoidTalonsEvidence;delete stage.dataset.humanoidLiveHeadEvidence;liveArmEvidence=null;delete stage.dataset.humanoidLiveArmEvidence;delete stage.dataset.humanoidJointEvidence;delete stage.dataset.humanoidBipedEvidence;
 delete stage.dataset.heroFootprint;delete stage.dataset.heroRankReviewEvidence;delete stage.dataset.pilotLinkEvidence;pilotBatches=undefined;framePilotLinks=null;
 heroAnimationEvidence.reset();heroMaterialEvidence.reset();delete stage.dataset.heroAnimation;delete stage.dataset.heroMaterialEvidence;
 delete stage.dataset.heroChitin;delete stage.dataset.heroHorn;growthReader.reset();growthWindow=growthPilot?growthReader.read(sim):undefined;growthPeak={};growthOrgans={};delete stage.dataset.localGrowth;
 if(profiling)stage.dataset.initialRun=JSON.stringify({practice,preset:practice?$('preset').value:'base',elapsed:sim.elapsed,level:sim.progression.level,spit:sim.progression.spit,slots:sim.progression.activeSlots,enemies:sim.enemies.length,pickups:sim.pickups.length,hostileShots:sim.hostileShots.length,xpCollected:sim.runStats.xpCollected,goldCollected:sim.runStats.goldCollected});
 cancelBenchmark('restart');gameBenchmark=null;delete stage.dataset.benchmark;delete stage.dataset.benchmarkStatus;delete stage.dataset.frozenCapture;frameLoop.setBlocked('capture',false);
 rigidBatch?.clear();bossTelegraph?.clear();creatureArt.reset();interceptionEffects.reset();playerAttacks=[];directorPose=null;organEvidence=null;chitinBodyResponse=null;polish.reset();acidTrailHost.clear();parasiteHost.clear();chitinHost.clear();toxicHost.clear();toxicCloud.clear();hornHost.clear();hornArcs.clear();bleedHost.clear();adaptiveHost.clear();burstEffects.clear();combatStreaks.clear();evolutionEffects.clear();clearMap(actors);for(const id of corpses.keys())removeCorpse(id);for(const itemBatch of itemBatches)itemBatch.clear();
 combatFeedback.reset();fusionHost.reset();evolutionHost.reset();impacts=[];impactGroups.clear();latestHits.clear();particles.count=0;heading=0;cameraState=null;player.gait=null;player.feet=null;player.presentationState=null;player.limbRig.reset();playerMutation.reset();paused=false;resetInput();
 $('pause').textContent='Pause';frameMetrics.reset();adaptive.resetEvidence();frames=9;frameLoop.resetClock();ui.refresh(true);frameLoop.start();
}
function restart(){
 if(!runHost||closed)return false;
 const previous=sim;let result=runHost.restart();
 if(result.reason==='confirmation-required'&&window.confirm('Abandon this run and forfeit '+result.goldPending+' uncollected Gold? Spent Gold is not refunded.'))result=runHost.restart({confirmed:true});
 if(!result.ok){frameLoop.resetClock();if(result.reason!=='confirmation-required')ui.feedback('Restart blocked: '+result.reason);return false;}
 if(journal?.record(previous.runResult,previous.progression.fusionHistory))refreshCosmetics();sim=runHost.simulation;activePreset=$('preset').value;resetScene();return true;
}
async function boot(){
 $('preset').hidden=!practice;
 if(practice&&((dangerFixture&&!benchmarkMode&&$('preset').value==='base')||bossPractice.fixture&&$('preset').value==='boss'||chitinBlades&&$('preset').value==='chitin-blades'&&params.get('chitinTest')==='1'&&!benchmarkMode))$('auto').checked=false;
 if(practice){profile={ok:true,active:true,session:{wallet:new GoldWallet(!cosmeticOnlyGold&&g08.enabled&&$('preset').value==='g08-specialist'?300:0),status:'ready'},close:async()=>{profile.active=false;}};$('notice').textContent='Practice mode · no saved Gold or progression · WASD / arrows or touch drag'+(ecosystem?' · experimental ecosystem: diamond Swarm, square Armored, green Toxic, purple ring Support':'')+(tacticalPractice?' · tactical arena: shield, guard, slow zone, detonation, splitters':'')+(g08.enabled?' · G08 experimental · '+g08.theme+' art theme (not a new gameplay stage)'+(!cosmeticOnlyGold&&$('preset').value==='g08-specialist'?' · 300 test Gold at startup':''):g08.requested?' · G08 modules unavailable':'');}
 else profile=await openProfileHost({locks:navigator.locks,getStorage:()=>window.localStorage,openProfile,openArchive:openRunArchive,archiveKey:ARCHIVE_KEY});
 if(closed){if(profile.ok)await profile.close();return;}
 if(!profile.ok){status.textContent='Profile unavailable';const el=$('boot-error');el.hidden=false;el.textContent='Cannot start persistent play: '+profile.reason+'. Existing save is unchanged. Close other game tabs or use an HTTPS browser supporting Web Locks.';const retry=document.createElement('button');retry.textContent='Reload';retry.onclick=()=>location.reload();el.append(' ',retry);const link=document.createElement('a');const url=new URL(location.href);url.searchParams.set('practice','1');link.href=url.href;link.textContent='Open unsaved practice mode';el.append(' ',link);if(profile.raw!==null){const raw=document.createElement('textarea');raw.readOnly=true;raw.value=profile.raw;raw.setAttribute('aria-label','Original save for manual recovery');el.append(raw);}return;}
 if(!practice&&!profile.archive?.ok){const el=$('boot-error');el.hidden=false;el.textContent='Run history unavailable: '+(profile.archive?.reason??'unsupported')+'. Saved data has not been reset.';status.textContent='Run history unavailable';if(typeof profile.archive?.raw==='string'){const raw=document.createElement('textarea');raw.readOnly=true;raw.value=profile.archive.raw;raw.setAttribute('aria-label','Original archive for manual recovery');el.append(raw);}await profile.close();return;}
 let historyStorage=null;if(!practice){try{historyStorage=window.localStorage;}catch{}}
 journal=createRunJournal({storage:historyStorage,owns:()=>profile.active,practice});refreshCosmetics();
 archiveHost=practice?null:createArchiveRunHost({profile,opened:profile.archive});
 runHost=createRunHost({profile,createSimulation:newSimulation,archiveHost});sim=runHost.simulation;activePreset=$('preset').value;
 if(archiveHost)recoveryUI=createArchiveRecoveryUI({document,container:$('run-recovery-panel'),getContext:()=>({profile,host:archiveHost,practice}),confirm:message=>window.confirm(message),onResolved:()=>{runHost.retryArchive();frameLoop.resetClock();ui.refresh(true);}});
 resetScene();
}

const keys=new Set(),touch={x:0,y:0};let pointer=null,origin={x:0,y:0};
window.addEventListener('keydown',e=>{const key=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(key)&&(!['SELECT','INPUT','BUTTON','TEXTAREA'].includes(document.activeElement?.tagName)||(['w','a','s','d'].includes(key)&&document.activeElement?.closest?.('#upgrade[data-overlay="true"]')))&&!document.activeElement?.isContentEditable&&ui.allowed()){if(e.ctrlKey||e.metaKey||e.altKey)return;$('auto').checked=false;keys.add(key);e.preventDefault();}});
function resetInput(){keys.clear();touch.x=touch.y=0;const id=pointer;pointer=null;if(id!==null&&stage.hasPointerCapture(id))stage.releasePointerCapture(id);}
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',resetInput);
stage.addEventListener('pointerdown',e=>{if(e.target.closest?.('#upgrade')||pointer!==null||!sim||runHost.saveBlocked||sim.runResult)return;pointer=e.pointerId;origin={x:e.clientX,y:e.clientY};stage.setPointerCapture(pointer);$('auto').checked=false;});
stage.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;const x=(e.clientX-origin.x)/60,y=(e.clientY-origin.y)/60,d=Math.max(1,Math.hypot(x,y));touch.x=x/d;touch.y=y/d;});
for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,e=>{if(e.pointerId===pointer){pointer=null;touch.x=touch.y=0;}});
function input(){if(!sim||sim.runResult||runHost.saveBlocked)return {x:0,y:0};if($('auto').checked)return autoPilot(sim,{mode:bridgeAutoMode(params,bridgeReview,sim)});return {x:(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+touch.x,y:(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+touch.y};}
$('preset').onchange=()=>{if(practice&&!restart())$('preset').value=activePreset;};
$('pause-on-level-up').onchange=()=>{if(liveMutation&&sim&&ui.allowed()){sim.setPauseOnLevelUp($('pause-on-level-up').checked);frameLoop.resetClock();ui.refresh(true);}};
$('pause').onclick=()=>{if(!ui.allowed())return;paused=!paused;sim.setPause('manual',paused);$('pause').textContent=paused?'Resume':'Pause';frameLoop.resetClock();};
$('sound').onchange=()=>{if($('sound').checked)void audio.unlock();else audio.suspend();};
 const quality=$('quality'),initialQuality=initialQualityPreset(resolution);
 quality.querySelector('[value="custom"]').hidden=initialQuality!=='custom';quality.value=initialQuality;
 function publishQuality(){stage.dataset.renderQuality=JSON.stringify({preset:quality.value,mode:resolution.mode,ratio:adaptive.ratio,min:resolution.min,max:resolution.max,targetFps:resolution.targetFps});}
 publishQuality();
 quality.onchange=()=>{
  resolution=qualityPresetConfig(quality.value,window.devicePixelRatio,params);adaptive=createAdaptiveResolution(resolution);
  renderer.setPixelRatio(adaptive.ratio);publishQuality();frameMetrics.reset();frames=9;frameLoop.resetClock();
 };

$('reduced').checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
let viewportWidth=0,viewportHeight=0;
function resize(){const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);if(w===viewportWidth&&h===viewportHeight)return;viewportWidth=w;viewportHeight=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();adaptive.resetEvidence();frameMetrics.reset();}
const frameLoop=createFrameLoop({request:fn=>requestAnimationFrame(fn),cancel:id=>cancelAnimationFrame(id),step:frame,onError:error=>{cancelBenchmark('renderer error');status.textContent='Renderer stopped · Restart to retry';console.error(error);}});
function onVisibility(){if(document.hidden)cancelBenchmark('hidden document');frameLoop.setBlocked('hidden',document.hidden);resetInput();frameMetrics.reset();adaptive.resetEvidence();frames=9;if(document.hidden){combatFeedback.clearCamera();audio.suspend();}else if($('sound').checked)void audio.unlock();}
document.addEventListener('visibilitychange',onVisibility);onVisibility();
renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();cancelBenchmark('context lost');frameLoop.setBlocked('context',true);combatFeedback.clearCamera();resetInput();frameMetrics.reset();adaptive.resetEvidence();status.textContent='WebGL context lost · Waiting for recovery';});
renderer.domElement.addEventListener('webglcontextrestored',()=>{frames=9;frameLoop.setBlocked('context',false);});
// Keep the diagnostic canvas invariant when HUD text, offers or scrollbars alter flex layout.
if(benchmarkMode){const width=Math.max(1,stage.clientWidth),height=Math.max(1,stage.clientHeight);Object.assign(stage.style,{flex:'0 0 auto',width:width+'px',height:height+'px',minHeight:'0',maxHeight:'none'});}
const observer=new ResizeObserver(resize);observer.observe(stage);resize();
// Release the profile first; a cleanup exception must never retain write ownership.
function teardown(){
 if(closed)return;closed=true;cancelBenchmark('page closed');frameLoop.stop();resetInput();observer.disconnect();
 if(profile?.ok)void profile.close().catch(console.error);
 recoveryUI?.dispose();
 const safely=fn=>{try{fn();}catch(error){console.error(error);}};
 safely(()=>audio.dispose());safely(()=>clearMap(actors));safely(()=>{for(const id of corpses.keys())removeCorpse(id);});
 safely(()=>creaturePool.drainIdle());safely(()=>focusedEnemyBank?.dispose());safely(()=>playerMutation.dispose());safely(()=>heroTorso.dispose());safely(()=>humanoidBiped?.dispose());safely(()=>humanoidLiveHead?.dispose());safely(()=>spineArt?.dispose());safely(()=>pistonWristHost?.reset());safely(()=>pistonArt?.dispose());safely(()=>humanoidTalons?.dispose());safely(()=>player.limbRig.dispose());
 safely(()=>acidTrailHost.dispose());safely(()=>parasiteHost.dispose());safely(()=>chitinHost.dispose());safely(()=>toxicHost.dispose());safely(()=>toxicCloud.dispose());safely(()=>hornHost.dispose());safely(()=>hornArcs.dispose());safely(()=>bleedHost.dispose());safely(()=>adaptiveHost.dispose());safely(()=>bossTelegraph?.dispose());safely(()=>rigidBatch?.dispose());safely(()=>bridgeHost?.dispose());safely(()=>arenaDetails.dispose());safely(()=>burstEffects.dispose());safely(()=>combatStreaks.dispose());safely(()=>evolutionEffects.dispose());safely(()=>interceptionEffects.dispose());
 const geometries=new Set([ball,flat,rod,xpGeo,goldGeo,...Object.values(roleVisuals).map(v=>v.geometry),deathRingGeo,warnPlane,...Object.values(cores),...Object.values(teethByKind)]),materials=new Set([shotMat,hostileMat,coinMat,goldMat,...Object.values(roleVisuals).map(v=>v.material),ivory,pupil,mouthMat,organMat,bubbleMat,electricMat,shadowMat,warnMat,spawnMat,controlMat,deathRingMat,...Object.values(mats),...Object.values(coreMats),...Object.values(flashMats),playerFlashSkin]);
 scene.traverse(node=>{if(node.geometry)geometries.add(node.geometry);if(node.material)for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m);});
 for(const batch of itemBatches)safely(()=>batch.dispose());safely(()=>particles.dispose());
 for(const g of geometries)if(!creatureArt.owns(g)&&!artDetails.owns(g))safely(()=>g.dispose());safely(()=>creatureArt.dispose());safely(()=>artDetails.dispose());for(const m of materials)if(!torsoBank.owns(m)&&!heroMaterialEvidence.owns(m))safely(()=>m.dispose());
 safely(()=>organicBank.dispose());safely(()=>torsoBank.dispose());safely(()=>skinTextureHost.dispose());safely(()=>floorSurfaceHost.dispose());safely(()=>warningPerimeterHost.dispose());safely(()=>visualPilot.dispose());safely(()=>renderer.dispose());
}
window.addEventListener('pagehide',teardown);
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
void boot().catch(error=>{status.textContent='Startup failed';console.error(error);if(profile?.ok)void profile.close().catch(console.error);});
function frame(_now,dt,frameMs){
 if(benchmarkMode&&!gameBenchmark){gameBenchmark=createGameBenchmark(benchmarkConfig(),activeCrowd()?CROWD_WINDOW:undefined);stage.dataset.benchmarkStatus='recording';if(resolution.mode==='adaptive'||!tacticalPractice||$('preset').value!=='tactical-test'&&!activeCrowd())cancelBenchmark('requires fixed quality tactical practice preset');}
 let measuring=gameBenchmark?.status==='recording';
 if(measuring&&(sim.paused||sim.runResult||runHost.saveBlocked||!$('auto').checked||$('auto-xp').checked||ui.policy().gold||$('sound').checked)){cancelBenchmark('workload interrupted');measuring=false;}
 // Fixed diagnostic tick only during explicitly requested unsaved benchmark.
 if(measuring)dt=frameMs>0?BENCHMARK_STEP:0;
 const mark=measuring?()=>performance.now():()=>0,begin=mark();
 if(profiling)frameMetrics.record(frameMs);
 const move=input(),oldX=sim.position.x,oldY=sim.position.y,oldGold=sim.gold,oldKills=sim.kills;const result=runHost.tick(dt,move,ui.policy());if(result.kind==='xp'||result.kind==='gold')ui.feedback('Auto upgrade: '+result.id);const reduced=$('reduced').checked,budget=effectBudget($('combat-effects').value,reduced);pilotBatches=capturePilotBatches(sim,{enabled:pilotLinks,chitin:chitinBlades,horn:bioelectricHorn});framePilotLinks=null;const freshImpacts=updateImpacts(reduced,{killed:sim.kills>oldKills,collected:sim.gold>oldGold},budget,pilotBatches?.impacts);const fusionReceipts=fusionHost.sample(sim),evolutionReceipts=evolutionHost.sample(sim);arsenalPacket=(pistonReview||spineReview)?sim.drainArsenalPresentation():null;
 if(spineReview&&arsenalPacket)spineReceiptsEvidence=observeSpineReceipts(spineReceiptsEvidence,arsenalPacket.spineReceipts);
 if(arsenalPacket?.pistonReceipts.length){pistonReceiptCount+=arsenalPacket.pistonReceipts.length;pistonLastReceipt=arsenalPacket.pistonReceipts.at(-1);}
 playerAttacks=useDirector?(arsenalPacket?.attacks??sim.playerAttackSnapshots):[];if(growthPilot)growthWindow=growthReader.read(sim);
 const simulationEnd=mark();
 const requestedCamera=$('camera-mode').value;
 const baseFraming=cameraFraming(viewportWidth,viewportHeight,requestedCamera==='hero'&&!heroReview.hero?'adaptive':requestedCamera);
 const framingThreat=heroFraming&&baseFraming.mode==='hero'?heroThreatContext(sim):null;
 const danger=framingThreat&&heroDanger?heroDangerContext(sim):null;
 if(danger)framingThreat.danger=danger.active;
 const duelActive=duelCamera&&['piston-fist','returning-spine'].includes(activePreset)&&baseFraming.mode==='hero';
 const framingTarget=framingThreat?heroFramingTarget(baseFraming,viewportWidth,viewportHeight,framingThreat):baseFraming;
 cameraState=framingThreat?sampleHeroFraming(cameraState,duelActive?duelCameraTarget(framingTarget,framingThreat,viewportWidth,viewportHeight):framingTarget,dt,reduced):sampleCamera(cameraState,baseFraming,dt,reduced);
 if(profiling&&heroDanger)stage.dataset.heroDangerEvidence=JSON.stringify({danger,camera:cameraState,elapsed:sim.elapsed,nearby:framingThreat?.nearby??null,shots:sim.hostileShots.length});
 if(Math.abs(camera.fov-cameraState.fov)>1e-4){camera.fov=cameraState.fov;camera.updateProjectionMatrix();}
 const kick=combatFeedback.cameraOffset(sim.elapsed,{enabled:$('impact-camera').checked&&budget.streaks>0,reduced,paused:sim.paused,terminal:!!sim.runResult});
 const cameraOffset=combatCameraOffset(cameraState.distance,duelActive);
 camera.position.set(sim.position.x+kick.x+cameraOffset[0],cameraOffset[1],sim.position.y+cameraOffset[2]+kick.z);camera.lookAt(sim.position.x+kick.x,cameraState.targetY,sim.position.y+kick.z);spatial.updateCamera(camera);
 const exp=sim.playerExpression,w=weaponPose(sim,exp,reduced,rules);player.gait=gaitSample(player.gait,sim.position.x,sim.position.y,sim.elapsed,'player',reduced);const moving=player.gait.moving;
 if(exp.aiming&&Math.hypot(exp.aimX,exp.aimY)>.01)heading=Math.atan2(exp.aimX,exp.aimY);else if(Math.hypot(sim.position.x-oldX,sim.position.y-oldY)>.001)heading=Math.atan2(sim.position.x-oldX,sim.position.y-oldY);
 // Three.js uses world X/Z; the Canvas sweep vector is projected, so use the actual world angle.
 if(sim.sweep){const u=Math.max(0,Math.min(1,(sim.elapsed-sim.sweep.born)/.18)),a=sim.sweep.angle+(2*u*u*(3-2*u)-1)*Math.PI/3;w.slapWorldHeading=Math.atan2(Math.cos(a),Math.sin(a));}else w.slapWorldHeading=heading;
 // Drain and render Chitin once, before the player samples this frame's accepted contacts.
 chitinHost.sync(sim,reduced,pilotBatches?.chitin);
 choreographyContacts=contactChoreographyReview&&(bridgeVisual?.mode==='bridge'||(combatTraceFixture&&activePreset==='piston-fist'))?contactChoreographyHost.read(sim,sim.elapsed):[];
 if(velocityReview&&bridgeVisual?.mode==='bridge'){velocityPlayer=sim.playerMotionSnapshot;velocityEnemies=new Map(sim.enemyMotionSnapshots.map(v=>[v.actorId,v]));}else{velocityPlayer=null;velocityEnemies.clear();}
 const traceDue=combatTrace&&(bridgeVisual?.mode==='bridge'||(combatTraceFixture&&activePreset==='piston-fist'))&&combatTrace.due(sim.elapsed,freshImpacts),contactFrame=traceDue?contactTraceReader.read(sim,sim.elapsed,freshImpacts):null,traceIds=traceDue?traceTargets(sim.enemies,sim.position,[...impacts,...contactFrame.contacts.filter(c=>c.linked).map(c=>({target:c.actorId}))]):null,traceEnemies=traceDue?[]:null;
 player.root.position.set(sim.position.x,0,sim.position.y);poseCreature(player,sim.elapsed,0,heading,moving,sim.progression,w,reduced,undefined,hitFor(-1,heading,reduced),dt,sim.defeated,latestHits.get(-1),{gaze:exp.aiming?[exp.aimX,exp.aimY]:null});
 if(spineArt&&arsenalPacket&&spineEvidence)spineEvidence.art=spineArt.update({enabled:arsenalPacket.progression.returningSpine>0,runId:String(arsenalRunId),time:arsenalPacket.time,snapshot:arsenalPacket.spine,terminal:arsenalPacket.terminal});
 if(heroOrgans)chitinHost.applyHeroSurface(growthOrgans.chitinBlades,{reduced,quiet:sim.defeated||sim.runPhase==='settlement'||!!sim.runResult});
 if(profiling&&heroOrgans)stage.dataset.heroChitin=JSON.stringify(chitinHost.heroSnapshot());
 let posedCount=0,skippedCount=0;
 const enemyAttacks=enemyAttackReader.read(sim),acceptedEnemyAttacks=profiling?[]:null;
 const coreBossWarning=sim.bossWarning,bossTell=bossTelegraph?.sync(coreBossWarning,{reduced})??null;
 const exploderWarnings=new Map(sim.exploderWarnings.map(w=>[w.id,w])),controlZones=new Map(sim.controlZones.map(z=>[z.sourceId,z]));
 const focusedActive=!!focusedEnemyBank&&bridgeVisual?.mode==='bridge',focusedFrame=focusedActive?{focused:0,legacy:0,critical:0,triangles:0,maxLift:0}:null;
 const limbActive=focusedLimbReview&&bridgeVisual?.mode==='bridge',limbFrame=limbActive?{articulated:0,legacy:0,critical:0,triangles:0,moving:0,sample:null,criticalSample:null}:null;
 const live=new Set();for(const e of sim.enemies){if(e.hp<=0)continue;live.add(e.id);let o=actors.get(e.id);if(!o){o=creaturePool.acquire(tacticalVisual(e)?.rig??ecosystemVisualKind(e));actors.set(e.id,o);}o.focusedEnemyVisual?.prepare();o.focusedLimbAdapter?.prepare();o.focusedLimbEvidence=null;o.root.position.set(e.x,0,e.y);const act=enemyAct(e,sim.elapsed,enemyRules,WORLD,e.boss?coreBossWarning:undefined,exploderWarnings.get(e.id),enemyAttackReader.enabled?{attackSnapshot:enemyAttacks.get(e.id)}:undefined);if(acceptedEnemyAttacks&&act.attackSnapshot)acceptedEnemyAttacks.push(act.attackSnapshot);const zone=controlZones.get(e.id);if(!act.emerging&&zone)act.warning=controlWarning(e,zone,sim.elapsed,CONTROLLER_RULES.windup);o.root.visible=!act.emerging;o.gait=gaitSample(o.gait,e.x,e.y,sim.elapsed,act.kind,reduced);updateWarning(o.warning,e,bossTell?.id===e.id?null:act.warning);if(!spatial.shouldPose(o.visualKind,e.x,e.y)){spatial.skip(o);o.enemyTransition=null;resetLiveVelocity(o);resetEnemyLayer(o);skippedCount++;continue;}spatial.consumeStale(o);posedCount++;const face=e.tactical?.kind==='tank'?Math.atan2(e.tactical.facing.x,e.tactical.facing.y):act.heading??Math.atan2(sim.position.x-e.x,sim.position.y-e.y);const enemyHit=hitFor(e.id,face,reduced);poseCreature(o,sim.elapsed,e.id,face,o.gait.moving,{}, {},reduced,act,enemyHit,dt,false,null,{hp:e.hp,maxHp:e.boss?sim.bossEncounter.maxHp:e.tactical?tacticalHp(e.tactical.kind):e.exploder?EXPLODER.hp:e.splitter==='parent'?SPLITTER.hp:e.splitter==='child'?SPLITTER.childHp:e.variant?VARIANT_RULES[e.variant]?.hp:undefined,boss:e.boss?sim.bossEncounter:undefined,ordinaryContact:!e.boss&&!e.tactical&&!e.exploder&&!e.splitter&&!e.variant,gaze:[sim.position.x-e.x,sim.position.y-e.y]});
  if(limbActive&&o.visualKind==='enemy'){
   const critical=!!o.contactChoreography?.strike||focusedEnemyCritical(e,act,enemyHit,o.warning?.root.visible);
   if(!critical&&o.focusedLimbAnchors&&!o.focusedLimbAdapter&&!o.focusedLimbUnsupported){try{o.focusedLimbAdapter=createFocusedEnemyLimbAdapter({THREE,actor:o,material:mats.enemy});}catch{o.focusedLimbUnsupported=true;}}
   const art=o.focusedLimbAdapter?.apply({enabled:true,batchSafe:!rigidBatch,critical,...o.focusedLimbAnchors})??{mode:'legacy',reason:o.focusedLimbUnsupported?'unsupported-rig':null};
   const row=o.focusedLimbEvidence=focusedLimbFrame(o,art,critical);
   if(art.mode==='articulated'){limbFrame.articulated++;limbFrame.triangles+=row.triangles;if(o.gait.moving)limbFrame.moving++;if(!limbFrame.sample||o.gait.moving)limbFrame.sample={...row,id:e.id,moving:!!o.gait.moving};}else{limbFrame.legacy++;if(critical){limbFrame.critical++;if(o.focusedLimbAdapter)limbFrame.criticalSample={...row,id:e.id};}}
  }
  if(traceIds?.has(e.id)&&o.root.visible)traceEnemies.push({...traceActor(o,e.id,e.hp,impactGroups.get(e.id)??[],act),coreMotion:contactFrame.enemies.get(e.id)??null});
  if(focusedActive){const critical=!!o.contactChoreography?.strike||focusedEnemyCritical(e,act,enemyHit,o.warning?.root.visible);if(!critical&&!o.focusedEnemyVisual&&o.visualKind==='enemy'){const roots=focusedEnemyRoots(o);if(roots)o.focusedEnemyVisual=createFocusedEnemyVisual({THREE,actor:o,bank:focusedEnemyBank,legacyRoots:roots,protectedRoots:[o.shadow]});}
   const art=o.focusedEnemyVisual?.apply({enabled:true,critical,batchSafe:!rigidBatch})??{mode:'legacy'};
   if(art.mode==='focused'){focusedFrame.focused++;focusedFrame.triangles+=art.triangles;focusedFrame.maxLift=Math.max(focusedFrame.maxLift,art.localFloorLift);}else{focusedFrame.legacy++;if(critical)focusedFrame.critical++;}
  }
 }
 for(const [id,o] of actors)if(!live.has(id)){removeActor(o);actors.delete(id);}updateCorpses(reduced);
 if(traceDue){combatTrace.append({time:sim.elapsed,runId:arsenalRunId,scope:combatTraceFixture?'existing-piston-fixture':'live-bridge',reduced,paused:sim.paused,player:{...traceActor(player,-1,sim.hp,impactGroups.get(-1)??[]),coreMotion:contactFrame.player},contacts:contactFrame.contacts,contactStatus:contactFrame.status,contactGap:contactFrame.gap,enemies:traceEnemies,events:freshImpacts.slice(-16).map(e=>({id:e.id,target:e.target,born:e.born,amount:e.amount,kind:e.kind,dx:e.dx,dy:e.dy,dead:e.dead})),piston:(arsenalPacket?.pistonReceipts??[]).slice(-8).map(r=>({attackId:r.attackId,target:r.target})),spine:(arsenalPacket?.spineReceipts??[]).filter(r=>r.phase==='hit').slice(-8).map(r=>({attackId:r.attackId,target:r.target})),motion:pistonEvidence?.motion?.piston??null});stage.dataset.combatTrace=JSON.stringify(combatTrace.snapshot());}
 const poseEnd=mark();
 // Presentation-only batches; gameplay arrays remain authoritative.
 for(const list of Object.values(roleItems))list.length=0;for(const e of sim.enemies)if(e.hp>0&&(e.emergesAt??0)<=sim.elapsed){const role=tacticalVisual(e)?.marker??e.variant;if(role&&roleItems[role])roleItems[role].push(e);if(shieldVisible(e,sim.elapsed))roleItems.shield.push(e);}
 for(const [role,batch] of Object.entries(roleBatches))batch.sync(roleItems[role],itemVisibility);
 const gold=sim.goldDrops,visibleItems=shotBatch.sync(sim.shots,itemVisibility)+hostileBatch.sync(sim.hostileShots,itemVisibility)+bubbleBatch.sync(sim.bubbles,itemVisibility)+pickupBatch.sync(sim.pickups,itemVisibility)+goldBatch.sync(gold,itemVisibility);
 const totalItems=sim.shots.length+sim.hostileShots.length+sim.bubbles.length+sim.pickups.length+gold.length;
 const machine=sim.machinePosition;machineMarker.visible=machineRing.visible=!!machine&&!sim.runResult;if(machine){machineMarker.position.set(machine.x,16,machine.y);machineRing.position.set(machine.x,.6,machine.y);}
 const streakCount=combatStreaks.sync({shots:sim.shots,hostileShots:sim.hostileShots,bubbles:sim.bubbles,impacts,elapsed:sim.elapsed,limit:sim.runResult?0:budget.streaks});
 const burstCounts=burstEffects.sync(sim.runResult?[]:fusionHost.bursts(sim.bursts),sim.elapsed,reduced);
 const releaseCount=evolutionEffects.sync(sim.runResult?[]:evolutionHost.releases(),reduced||!budget.streaks);
 const intercepted=interceptionEffects.sync(fusionReceipts,evolutionReceipts,sim.elapsed,{reduced:reduced||!budget.streaks,terminal:!!sim.runResult});
 sweep.visible=!!sim.sweep&&!sim.runResult;if(sweep.visible){sweep.position.set(sim.sweep.x,.4,sim.sweep.y);const scale=sweepScale(sim.sweep);sweep.scale.set(scale,scale,1);sweep.rotation.set(-Math.PI/2,0,-sim.sweep.angle);sweep.material.opacity=sweepOpacity(combatColors,sim.elapsed,sim.sweep.born,reduced,budget.streaks);}
 const points=sim.arc?.points||sim.bursts.find(b=>b.chain?.length>1)?.chain||[];const count=Math.min(32,points.length);for(let i=0;i<count;i++){arcPositions[i*3]=points[i].x;arcPositions[i*3+1]=16;arcPositions[i*3+2]=points[i].y;}arcGeo.attributes.position.needsUpdate=true;arcGeo.setDrawRange(0,count);electricArc.visible=count>1&&!sim.runResult;
 const nextRatio=adaptive.sample(frameMs,!sim.paused&&!sim.runResult&&!runHost.saveBlocked);if(nextRatio!==null){renderer.setPixelRatio(nextRatio);publishQuality();frameMetrics.reset();frames=9;}
 const rigidCounts=rigidBatch?.prepare(actors.values(),camera)??{parts:0,draws:0};
 acidTrailHost.sync(sim);parasiteHost.sync(sim,reduced);toxicHost.sync(sim,reduced);if(toxicCloudEnabled)toxicCloud.sync(toxicHost.snapshot().pulses,sim.elapsed,$('combat-effects').value,reduced,viewportHeight*adaptive.ratio);hornHost.sync(sim,reduced,pilotBatches?.horn);if(hornArcsEnabled)hornArcs.sync(hornHost.snapshot(),sim.elapsed,$('combat-effects').value,reduced);bleedHost.sync(sim,reduced);adaptiveHost.sync(sim,reduced);
 const batchEnd=mark();try{renderer.render(scene,camera);}finally{rigidBatch?.finish();}const submitEnd=mark();if(sim.runResult&&journal?.record(sim.runResult,sim.progression.fusionHistory))refreshCosmetics();ui.refresh();polish.refresh(sim,dt,reduced);
 const uiEnd=mark();
 if(measuring&&frameMs>0){const info=renderer.info;gameBenchmark.record({frameMs,elapsed:sim.elapsed,simulationMs:simulationEnd-begin,poseMs:poseEnd-simulationEnd,batchMs:batchEnd-poseEnd,submitMs:submitEnd-batchEnd,uiMs:uiEnd-submitEnd,cpuMs:uiEnd-begin,drawCalls:info.render.calls,triangles:info.render.triangles,geometries:info.memory.geometries,textures:info.memory.textures,actors:actors.size,posed:posedCount,skipped:skippedCount,items:visibleItems,streaks:streakCount,particles:particles.count,rigidParts:rigidCounts.parts,rigidDraws:rigidCounts.draws},benchmarkConfig(),benchmarkState(sim));publishBenchmark();}
  if(profiling&&heroMaterials)stage.dataset.heroMaterialEvidence=JSON.stringify({...heroMaterialEvidence.snapshot(),materials:organicBank.size,roughness:player.core.material.roughness});
 if(profiling&&heroAnimationEnabled)stage.dataset.heroAnimation=JSON.stringify(heroAnimationEvidence.snapshot());
 if(profiling&&growthPilot)stage.dataset.localGrowth=JSON.stringify({cursor:growthWindow?.latestId??null,organs:growthOrgans,peak:growthPeak});
 if(profiling&&growthPilot)stage.dataset.heroTorso=JSON.stringify(heroTorso.snapshot(player.core.geometry));
 if(profiling){stage.dataset.simElapsed=String(sim.elapsed);stage.dataset.simPaused=String(sim.paused);stage.dataset.profileFrame=String(frames);stage.dataset.interceptionActive=String(intercepted);stage.dataset.interception=JSON.stringify(interceptionEffects.snapshot());stage.dataset.directorAttacks=JSON.stringify(directorPose?.attacks??[]);stage.dataset.organMotion=JSON.stringify(organEvidence??{channels:{},layouts:[]});stage.dataset.enemyAttacks=JSON.stringify(acceptedEnemyAttacks);stage.dataset.bossTelegraph=JSON.stringify(bossTell);stage.dataset.bossCoreWarning=JSON.stringify(coreBossWarning??null);stage.dataset.bossHits=String(sim.damageReport?.sources?.boss?.hits??0);stage.dataset.simHp=String(sim.hp);stage.dataset.creatureArt=JSON.stringify(creatureArt.snapshot());stage.dataset.artDetails=JSON.stringify({...artDetails.snapshot(),environment:environmentEvidence});stage.dataset.skinTexture=JSON.stringify(skinTextureHost.snapshot(player.core.material,player.core.geometry,renderer));stage.dataset.organSurface=JSON.stringify(regionalSurface.snapshot(player.body));stage.dataset.floorSurface=JSON.stringify(floorSurfaceHost.snapshot(renderer));stage.dataset.acidPools=JSON.stringify(acidTrailHost.snapshot());stage.dataset.coreAcidPools=JSON.stringify(acidTrail?sim.acidTrailPools??[]:[]);stage.dataset.acidPoolArt=JSON.stringify(acidTrailHost.artSnapshot());stage.dataset.acidTrailStats=JSON.stringify(acidTrail?sim.acidTrailStats??null:null);stage.dataset.acidTrailRank=String(acidTrail?sim.progression.acidTrail??0:0);stage.dataset.expansionRanks=JSON.stringify({acidTrail:sim.progression.acidTrail??0,parasiteSeeds:sim.progression.parasiteSeeds??0,chitinBlades:sim.progression.chitinBlades??0,toxicGlands:sim.progression.toxicGlands??0,bioelectricHorn:sim.progression.bioelectricHorn??0,serratedTissue:sim.progression.serratedTissue??0,adaptiveMembrane:sim.progression.adaptiveMembrane??0});stage.dataset.parasitePresentation=JSON.stringify(parasiteHost.snapshot());stage.dataset.coreParasiteSeeds=JSON.stringify(parasiteSeeds?sim.parasiteSeedSnapshots??[]:[]);stage.dataset.parasiteStats=JSON.stringify(parasiteSeeds?sim.parasiteSeedsStats??null:null);stage.dataset.chitinPresentation=JSON.stringify(chitinHost.snapshot());stage.dataset.chitinBodyResponse=JSON.stringify(chitinBodyResponse);stage.dataset.chitinArt=JSON.stringify(chitinHost.artSnapshot());stage.dataset.coreChitinBlades=JSON.stringify(chitinBlades?sim.chitinBladeSnapshots??[]:[]);stage.dataset.chitinStats=JSON.stringify(chitinBlades?sim.chitinBladeStats??null:null);stage.dataset.toxicPresentation=JSON.stringify(toxicHost.snapshot());stage.dataset.toxicCloud=JSON.stringify(toxicCloud.snapshot());stage.dataset.coreToxicExposures=JSON.stringify(toxicGlands?sim.toxicExposureSnapshots??[]:[]);stage.dataset.toxicStats=JSON.stringify(toxicGlands?sim.toxicGlandStats??null:null);stage.dataset.hornPresentation=JSON.stringify(hornHost.snapshot());stage.dataset.hornArcs=JSON.stringify(hornArcs.snapshot());stage.dataset.hornStats=JSON.stringify(bioelectricHorn?sim.bioelectricHornStats??null:null);stage.dataset.bleedPresentation=JSON.stringify(bleedHost.snapshot());stage.dataset.coreBleedExposures=JSON.stringify(serratedTissue?sim.bleedExposureSnapshots??[]:[]);stage.dataset.bleedStats=JSON.stringify(serratedTissue?sim.serratedTissueStats??null:null);stage.dataset.adaptivePresentation=JSON.stringify(adaptiveHost.snapshot());stage.dataset.coreAdaptation=JSON.stringify(adaptiveMembrane?sim.adaptiveMembraneSnapshot??null:null);stage.dataset.adaptiveStats=JSON.stringify(adaptiveMembrane?sim.adaptiveMembraneStats??null:null);stage.dataset.rigidParts=String(rigidCounts.parts);stage.dataset.rigidDraws=String(rigidCounts.draws);stage.dataset.effects=String(streakCount);stage.dataset.impactParticles=String(particles.count);stage.dataset.evolutionReleases=String(releaseCount);stage.dataset.fortressPulses=String(burstCounts.pulse);let bossArt=null;for(const o of actors.values())if(o.bossArt&&o.root.visible){bossArt=o.bossArt.snapshot();break;}stage.dataset.bossArtTier=String(bossArt?.tier??0);stage.dataset.bossArtSlots=String(bossArt?.visibleSlots??0);}
 if(pistonReview)stage.dataset.pistonEvidence=JSON.stringify(pistonEvidence);
 if(spineReview)stage.dataset.spineEvidence=JSON.stringify(spineEvidence);
 if(focusedFrame)stage.dataset.focusedEnemyEvidence=JSON.stringify({...focusedFrame,time:sim.elapsed,runId:arsenalRunId});else if(focusedEnemyReview)delete stage.dataset.focusedEnemyEvidence;
 if(limbFrame)stage.dataset.focusedLimbEvidence=JSON.stringify({...limbFrame,time:sim.elapsed,runId:arsenalRunId});else if(focusedLimbReview)delete stage.dataset.focusedLimbEvidence;
 if(bridgeVisual?.mode==='bridge'&&(frames%10===0||sim.paused))stage.dataset.bridgeEvidence=JSON.stringify({...bridgeObservation(sim),runId:arsenalRunId,battlefield:sim.battlefield,bridgeSize:sim.bridgeSize,bounds:sim.battleBounds,visual:bridgeVisual,auto:$('auto').checked,autoMode:bridgeAutoMode(params,bridgeReview,sim),openingMode:stage.dataset.bridgeOpeningMode,wave:sim.encounterWave,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
 // Reuse exact projection only within this frame; ordinary duel does not request it.
 let heroBoundsComputed=false,heroBoundsValue=null;
 const frameHeroBounds=()=>{if(!heroBoundsComputed){heroBoundsValue=projectedHeroBounds(THREE,player,camera,viewportWidth,viewportHeight);heroBoundsComputed=true;}return heroBoundsValue;};
 if(duelActive&&duelDiagnostics)stage.dataset.duelEvidence=JSON.stringify({elapsed:sim.elapsed,paused:sim.paused,automaticMovement:$('auto').checked,position:{...sim.position},camera:cameraState,offset:cameraOffset,threat:framingThreat,viewport:{width:viewportWidth,height:viewportHeight},bounds:frameHeroBounds()});else if(duelCamera)delete stage.dataset.duelEvidence;
 if(humanoidJointReview)stage.dataset.humanoidJointEvidence=JSON.stringify(humanoidReview.snapshot());
 if(humanoidBiped)stage.dataset.humanoidBipedEvidence=JSON.stringify(humanoidBiped.snapshot());
 if(velocityReview&&bridgeVisual?.mode==='bridge')stage.dataset.velocityEvidence=JSON.stringify({time:sim.elapsed,runId:arsenalRunId,reduced,paused:sim.paused,player:player.velocityEvidence,body:[player.body.position.y,player.body.rotation.x,player.body.rotation.z],feet:humanoidBiped.snapshot(),enemies:[...actors.entries()].filter(([,a])=>a.root.visible&&a.velocityEvidence).slice(0,6).map(([id,a])=>({id,...a.velocityEvidence}))});else if(velocityReview)delete stage.dataset.velocityEvidence;
 if(humanoidLiveArms)stage.dataset.humanoidLiveArmEvidence=JSON.stringify(liveArmEvidence);
 if(humanoidLiveHead)stage.dataset.humanoidLiveHeadEvidence=JSON.stringify(humanoidLiveHead.snapshot());
 if(humanoidTalons)stage.dataset.humanoidTalonsEvidence=JSON.stringify(humanoidTalons.snapshot());
 if(humanoidJointDeformation)stage.dataset.humanoidJointDeformationEvidence=JSON.stringify(jointDeformationEvidence);
 if(livePalette)stage.dataset.humanoidPaletteEvidence=JSON.stringify({id:livePalette.id,skin:mats.player.color.getHex(),torso:pigmentSignature(player.core.geometry),head:humanoidLiveHead?.paletteEvidence(),extremities:humanoidTalons?.paletteEvidence(),skinOptions:[...$('skin').options].map(o=>o.value)});
 if(profiling&&pilotLinks)stage.dataset.pilotLinkEvidence=JSON.stringify({links:framePilotLinks,elapsed:sim.elapsed,paused:sim.paused,chitin:chitinHost.snapshot(),horn:hornHost.snapshot()});
 if(heroRankReview&&sim.paused&&!measuring)stage.dataset.heroRankReviewEvidence=JSON.stringify({elapsed:sim.elapsed,camera:cameraState,viewport:{width:viewportWidth,height:viewportHeight},hero:frameHeroBounds(),blades:chitinHost.bladeReview(root=>projectedHeroBounds(THREE,{root},camera,viewportWidth,viewportHeight)),skin:skinTextureHost.snapshot(player.core.material,player.core.geometry,renderer),regions:regionalSurface.snapshot(player.body),form:heroTorso.heroForm,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures});
 if(crowdedHeroReview&&(sim.paused||frames%10===0))stage.dataset.crowdedHeroEvidence=JSON.stringify({elapsed:sim.elapsed,paused:sim.paused,hp:sim.hp,kills:sim.kills,nearby:framingThreat?.nearby??0,danger,shots:sim.hostileShots.length,enemies:sim.enemies.filter(e=>e.hp>0).length,accepted:liveArmEvidence?.accepted??[],armMode:liveArmEvidence?.mode??null,palette:livePalette.id,camera:cameraState,viewport:{width:viewportWidth,height:viewportHeight},bounds:frameHeroBounds(),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures});
 if(profiling&&heroFraming&&!measuring&&frames%10===0)stage.dataset.heroFootprint=JSON.stringify({bounds:frameHeroBounds(),threat:framingThreat,camera:cameraState});
 if(++frames%10===0||sim.defeated){const stats=profiling?frameMetrics.snapshot():null,poolStats=profiling?creaturePool.snapshot():null;status.textContent=(sim.runResult?sim.runResult.outcome+' · ':runHost.saveBlocked?'Save blocked · ':'')+'HP '+Math.ceil(sim.hp)+'/'+sim.progression.maxHp+' · Kills '+sim.kills+' · '+sim.elapsed.toFixed(1)+'s · '+renderer.info.render.calls+' draw calls'+(stats?' · '+stats.fps.toFixed(1)+' FPS · p95 '+stats.p95Ms.toFixed(1)+' ms · '+renderer.info.render.triangles+' triangles':'')+(poolStats?' · Rigs '+poolStats.created+' new / '+poolStats.reused+' reused / '+poolStats.idle+' idle':'')+(profiling&&spatialEnabled?' · Posed '+posedCount+' / skipped '+skippedCount+' · Items '+visibleItems+'/'+totalItems:'')+(profiling?' · DPR '+adaptive.ratio.toFixed(2)+' ('+resolution.mode+(resolution.mode==='adaptive'?' / '+resolution.targetFps+' FPS target':'')+')':'');}
 // Freeze only after rendering and publishing the exact final benchmark frame.
 if(heroReview.freeze&&gameBenchmark?.status==='complete'){
  const warningReview=[...actors.entries()].filter(([,o])=>o.warning?.root.visible).map(([id,o])=>({id,position:o.warning.root.position.toArray(),rotation:o.warning.root.rotation.toArray(),parts:o.warning.parts.filter(p=>p.visible).map(p=>({position:p.position.toArray(),scale:p.scale.toArray(),masked:warningPerimeterHost.owns(p.material)}))}));
  stage.dataset.frozenCapture=JSON.stringify({...(humanoidLiveTorso?{humanoidLiveTorso:{material:player.core.material.color.getHex(),vertexColors:player.core.material.vertexColors,colorCount:player.core.geometry.attributes.color?.count??0}}:{}),warningPerimeter:warningPerimeterHost.snapshot(),warningReview,state:benchmarkState(sim),camera:{...cameraState,position:camera.position.toArray()},viewport:{width:viewportWidth,height:viewportHeight},drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,heroFace:creatureArt.heroFaceSnapshot(),heroTorso:heroTorso.snapshot(player.core.geometry),enemyMinimal,heroFraming,combatContrast:combatEvidence(),heroForm:heroTorso.formEvidence(player.core.geometry),arenaContrast:arenaContrastHost.snapshot(),heroFootprint:frameHeroBounds(),framingThreat,heroMaterials:{enabled:heroMaterials,roughness:player.core.material.roughness,regions:regionalSurface.snapshot(player.body),...heroMaterialEvidence.snapshot()}});
  frameLoop.setBlocked('capture',true);
 }
}
