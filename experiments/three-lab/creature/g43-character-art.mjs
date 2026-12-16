// G43: higher-fidelity PBR finish for the pinned knight. Visual-only; source textures and geometry stay intact.
export const G43_KNIGHT_FINISH = Object.freeze({colorLift:.90,roughnessScale:.86,roughnessMin:.34,roughnessMax:.72,minimumMetalness:.12,metalClearcoat:.32,nonMetalClearcoat:.08,clearcoatRoughness:.28,environmentIntensity:1.15,fabricSheen:.12});
export function createKnightMaterialFinish(THREE,source){
 if(!THREE?.MeshPhysicalMaterial||!source?.isMaterial)throw new TypeError('Expected a Three.js material');
 const material=new THREE.MeshPhysicalMaterial();
 // StandardMaterial and PhysicalMaterial have different copy contracts in r180;
 // copy shared PBR channels explicitly instead of invoking PhysicalMaterial.copy.
 if(source.color&&material.color)material.color.copy(source.color);
 if(source.emissive&&material.emissive)material.emissive.copy(source.emissive);
 for(const key of ['map','lightMap','aoMap','emissiveMap','bumpMap','normalMap','displacementMap','roughnessMap','metalnessMap','alphaMap','envMap'])if(key in source)material[key]=source[key];
 for(const key of ['lightMapIntensity','aoMapIntensity','emissiveIntensity','bumpScale','displacementScale','displacementBias','normalMapType','opacity','transparent','alphaTest','side','vertexColors','flatShading','fog','blending','depthWrite','depthTest','colorWrite','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','premultipliedAlpha','dithering','toneMapped','wireframe','wireframeLinewidth'])if(key in source)material[key]=source[key];
 if(source.normalScale&&material.normalScale)material.normalScale.copy(source.normalScale);
 material.name=source.name;material.userData={...source.userData};
 const roughness=Number.isFinite(source.roughness)?source.roughness:.7;
 material.roughness=Math.max(G43_KNIGHT_FINISH.roughnessMin,Math.min(G43_KNIGHT_FINISH.roughnessMax,roughness*G43_KNIGHT_FINISH.roughnessScale));
 const metalness=Number.isFinite(source.metalness)?source.metalness:0;
 material.metalness=Math.max(metalness,G43_KNIGHT_FINISH.minimumMetalness);
 material.clearcoat=metalness>=.35?G43_KNIGHT_FINISH.metalClearcoat:G43_KNIGHT_FINISH.nonMetalClearcoat;
 material.clearcoatRoughness=G43_KNIGHT_FINISH.clearcoatRoughness;material.envMapIntensity=G43_KNIGHT_FINISH.environmentIntensity;
 if(material.color)material.color.multiplyScalar(G43_KNIGHT_FINISH.colorLift);
 if(metalness<.35){material.sheen=G43_KNIGHT_FINISH.fabricSheen;material.sheenColor?.set(0x9eafc3);material.sheenRoughness=.72;}
 material.needsUpdate=true;return material;
}
