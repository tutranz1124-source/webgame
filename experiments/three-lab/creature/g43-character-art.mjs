// G43: higher-fidelity PBR finish for the pinned knight. Visual-only; source textures and geometry stay intact.
export const G43_KNIGHT_FINISH = Object.freeze({colorLift:.90,roughnessScale:.86,roughnessMin:.34,roughnessMax:.72,minimumMetalness:.12,metalClearcoat:.32,nonMetalClearcoat:.08,clearcoatRoughness:.28,environmentIntensity:1.15,fabricSheen:.12});
export function createKnightMaterialFinish(THREE,source){
 if(!THREE?.MeshPhysicalMaterial||!source?.isMaterial)throw new TypeError('Expected a Three.js material');
 const material=new THREE.MeshPhysicalMaterial();material.copy(source);
 if(material.color)material.color.multiplyScalar(G43_KNIGHT_FINISH.colorLift);
 const roughness=Number.isFinite(source.roughness)?source.roughness:.7;
 material.roughness=Math.max(G43_KNIGHT_FINISH.roughnessMin,Math.min(G43_KNIGHT_FINISH.roughnessMax,roughness*G43_KNIGHT_FINISH.roughnessScale));
 const metalness=Number.isFinite(source.metalness)?source.metalness:0;
 material.metalness=Math.max(metalness,G43_KNIGHT_FINISH.minimumMetalness);
 material.clearcoat=metalness>=.35?G43_KNIGHT_FINISH.metalClearcoat:G43_KNIGHT_FINISH.nonMetalClearcoat;
 material.clearcoatRoughness=G43_KNIGHT_FINISH.clearcoatRoughness;material.envMapIntensity=G43_KNIGHT_FINISH.environmentIntensity;
 if(metalness<.35){material.sheen=G43_KNIGHT_FINISH.fabricSheen;material.sheenColor?.set(0x9eafc3);material.sheenRoughness=.72;}
 material.needsUpdate=true;return material;
}
