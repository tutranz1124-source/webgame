// Fit lightweight armor shells to the pinned Knight's actual bind-pose skin weights.
// All measurements are converted into the destination bone's bind-local space.
import * as THREE from 'three';

function influenceBounds(root, anchorName, influenceNames, minimumWeight=.2) {
  const clean=name=>THREE.PropertyBinding.sanitizeNodeName(name);
  // Imported rigs and synthetic fixtures may retain dotted bone names while
  // PropertyBinding normalizes dots to underscores. Match both representations.
  const sameBoneName=(actual,expected)=>actual===expected||clean(actual)===clean(expected);
  const matches=[];
  root.traverse(node=>{if(node.isBone&&sameBoneName(node.name,anchorName))matches.push(node);});
  if(matches.length!==1)throw new Error('Armor anchor missing or ambiguous: '+anchorName);
  const anchor=matches[0], bounds=new THREE.Box3(), point=new THREE.Vector3();
  const targets=new Set(influenceNames.map(clean));
  let samples=0;
  root.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const positions=mesh.geometry.getAttribute('position');
    const indices=mesh.geometry.getAttribute('skinIndex');
    const weights=mesh.geometry.getAttribute('skinWeight');
    if(!positions||!indices||!weights)return;
    const boneIndices=[];
    for(let i=0;i<mesh.skeleton.bones.length;i++)if([...targets].some(name=>sameBoneName(mesh.skeleton.bones[i].name,name)))boneIndices.push(i);
    if(!boneIndices.length)return;
    const wanted=new Set(boneIndices),inverse=mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(anchor)];
    if(!inverse)throw new Error('Armor anchor is outside mesh skeleton: '+anchorName);
    const transform=new THREE.Matrix4().multiplyMatrices(inverse,mesh.bindMatrix);
    for(let i=0;i<positions.count;i++){
      let influence=0;
      for(let j=0;j<4;j++)if(wanted.has(indices.getComponent(i,j)))influence+=weights.getComponent(i,j);
      if(influence<minimumWeight)continue;
      point.fromBufferAttribute(positions,i).applyMatrix4(transform);
      bounds.expandByPoint(point);samples++;
    }
  });
  if(!samples||bounds.isEmpty())throw new Error('No weighted vertices for armor anchor: '+anchorName);
  const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  if(![...size.toArray(),...center.toArray()].every(Number.isFinite)||size.x<1e-4||size.y<1e-4||size.z<1e-4)throw new Error('Invalid fitted armor bounds: '+anchorName);
  return {anchor,bounds,size,center,samples};
}

export function addFittedKnightArmor({root,materials,own,generated}) {
  root.updateWorldMatrix(true,true);
  const chest=influenceBounds(root,'chest',['chest','spine']);
  const head=influenceBounds(root,'head',['head']);
  const shoulders=['l','r'].map(side=>influenceBounds(root,'upperarm.'+side,['upperarm.'+side]));
  const attach=(fit,name,geometry,material,position,scale)=>{
    const group=new THREE.Group();group.name='g21-fitted-'+name;fit.anchor.add(group);generated.push(group);
    const mesh=new THREE.Mesh(own(geometry),material);mesh.name=name;mesh.position.copy(position);mesh.scale.copy(scale);group.add(mesh);
    mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
  };
  // A shaped, beveled breastplate reads as forged armor instead of a smooth
  // sphere. Its silhouette narrows toward the waist and follows the fitted
  // chest envelope; the bind-local fit keeps it attached through animation.
  const breastplate=new THREE.Shape();
  breastplate.moveTo(-.34,.48);
  breastplate.quadraticCurveTo(-.10,.56,0,.49);
  breastplate.quadraticCurveTo(.10,.56,.34,.48);
  breastplate.lineTo(.48,.23);
  breastplate.quadraticCurveTo(.45,.12,.34,.08);
  breastplate.lineTo(.25,-.39);
  breastplate.quadraticCurveTo(0,-.53,-.25,-.39);
  breastplate.lineTo(-.34,.08);
  breastplate.quadraticCurveTo(-.45,.12,-.48,.23);
  breastplate.closePath();
  const shellGeometry=new THREE.ExtrudeGeometry(breastplate,{
    depth:.16,steps:1,bevelEnabled:true,bevelSegments:2,
    bevelSize:.035,bevelThickness:.025,curveSegments:5
  });
  shellGeometry.translate(0,0,-.08);
  const chestScale=new THREE.Vector3(chest.size.x*.60,chest.size.y*.54,chest.size.z*.72);
  attach(chest,'cuirass-shell',shellGeometry,materials.metal,chest.center,chestScale);
  // A tapered, beveled center keel catches a narrow highlight down the torso.
  const keelShape=new THREE.Shape();
  keelShape.moveTo(-.24,.50);
  keelShape.quadraticCurveTo(0,.58,.24,.50);
  keelShape.lineTo(.16,-.34);
  keelShape.quadraticCurveTo(0,-.52,-.16,-.34);
  keelShape.closePath();
  const keelGeometry=new THREE.ExtrudeGeometry(keelShape,{
    depth:.14,steps:1,bevelEnabled:true,bevelSegments:2,
    bevelSize:.035,bevelThickness:.025,curveSegments:4
  });
  keelGeometry.translate(0,0,-.07);
  const keelScale=new THREE.Vector3(chest.size.x*.105,chest.size.y*.34,chest.size.z*.10);
  const keelPosition=chest.center.clone();
  attach(chest,'cuirass-keel',keelGeometry,materials.edge,keelPosition,keelScale);
  // A compact heraldic sigil gives the breastplate a deliberate focal point.
  // It is a fitted, beveled plate rather than a flat decal, so it catches the
  // same lighting as the surrounding forged armor during locomotion.
  const sigilShape=new THREE.Shape();
  sigilShape.moveTo(0,.52);
  sigilShape.quadraticCurveTo(.18,.30,.43,.20);
  sigilShape.lineTo(.30,-.18);
  sigilShape.quadraticCurveTo(0,-.52,-.30,-.18);
  sigilShape.lineTo(-.43,.20);
  sigilShape.quadraticCurveTo(-.18,.30,0,.52);
  sigilShape.closePath();
  const sigilGeometry=new THREE.ExtrudeGeometry(sigilShape,{
    depth:.10,steps:1,bevelEnabled:true,bevelSegments:2,
    bevelSize:.025,bevelThickness:.018,curveSegments:5
  });
  sigilGeometry.translate(0,0,-.05);
  const sigilPosition=chest.center.clone();
  sigilPosition.y+=chest.size.y*.12;
  sigilPosition.z+=chest.size.z*.085;
  const sigilScale=new THREE.Vector3(chest.size.x*.18,chest.size.y*.19,chest.size.z*.18);
  attach(chest,'cuirass-sigil',sigilGeometry,materials.brass,sigilPosition,sigilScale);
  // A compact swept ridge gives the existing helmet a readable forged crown.
  // It is fitted to head-weighted vertices and follows the head bone, rather
  // than guessing from world-space bounds or replacing the pinned helmet.
  const crownShape=new THREE.Shape();
  crownShape.moveTo(-.34,-.42);
  crownShape.quadraticCurveTo(-.10,-.10,0,.52);
  crownShape.quadraticCurveTo(.10,-.10,.34,-.42);
  crownShape.quadraticCurveTo(.12,-.30,0,.08);
  crownShape.quadraticCurveTo(-.12,-.30,-.34,-.42);
  crownShape.closePath();
  const crownGeometry=new THREE.ExtrudeGeometry(crownShape,{
    depth:.12,steps:1,bevelEnabled:true,bevelSegments:2,
    bevelSize:.025,bevelThickness:.018,curveSegments:5
  });
  crownGeometry.translate(0,0,-.06);
  const crownPosition=head.center.clone();
  crownPosition.y+=head.size.y*.43;
  crownPosition.z+=head.size.z*.08;
  const crownScale=new THREE.Vector3(head.size.x*.18,head.size.y*.20,head.size.z*.18);
  attach(head,'helmet-crown-ridge',crownGeometry,materials.brass,crownPosition,crownScale);
  const shoulderMeshes=[];
  for(let i=0;i<shoulders.length;i++){
    const fit=shoulders[i],side=i===0?'left':'right';
    const scale=new THREE.Vector3(fit.size.x*.72,fit.size.y*.46,fit.size.z*.72);
    // A swept, beveled pauldron replaces the generic sphere. The shoulder
    // silhouette is broad at the deltoid and tapers toward the upper arm.
    const pauldronShape=new THREE.Shape();
    pauldronShape.moveTo(-.48,.22);
    pauldronShape.quadraticCurveTo(-.34,.48,-.08,.50);
    pauldronShape.quadraticCurveTo(.24,.52,.48,.25);
    pauldronShape.quadraticCurveTo(.42,-.02,.20,-.28);
    pauldronShape.quadraticCurveTo(0,-.40,-.22,-.27);
    pauldronShape.quadraticCurveTo(-.42,-.08,-.48,.22);
    pauldronShape.closePath();
    const pauldronGeometry=new THREE.ExtrudeGeometry(pauldronShape,{
      depth:.22,steps:1,bevelEnabled:true,bevelSegments:3,
      bevelSize:.045,bevelThickness:.035,curveSegments:6
    });
    pauldronGeometry.translate(0,0,-.11);
    const cap=attach(fit,'pauldron-'+side,pauldronGeometry,materials.metal,fit.center,scale);
    shoulderMeshes.push(cap);
    // Raised inset plate adds a second forged layer and a clear material break.
    // It shares the same fitted shoulder anchor, with a shallow forward offset.
    const insetGeometry=new THREE.ExtrudeGeometry(pauldronShape,{
      depth:.09,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:.025,bevelThickness:.018,curveSegments:6
    });
    insetGeometry.translate(0,0,-.045);
    const insetPosition=fit.center.clone();
    insetPosition.z+=scale.z*.17;
    const insetScale=new THREE.Vector3(scale.x*.66,scale.y*.66,scale.z*.66);
    attach(fit,'pauldron-inset-'+side,insetGeometry,materials.edge,insetPosition,insetScale);
    // A swept crest echoes the Knight's blade profile without becoming a spike.
    const crestShape=new THREE.Shape();
    crestShape.moveTo(-.42,-.42);
    crestShape.quadraticCurveTo(-.12,-.08,-.02,.48);
    crestShape.quadraticCurveTo(.20,.30,.42,.42);
    crestShape.quadraticCurveTo(.22,-.18,.02,-.50);
    crestShape.quadraticCurveTo(-.18,-.30,-.42,-.42);
    crestShape.closePath();
    const crestGeometry=new THREE.ExtrudeGeometry(crestShape,{
      depth:.12,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:.025,bevelThickness:.018,curveSegments:5
    });
    crestGeometry.translate(0,0,-.06);
    const crestScale=new THREE.Vector3(scale.x*.42,scale.y*.72,scale.z*.18);
    const crestPosition=fit.center.clone();crestPosition.y+=scale.y*.10;
    attach(fit,'pauldron-crest-'+side,crestGeometry,materials.brass,crestPosition,crestScale);
  }
  return Object.freeze({pieces:10,chestSamples:chest.samples,headSamples:head.samples,shoulderSamples:shoulders.map(x=>x.samples),bounds:{head:{min:head.bounds.min.toArray(),max:head.bounds.max.toArray()},chest:{min:chest.bounds.min.toArray(),max:chest.bounds.max.toArray()},shoulders:shoulders.map(x=>({min:x.bounds.min.toArray(),max:x.bounds.max.toArray()}))}});
}
