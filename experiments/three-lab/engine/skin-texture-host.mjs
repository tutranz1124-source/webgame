// Shared torso-only PBR resources. A quality tier is fixed for the renderer
// lifetime so cached material variants and pooled actors never retain old maps.
export function skinTextureSize(params,g08){
 if(!g08||params.get('practice')!=='1')return 0;
 const value=params.get('skinTexture');
 return value==='256'?256:value==='512'?512:0;
}
export function validTorsoUV(geometry){
 const p=geometry?.attributes?.position,uv=geometry?.attributes?.uv;
 if(!p||!uv||uv.itemSize!==2||uv.count!==p.count||p.count<3)return false;
 for(let i=0;i<uv.count;i++){const x=uv.getX(i),y=uv.getY(i);if(!Number.isFinite(x)||!Number.isFinite(y)||x<-.05||x>1.05||y<-.05||y>1.05)return false;}
 return true;
}
export function createSkinTextureHost({THREE,size,factory,geometries}){
 const enabled=(size===256||size===512)&&typeof factory==='function'&&Array.isArray(geometries)&&geometries.length>0&&geometries.every(validTorsoUV);
 const bank=enabled?factory(THREE,size):null,maps=bank?.materialParams();let disposed=false;
 const materials=new Set();
 return {supported:typeof factory==='function',size:bank?.size??0,
  // Borrow maps without exposing the bank's disposal authority. Borrower must be disposed first.
  borrowMaps(){return bank&&!disposed?Object.freeze({materialParams:()=>({...maps})}):null;},
  apply(material){if(!bank||disposed)return material;Object.assign(material,maps);material.normalScale.set(.45,.45);material.needsUpdate=true;materials.add(material);return material;},
  snapshot(material,geometry,renderer){const mapped=!!(bank&&!disposed&&material?.map===maps.map&&material?.normalMap===maps.normalMap&&material?.roughnessMap===maps.roughnessMap&&geometry?.attributes?.uv?.count===geometry?.attributes?.position?.count);
   return {size:bank?.size??0,textureCount:disposed?0:bank?.textureCount??0,baseLevelBytes:disposed?0:bank?.baseLevelBytes??0,baseMaterials:materials.size,mapped,rendererTextures:renderer?.info?.memory?.textures??null};
  },
  dispose(){if(disposed)return;disposed=true;materials.clear();bank?.dispose();}
 };
}
