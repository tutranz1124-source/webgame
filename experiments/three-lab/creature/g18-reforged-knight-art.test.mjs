import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {decorateReforgedKnight} from "./g18-reforged-knight-art.mjs";

function fixture() {
  const root=new THREE.Group();
  const originalMaterial=new THREE.MeshStandardMaterial({
    name:"Iron Armor",color:0x8899aa,metalness:.1,roughness:.9
  });
  const body=new THREE.Mesh(new THREE.BoxGeometry(1,2,.6),originalMaterial);
  body.name="synthetic-body";
  root.add(body);

  const chest=new THREE.Bone();chest.name="chest";
  const spine=new THREE.Bone();spine.name="spine";chest.add(spine);root.add(chest);
  const upperL=new THREE.Bone();upperL.name="upperarm.l";
  const upperR=new THREE.Bone();upperR.name="upperarm.r";
  const head=new THREE.Bone();head.name="head";root.add(upperL,upperR,head);
  const skinned=(name,parent,boneIndex)=>{
    const geometry=new THREE.BoxGeometry(.8,.9,.7);
    const count=geometry.getAttribute("position").count;
    const indices=new Uint16Array(count*4),weights=new Float32Array(count*4);
    for(let i=0;i<count;i++){indices[i*4]=boneIndex;weights[i*4]=1;}
    geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(indices,4));
    geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
    const mesh=new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial());mesh.name=name;root.add(mesh);
    const bones=[chest,spine,upperL,upperR,head];const skeleton=new THREE.Skeleton(bones);mesh.bind(skeleton);return mesh;
  };
  skinned("torso-skin",chest,0);skinned("left-arm-skin",upperL,2);skinned("right-arm-skin",upperR,3);skinned("head-skin",head,4);

  const left=new THREE.Bone();
  left.name=THREE.PropertyBinding.sanitizeNodeName("handslot.l");
  const right=new THREE.Bone();
  right.name=THREE.PropertyBinding.sanitizeNodeName("handslot.r");
  root.add(left,right);

  const addProp=(name,parent)=>{
    const group=new THREE.Group();
    group.name=name;
    parent.add(group);
    if(name==="1H_Sword_Offhand"||name==="1H_Sword"){
      group.add(new THREE.Mesh(
        new THREE.BoxGeometry(.06,1,.06),
        new THREE.MeshStandardMaterial({name:"Reference Steel"})
      ));
    }
    return group;
  };
  const sourceLeft=addProp("1H_Sword_Offhand",left);
  const sourceRight=addProp("1H_Sword",right);
  for(const name of ["Badge_Shield","Rectangle_Shield","Round_Shield","Spike_Shield","2H_Sword"])addProp(name,root);

  const fallback=new THREE.Group();
  fallback.add(new THREE.Mesh(new THREE.BoxGeometry(1,2,.6),new THREE.MeshStandardMaterial()));
  return {root,fallback,body,originalMaterial,sourceLeft,sourceRight};
}

function authoredParts(root,name) {
  const matches=[];
  root.traverse(node=>{
    if(node.name===name)matches.push(node);
    if(node.userData?.reforgedParts){
      for(const partName of node.userData.reforgedParts){
        if(partName!==name)continue;
        matches.push({
          name:partName,
          geometry:{type:node.userData.reforgedPartTypes?.[partName]??node.geometry.type}
        });
      }
    }
  });
  return matches;
}

test("reforged Knight art adds detailed starter gear while keeping draw batches bounded",()=>{
  for(const weaponId of ["warGauntlets","dualBlades","claws"]){
    const {root,fallback,body,originalMaterial,sourceLeft,sourceRight}=fixture();
    const originalPosition=root.position.clone();
    const originalScale=root.scale.clone();
    const art=decorateReforgedKnight(root,fallback,weaponId);
    const diagnostics=art.diagnostics();

    assert.equal(diagnostics.weaponId,weaponId);
    assert.ok(diagnostics.weaponDetailPieces>=24);
    assert.ok(diagnostics.weaponMeshes<=10,"at most five material batches per hand");
    assert.ok(diagnostics.weaponGeometryBytes>0);
    assert.equal(diagnostics.sweptTalonPieces,weaponId==="claws"?12:0,
      "only the claw starter emits six curved outer/inlay talon profiles per hand");
    if(weaponId==="dualBlades"){
      const guards=authoredParts(root,"dual-blade-swept-guard");
      assert.equal(guards.length,2,"both dual blades receive an independent swept crossguard");
      assert.ok(guards.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "dual-blade crossguards use a curved beveled forged profile");
      const blades=authoredParts(root,"dual-blade-swept-blade");
      assert.equal(blades.length,2,"both dual blades use swept cutting profiles");
      assert.ok(blades.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "dual-blade cutting edges use a curved beveled profile");
      const ricassos=authoredParts(root,"dual-blade-forged-ricasso");
      assert.equal(ricassos.length,2,"both blades receive a forged guard-to-blade ricasso");
      assert.ok(ricassos.every(node=>node.geometry.type==="ExtrudeGeometry"));
      const fullers=authoredParts(root,"dual-blade-recessed-fuller");
      assert.equal(fullers.length,2,"both blade faces receive a recessed central fuller");
      assert.ok(fullers.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "fullers use separate shallow inset geometry, not coplanar decoration");
      const edgeRails=authoredParts(root,"dual-blade-cutting-edge-rail");
      assert.equal(edgeRails.length,4,"both cutting margins are highlighted on each blade");
      assert.ok(edgeRails.every(node=>node.geometry.type==="ExtrudeGeometry"));
      const pommels=authoredParts(root,"dual-blade-forged-pommel");
      assert.equal(pommels.length,2,"both dual-blade grips terminate in forged pommels");
      assert.ok(pommels.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "dual-blade pommels use faceted beveled geometry");
      const wraps=authoredParts(root,"dual-blade-grip-wrap");
      assert.equal(wraps.length,2,"both dual-blade grips receive a continuous helical wrap");
      assert.ok(wraps.every(node=>node.geometry.type==="TubeGeometry"),
        "grip wrap is a continuous tube, not stacked decorative rings");
    }
    if(weaponId==="warGauntlets"){
      const plates=authoredParts(root,"gauntlet-knuckle-plate");
      assert.equal(plates.length,8,"four individually forged knuckle caps are fitted to each gauntlet");
      assert.ok(plates.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "gauntlet knuckles use beveled plate geometry, not box placeholders");
      const palms=authoredParts(root,"gauntlet-forged-palm");
      assert.equal(palms.length,2,"both gauntlets use a shaped forged palm shell");
      assert.ok(palms.every(node=>node.geometry.type==="ExtrudeGeometry"));
      const wristLames=authoredParts(root,"gauntlet-wrist-lame");
      assert.equal(wristLames.length,4,"each gauntlet wrist receives two overlapping forged lames");
      assert.ok(wristLames.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "gauntlet wrist lames use shaped beveled plate geometry");
      const fingerJoints=authoredParts(root,"gauntlet-finger-joint");
      assert.equal(fingerJoints.length,8,"each gauntlet finger receives a secondary articulated joint scale");
      assert.ok(fingerJoints.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "finger joints use individually beveled forged scales");
      const thumbSaddles=authoredParts(root,"gauntlet-thumb-saddle");
      assert.equal(thumbSaddles.length,4,"each gauntlet thumb receives a shaped saddle plate");
      assert.ok(thumbSaddles.every(node=>node.geometry.type==="ExtrudeGeometry"));
      const thumbTips=authoredParts(root,"gauntlet-thumb-tip");
      assert.equal(thumbTips.length,4,"each gauntlet thumb receives a separate distal cap");
      assert.ok(thumbTips.every(node=>node.geometry.type==="ExtrudeGeometry"));
    }
    if(weaponId==="claws"){
      const scales=authoredParts(root,"claw-knuckle-scale");
      assert.equal(scales.length,8,"four articulated knuckle scales are fitted to each claw gauntlet");
      assert.ok(scales.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "claw knuckles use shaped beveled scales, not box placeholders");
      const metacarpalRails=authoredParts(root,"claw-metacarpal-rail");
      assert.equal(metacarpalRails.length,4,"each claw palm receives two metacarpal transition rails");
      assert.ok(metacarpalRails.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "metacarpal transitions use shaped beveled armor");
      const heelPlates=authoredParts(root,"claw-palm-heel-plate");
      assert.equal(heelPlates.length,2,"each claw gauntlet receives a palm heel transition plate");
      assert.ok(heelPlates.every(node=>node.geometry.type==="ExtrudeGeometry"));
      const palms=authoredParts(root,"claw-forged-palm");
      assert.equal(palms.length,2,"both claw gauntlets use a shaped forged palm shell");
      assert.ok(palms.every(node=>node.geometry.type==="ExtrudeGeometry"));
      const backhand=authoredParts(root,"claw-backhand-shield");
      assert.equal(backhand.length,2,"both claw gauntlets receive a sculpted dorsal shield");
      assert.ok(backhand.every(node=>node.geometry.type==="ExtrudeGeometry"));
      const backhandInsets=authoredParts(root,"claw-backhand-inset");
      assert.equal(backhandInsets.length,2,"both dorsal shields receive a second forged layer");
      assert.ok(backhandInsets.every(node=>node.geometry.type==="ExtrudeGeometry"));
      const backhandSpines=authoredParts(root,"claw-backhand-spine");
      assert.equal(backhandSpines.length,2,"both dorsal shields receive a raised center spine");
      assert.ok(backhandSpines.every(node=>node.geometry.type==="ExtrudeGeometry"));
      const wristLames=authoredParts(root,"claw-wrist-lame");
      assert.equal(wristLames.length,4,"each claw wrist receives a pair of overlapping forged lames");
      assert.ok(wristLames.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "wrist lames use shaped beveled plate geometry");
      const talons=authoredParts(root,"claw-swept-talon");
      assert.equal(talons.length,6,"each hand retains three outer swept talons");
      assert.ok(talons.every(node=>node.geometry.type==="ExtrudeGeometry"&&
        node.geometry.parameters.options.bevelSegments===3),
        "outer talons use refined three-segment beveled recurved profiles");
      const inlays=authoredParts(root,"claw-talon-inlay");
      assert.equal(inlays.length,6,"each outer talon receives one curved central inlay");
      assert.ok(inlays.every(node=>node.geometry.type==="ExtrudeGeometry"&&
        node.geometry.parameters.options.bevelSegments===3),
        "metal inlays follow the curved talon spine with matching bevel quality");
      const ferrules=authoredParts(root,"claw-talon-ferrule");
      assert.equal(ferrules.length,6,"each of the six talons has a forged root ferrule");
      assert.ok(ferrules.every(node=>node.geometry.type==="TorusGeometry"),
        "talon roots use circular forged collars");
      const rootSockets=authoredParts(root,"claw-talon-root-socket");
      assert.equal(rootSockets.length,6,"each talon receives a tapered forged root socket");
      assert.ok(rootSockets.every(node=>node.geometry.type==="CylinderGeometry"));
      const rootScales=authoredParts(root,"claw-talon-root-scale");
      assert.equal(rootScales.length,6,"each talon receives a shaped overlapping root scale");
      assert.ok(rootScales.every(node=>node.geometry.type==="ExtrudeGeometry"),
        "talon insertion seams are covered by beveled armor scales");
    }
    assert.equal(diagnostics.fittedArmor.pieces,10);
    assert.ok(diagnostics.fittedArmor.headSamples>0,"helmet detail is fitted to actual head-weighted vertices");
    const crown=root.getObjectByName("helmet-crown-ridge");
    assert.ok(crown,"a forged crown ridge is attached to the head rig");
    assert.equal(crown.geometry.type,"ExtrudeGeometry","helmet ridge uses a shaped beveled profile");
    assert.ok(crown.position.y>0,"crown ridge sits above the head's fitted center");
    const cuirass=root.getObjectByName("cuirass-shell");
    assert.ok(cuirass,"fitted breastplate is attached to the chest rig");
    assert.equal(cuirass.geometry.type,"ExtrudeGeometry","cuirass uses a shaped beveled plate, not a spherical placeholder");
    assert.ok(cuirass.geometry.getAttribute("position").count>100,"breastplate retains a detailed bevel profile");
    const sigil=root.getObjectByName("cuirass-sigil");
    assert.ok(sigil,"fitted heraldic sigil is attached to the chest rig");
    assert.equal(sigil.geometry.type,"ExtrudeGeometry","breastplate focal detail is a beveled raised plate");
    assert.ok(sigil.position.z>cuirass.position.z,"sigil sits forward of the breastplate center");
    const keel=root.getObjectByName("cuirass-keel");
    assert.ok(keel,"center keel is attached to the chest rig");
    assert.equal(keel.geometry.type,"ExtrudeGeometry","center keel has a forged tapered profile");
    assert.ok(diagnostics.fittedArmor.chestSamples>0);
    assert.ok(diagnostics.fittedArmor.shoulderSamples.every(n=>n>0));
    for(const side of ["left","right"]){
      const pauldron=root.getObjectByName("pauldron-"+side);
      assert.ok(pauldron,"fitted "+side+" pauldron is attached to the shoulder rig");
      assert.equal(pauldron.geometry.type,"ExtrudeGeometry","pauldron uses a shaped beveled plate");
      assert.ok(pauldron.geometry.getAttribute("position").count>100,"pauldron retains its bevel profile");
      const crest=root.getObjectByName("pauldron-crest-"+side);
      assert.ok(crest,"forged crest is present on "+side+" pauldron");
      assert.equal(crest.geometry.type,"ExtrudeGeometry","pauldron crest uses a shaped forged profile");
      const inset=root.getObjectByName("pauldron-inset-"+side);
      assert.ok(inset,"raised inset plate is present on "+side+" pauldron");
      assert.equal(inset.geometry.type,"ExtrudeGeometry");
      assert.ok(inset.position.z>pauldron.position.z,"inset sits proud of the base pauldron");
    }
    assert.equal(diagnostics.stockPropsHidden,true);
    assert.equal(diagnostics.materialProfiles.metal,1);
    assert.notEqual(body.material,originalMaterial);
    assert.ok(body.material.metalness>=.62);
    assert.ok(body.material.roughness<=.46);

    art.dispose();
    art.dispose();
    assert.equal(body.material,originalMaterial);
    assert.deepEqual(root.position.toArray(),originalPosition.toArray());
    assert.deepEqual(root.scale.toArray(),originalScale.toArray());
    assert.equal(sourceLeft.visible,true);
    assert.equal(sourceRight.visible,true);
    assert.equal(art.diagnostics().disposed,true);
  }
});
