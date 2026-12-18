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
  const shoulders=['l','r'].map(side=>influenceBounds(root,'upperarm.'+side,['upperarm.'+side]));
  const attach=(fit,name,geometry,material,position,scale)=>{
    const group=new THREE.Group();group.name='g21-fitted-'+name;fit.anchor.add(group);generated.push(group);
    const mesh=new THREE.Mesh(own(geometry),material);mesh.name=name;mesh.position.copy(position);mesh.scale.copy(scale);group.add(mesh);
    mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
  };
  const chestScale=new THREE.Vector3(chest.size.x*.51,chest.size.y*.49,chest.size.z*.54);
  attach(chest,'cuirass-shell',new THREE.SphereGeometry(1,24,16),materials.metal,chest.center,chestScale);
  // A raised center keel gives the torso plate a readable forged silhouette.
  const keelScale=new THREE.Vector3(chest.size.x*.105,chest.size.y*.34,chest.size.z*.10);
  const keelPosition=chest.center.clone();
  attach(chest,'cuirass-keel',new THREE.BoxGeometry(1,1,1),materials.edge,keelPosition,keelScale);
  const shoulderMeshes=[];
  for(let i=0;i<shoulders.length;i++){
    const fit=shoulders[i],side=i===0?'left':'right';
    const scale=new THREE.Vector3(fit.size.x*.72,fit.size.y*.46,fit.size.z*.72);
    const cap=attach(fit,'pauldron-'+side,new THREE.SphereGeometry(1,20,14),materials.metal,fit.center,scale);
    shoulderMeshes.push(cap);
    const crestScale=new THREE.Vector3(scale.x*.42,scale.y*.72,scale.z*.18);
    const crestPosition=fit.center.clone();crestPosition.y+=scale.y*.10;
    attach(fit,'pauldron-crest-'+side,new THREE.BoxGeometry(1,1,1),materials.brass,crestPosition,crestScale);
  }
  return Object.freeze({pieces:6,chestSamples:chest.samples,shoulderSamples:shoulders.map(x=>x.samples),bounds:{chest:{min:chest.bounds.min.toArray(),max:chest.bounds.max.toArray()},shoulders:shoulders.map(x=>({min:x.bounds.min.toArray(),max:x.bounds.max.toArray()}))}});
}
