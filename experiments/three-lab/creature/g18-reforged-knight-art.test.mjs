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
