// Display composition only; all visible equipment geometry is the exact approved C02 art.
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createWarGauntletGeometry,createBridgeboundEquipmentMaterial,BRIDGEBOUND_ART_VERSION} from '../experiments/three-lab/creature/bridgebound-warrior-art.mjs';
export function createEquipmentModel(THREE){
  if(BRIDGEBOUND_ART_VERSION!==2)throw Error('Unreviewed equipment asset version');
  const object=new THREE.Group(),resources=[];
  let disposed=false;
  function dispose(){
    if(disposed)return;
    disposed=true;object.clear();
    for(const resource of resources.reverse())resource.dispose();
  }
  try{
    const material=createBridgeboundEquipmentMaterial(THREE);resources.push(material);
    for(const side of [-1,1]){
      const geometry=createWarGauntletGeometry(THREE,mergeGeometries,{side,tier:'initiate'});
      resources.push(geometry);
      const mesh=new THREE.Mesh(geometry,material);
      mesh.name=side===-1?'left-gauntlet':'right-gauntlet';
      // Separate display positions, not anatomical attachment transforms.
      mesh.position.x=side*1.02;mesh.rotation.y=side*.12;
      object.add(mesh);
    }
    return {object,dispose};
  }catch(error){dispose();throw error;}
}
