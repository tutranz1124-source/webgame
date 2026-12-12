import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {previewFixtures} from './preview-fixtures.mjs';
import {heroStudyRigOptions} from './gallery-catalog.mjs';
import {createPreviewCrowd} from './preview-crowd.mjs';
import {createWarningFootprint} from './warning-footprint.mjs';
import {createPreviewRig} from './preview-rig.mjs';
import {createPreviewStaticMaterialBank} from './preview-static-material.mjs';
import {createPreviewStaticGeometryBank} from './preview-static-geometry.mjs';
import {createSkinTextureBank} from './skin-textures.mjs';
import {createAcidPoolArt} from '../world/acid-pool-art.mjs';
import {createFloorSurface} from '../world/floor-surface.mjs';
import {ART_THEME_IDS,createBiomeDressing} from '../world/biome-dressing.mjs';
import {summarizeCreatureBudget} from './visual-polish.mjs';
import {parseReviewState,normalizeReviewState,reviewQuery,reviewCaptureName,reviewSkinOptions} from './preview-review.mjs';
const $=id=>document.getElementById(id);
function boot(){
 const stage=$('stage'),scene=new THREE.Scene();scene.background=new THREE.Color(0x263934);
 const camera=new THREE.PerspectiveCamera(42,1,1,2000);
 const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;stage.append(renderer.domElement);
 const ambient=new THREE.HemisphereLight(0xe4f8df,0x55464c,2.1);scene.add(ambient);
 const light=new THREE.DirectionalLight(0xffe5bc,2.8);light.position.set(-100,200,150);scene.add(light);
 const rim=new THREE.DirectionalLight(0x83c9c2,1.4);rim.position.set(100,80,-150);scene.add(rim);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.MeshStandardMaterial({color:0x40534e,roughness:.95}));floor.rotation.x=-Math.PI/2;scene.add(floor);
 const grid=new THREE.GridHelper(400,40,0x6b7c71,0x52675e);grid.position.y=.12;scene.add(grid);
 const warning=createWarningFootprint(THREE,scene);
 const fixtures=previewFixtures();for(const f of fixtures){const o=document.createElement('option');o.value=f.id;o.textContent=f.id;$('fixture').append(o);}
 let dressing=null;for(const theme of ART_THEME_IDS){const option=document.createElement('option');option.value=option.textContent=theme;$('biome').append(option);}
 const fixtureIds=fixtures.map(f=>f.id),initial=parseReviewState(new URLSearchParams(window.location.search),fixtureIds,ART_THEME_IDS);
 for(const [id,value] of Object.entries({fixture:initial.fixture,biome:initial.biome,'biome-depth':initial.depth,'biome-quality':initial.quality,'skin-texture':initial.texture,'floor-surface':initial.floor,'acid-pool-review':initial.pool,'skin-color':'#'+initial.skin,'skin-bands':initial.bands,'skin-mottle':initial.mottle,angle:initial.angle,distance:initial.distance,count:initial.count}))$(id).value=String(value);
 for(const id of ['reduced','accents','lod'])$(id).checked=initial[id];
 $('view').value=['30','0','90','180'].includes(String(initial.angle))?String(initial.angle):'custom';
 let floorSurface=null;
 const changeFloor=()=>{const enabled=$('floor-surface').value==='panels';if(enabled===!!floorSurface)return;const next=enabled?createFloorSurface(THREE,2000):null,old=floorSurface;const material=floor.material;if(next)Object.assign(material,next.materialParams());else{material.map=material.normalMap=material.roughnessMap=null;material.normalScale.set(1,1);}material.needsUpdate=true;grid.visible=!enabled;floorSurface=next;old?.dispose();};changeFloor();
 const changeBiome=()=>{const next=createBiomeDressing(THREE,scene,$('biome').value,400,{quality:$('biome-quality').value,depth:$('biome-depth').value});next.group.position.set(-200,0,-200);const previous=dressing;dressing=next;previous?.dispose();floor.material.color.setHex(dressing.theme.floor);scene.background.setHex(dressing.theme.fog);ambient.color.setHex(dressing.theme.ambient);light.color.setHex(dressing.theme.key);rim.color.setHex(dressing.theme.rim);};changeBiome();
 let fixture=fixtures[0],crowd=null,time=initial.time,playing=false,prev=null,accumulator=0,frameId=0,closed=false,lost=false,rows=[],lastReport=0;
 const staticGeometryBank=createPreviewStaticGeometryBank(THREE,mergeGeometries);
 let textures=null,poolReview=null,staticMaterialBank=createPreviewStaticMaterialBank(THREE);
 // One static scale reference, not simulated Acid Trail. Same footprint for
 // all cameras; no automatic radius derived from progression or rank.
 const clearPoolReview=()=>{if(!poolReview)return;const p=poolReview;poolReview=null;scene.remove(p.root);for(const resource of p.resources)resource.dispose();p.art.dispose();};
 const changePoolReview=()=>{const radius=Number($('acid-pool-review').value);if(!radius){clearPoolReview();return;}if(!poolReview){const art=createAcidPoolArt(THREE),root=new THREE.Group(),resources=[];try{const own=r=>{resources.push(r);return r;};const fill=new THREE.Mesh(own(new THREE.CircleGeometry(1,32)),own(new THREE.MeshBasicMaterial({color:0x739c49,map:art.map,transparent:true,opacity:.23,depthWrite:false}))),edge=new THREE.Mesh(own(new THREE.RingGeometry(.93,1,32)),own(new THREE.MeshBasicMaterial({color:0xa1d67c,transparent:true,opacity:.8,depthWrite:false})));for(const mesh of [fill,edge]){mesh.rotation.x=-Math.PI/2;root.add(mesh);}edge.position.y=.015;root.position.y=.22;scene.add(root);poolReview={root,resources,art};}catch(e){scene.remove(root);for(const r of resources)r.dispose();art.dispose();throw e;}}poolReview.root.scale.set(radius,1,radius);};changePoolReview();
 const reduced=()=>$('reduced').checked;
 // Switch only after old crowd disposal; share one map set across actors.
 const selectTextures=()=>{const value=$('skin-texture').value,size=value==='off'?0:Number(value);if((textures?.size??0)===size)return;const next=size?createSkinTextureBank(THREE,size):null;let nextMaterials;try{nextMaterials=createPreviewStaticMaterialBank(THREE,next,!!next);}catch(e){next?.dispose();throw e;}staticMaterialBank.dispose();textures?.dispose();textures=next;staticMaterialBank=nextMaterials;};
 const reviewState=()=>normalizeReviewState({fixture:fixture.id,biome:$('biome').value,depth:$('biome-depth').value,quality:$('biome-quality').value,texture:$('skin-texture').value,floor:$('floor-surface').value,pool:$('acid-pool-review').value,skin:$('skin-color').value.slice(1),bands:Number($('skin-bands').value),mottle:Number($('skin-mottle').value),time,angle:Number($('angle').value),distance:Number($('distance').value),count:Number($('count').value),reduced:reduced(),accents:$('accents').checked,lod:$('lod').checked},fixtureIds,ART_THEME_IDS);
 let lastReview='';
 const publishReview=()=>{const state=reviewState(),query=reviewQuery(state);stage.dataset.playerSkin=state.skin;stage.dataset.playerBands=String(state.bands);stage.dataset.playerMottle=String(state.mottle);if(query!==lastReview){lastReview=query;stage.dataset.review=query;$('review-link').href=query;}stage.dataset.referencePoolRadius=String(poolReview?.root.scale.x??0);stage.dataset.referencePoolTextures=String(poolReview?.art.textureCount??0);stage.dataset.floorTextures=String(floorSurface?.textureCount??0);stage.dataset.floorTextureBytes=String(floorSurface?.baseLevelBytes??0);stage.dataset.debugGrid=String(grid.visible);stage.dataset.sharedStaticGeometries=String(staticGeometryBank.size);stage.dataset.sharedStaticMaterials=String(staticMaterialBank.size);stage.dataset.skinTextures=String(textures?.textureCount??0);stage.dataset.skinTextureBytes=String(textures?.baseLevelBytes??0);stage.dataset.environmentBatches=String(dressing.group.children.length);stage.dataset.environmentInstances=String(dressing.group.children.reduce((sum,mesh)=>sum+mesh.count,0));if(stage.dataset.reviewReady!=='true')stage.dataset.reviewReady='true';};
 const seek=t=>{time=Math.max(0,Math.min(3,t));crowd.seek(time,reduced());accumulator=0;$('time').value=String(time);$('time-label').textContent=time.toFixed(2)+' s';};
 const changeRig=()=>{crowd?.dispose();crowd=null;selectTextures();fixture=fixtures.find(x=>x.id===$('fixture').value)||fixtures[0];const skinOptions=reviewSkinOptions(reviewState());crowd=createPreviewCrowd(fixture,Number($('count').value),(kind,f)=>createPreviewRig(THREE,mergeGeometries,scene,kind,{adaptive:$('lod').checked,morphology:!!f.art&&!f.appendage,appendage:f.appendage,bossMetamorph:!!f.bossArt,chitinArt:!!f.chitinArt,focusedEnemyLimbStudy:f.focusedEnemyLimbStudy===true,skinTextures:textures,regionalTextures:!!textures,limbTextures:!!textures,staticGeometryBank,staticMaterialBank,...skinOptions,...heroStudyRigOptions(f)}));$('fixture-mode').textContent=fixture.id.startsWith('g15-warrior-')?'BRIDGEBOUND equipment study · '+fixture.bridgeboundArtTier+' · art only, not earned or playable':fixture.id.startsWith('g14-enemy-limbs-')?'G14 matched enemy limbs · synthetic transition pose, not live combat':fixture.id.startsWith('g14-coherent-')?'G14 matched coherent armor · synthetic weapon reference, not live combat':fixture.starterWeaponArt?.weapon==='reactiveCarapace'?'G14 Reactive Carapace · static supplementary armor, not combat':fixture.starterWeaponArt?.weapon==='sporeMortar'?'G14 Spore Mortar · synthetic fixed impact study, not combat':fixture.heroHumanoidPalette?'G14 '+fixture.heroHumanoidPalette+' palette · cosmetic study, not a saved skin':fixture.heroHumanoidMask==='predator'?'G14 compact predatory face · fixed anatomy, art only':fixture.starterWeaponArt?'G14 starter weapon concept · synthetic static reference, not an accepted attack':fixture.heroHumanoidExtremities==='talons'?'G14 anatomical talons · fixed joint study, art only':fixture.heroHumanoidTorso==='integrated'?'G14 continuous torso · shared mutation surface, art only':fixture.heroHumanoidRefinement==='carapace'?'G14 sculpted carapace · matched upright joints, art only':fixture.heroHumanoidStudy==='upright'?'G14 humanoid art study · proposed joints, fixed neutral pose, no gameplay':fixture.heroStudy?'G13 hero shape study · matched static rank, no combat or receipt':fixture.bossArt?'Boss anatomy · synthetic accepted-tier sequence, not gameplay':fixture.appendage?'Concept anatomy · art only, no installed weapon or attack':fixture.directRankStudy?'Four direct weapons · synthetic rank 1 → 3 → 5 at 0.6 / 1.4s, not combat':fixture.chitinArt?'Chitin Blades · synthetic orbit reference, not gameplay':fixture.art?'G08 morphology · synthetic art cues, not combat acceptance':'Legacy animation reference';rows=[];seek(time);};
 const resize=()=>{const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
 const observer=new ResizeObserver(resize);observer.observe(stage);resize();changeRig();
 const pose=()=>{
  const angle=Number($('angle').value)*Math.PI/180,d=Number($('distance').value);
  camera.position.set(Math.sin(angle)*d,d*.56+25,Math.cos(angle)*d);camera.lookAt(0,25,0);
  const pixels=(kind,x,z)=>stage.clientHeight*(kind==='reject'||kind==='professor'?100:65)/(2*Math.tan(camera.fov*Math.PI/360)*Math.hypot(camera.position.x-x,camera.position.y-25,camera.position.z-z));
  const begin=performance.now(),detail=crowd.update({reduced:reduced(),accents:$('accents').checked,projectedPixels:pixels,allowLow:$('lod').checked});
  warning.update(crowd.primary.warning);
  const poseMs=performance.now()-begin;renderer.render(scene,camera);publishReview();return {detail,poseMs};
 };
 function frame(now){
  if(closed||lost)return;
  const frameMs=prev===null?0:now-prev;prev=now;
  if(playing&&!document.hidden){
   accumulator+=Math.min(.1,Math.max(0,frameMs/1000));
   while(accumulator>=1/60){accumulator-=1/60;if(time+1/60>3){seek(0);break;}time+=1/60;crowd.step(time,reduced());}
   $('time').value=String(time);$('time-label').textContent=time.toFixed(2)+' s';
  }
  const p=pose(),info=renderer.info;
  if(frameMs>0&&frameMs<250&&!document.hidden){rows.push({poseMs:p.poseMs,frameMs,drawCalls:info.render.calls,triangles:info.render.triangles,geometries:info.memory.geometries});if(rows.length>180)rows.shift();}
  if(now-lastReport>500){lastReport=now;const m=summarizeCreatureBudget(rows);$('metrics').textContent='Actors: '+crowd.count+' · high '+p.detail.high+' / low '+p.detail.low+'\nEnvironment: '+stage.dataset.environmentBatches+' batches / '+stage.dataset.environmentInstances+' instances\nSkin maps: '+stage.dataset.skinTextures+' / '+stage.dataset.skinTextureBytes+' base bytes\nFloor maps: '+stage.dataset.floorTextures+' / '+stage.dataset.floorTextureBytes+' base bytes\nReference pool radius: '+stage.dataset.referencePoolRadius+' (art only)\nRenderer textures: '+info.memory.textures+'\nSamples: '+m.count+'\nPose p95: '+(m.poseP95?.toFixed(2)??'—')+' ms\nFrame p95: '+(m.frameP95?.toFixed(2)??'—')+' ms\nObserved FPS: '+(m.fps?.toFixed(1)??'—')+'\nDraw calls: '+(m.drawCalls??'—')+'\nTriangles: '+(m.triangles??'—')+'\nShared enemy static geometries: '+stage.dataset.sharedStaticGeometries+'\nShared enemy static materials: '+stage.dataset.sharedStaticMaterials+'\nRenderer geometries: '+(m.geometries??'—');}
  frameId=requestAnimationFrame(frame);
 }
 function on(id,event,fn){$(id).addEventListener(event,fn);}
 on('fixture','change',()=>{time=0;changeRig();});on('biome','change',()=>{changeBiome();rows=[];});on('biome-depth','change',()=>{changeBiome();rows=[];});on('biome-quality','change',()=>{changeBiome();rows=[];});on('view','change',()=>{if($('view').value!=='custom')$('angle').value=$('view').value;rows=[];});on('angle','input',()=>{$('view').value=['30','0','90','180'].includes($('angle').value)?$('angle').value:'custom';});
 on('time','input',()=>{playing=false;$('play').textContent='Play';seek(Number($('time').value));});
 on('restart','click',()=>seek(0));
 on('play','click',()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play';});
 on('reduced','change',()=>{rows=[];seek(time);});on('lod','change',changeRig);on('skin-texture','change',changeRig);for(const id of ['skin-color','skin-bands','skin-mottle'])on(id,'change',changeRig);on('skin-reset','click',()=>{$('skin-color').value='#687d5d';$('skin-bands').value='0';$('skin-mottle').value='0';changeRig();});on('floor-surface','change',()=>{changeFloor();rows=[];});on('acid-pool-review','change',()=>{changePoolReview();rows=[];});
 on('count','change',()=>{$('distance').value=Number($('count').value)===1?'160':'820';changeRig();});
 for(const id of ['angle','distance','accents'])on(id,'change',()=>{rows=[];});
 on('capture','click',()=>{if(closed||lost)return;playing=false;$('play').textContent='Play';changeRig();pose();const filename=reviewCaptureName(reviewState());renderer.domElement.toBlob(blob=>{if(!blob||closed)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;stage.dataset.reviewReady='false';cancelAnimationFrame(frameId);$('error').textContent='WebGL context lost. Reload the preview.';});
 const close=()=>{if(closed)return;closed=true;cancelAnimationFrame(frameId);observer.disconnect();clearPoolReview();crowd?.dispose();staticGeometryBank.dispose();staticMaterialBank.dispose();textures?.dispose();dressing?.dispose();floor.geometry.dispose();floor.material.dispose();floorSurface?.dispose();grid.geometry.dispose();grid.material.dispose();warning.dispose();renderer.dispose();};
 window.addEventListener('pagehide',close,{once:true});frameId=requestAnimationFrame(frame);
}
try{boot();}catch(e){$('error').textContent='Preview startup failed: '+String(e?.message||e);}
