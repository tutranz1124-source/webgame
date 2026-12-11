// Immutable preview enemy materials. Never use this bank for per-actor
// hit flash, mutation material changes or runtime status effects.
export const PREVIEW_PALETTE=Object.freeze({player:0x687d5d,enemy:0x73766b,biter:0x94664e,intern:0x648a91,reject:0x876277,professor:0x766989,swarm:0xa08b58,armored:0x87969b,toxic:0x749b50,support:0xa58bbc});
export const PREVIEW_COMMON_COLORS=Object.freeze({ivory:0xe4e2bd,pupil:0x191d20,mouth:0x34212c,gland:0x9bbd67,gut:0x71c4ac,acid:0xc5b85a,electric:0x93d8e9,scar:0x473739});
const kinds=Object.freeze(['enemy','biter','intern','reject']);
export function createPreviewStaticMaterialBank(THREE,skinTextures=null,limbTextures=false){
 const cache=new Map(),maps=skinTextures?.materialParams()??null,mappedLimbs=!!(maps&&limbTextures);let disposed=false;
 const get=(kind,role)=>{
  if(disposed)throw Error('Static preview material bank disposed');
  if(!kinds.includes(kind))throw new RangeError('Unsupported shared preview kind');
  if(!['skin','core','limb'].includes(role)&&!Object.hasOwn(PREVIEW_COMMON_COLORS,role))throw new RangeError('Unknown static preview material');
  if(role==='limb'&&!mappedLimbs)return get(kind,'skin');
  const common=Object.hasOwn(PREVIEW_COMMON_COLORS,role),key=common?role:kind+':'+role;
  if(!cache.has(key)){
   const color=common?PREVIEW_COMMON_COLORS[role]:PREVIEW_PALETTE[kind],p={color,roughness:.55};
   if(role==='core'){p.vertexColors=true;if(maps)Object.assign(p,maps,{normalScale:new THREE.Vector2(.45,.45)});}
   if(role==='limb')Object.assign(p,maps,{normalScale:new THREE.Vector2(.20,.20)});
   cache.set(key,new THREE.MeshStandardMaterial(p));
  }
  return cache.get(key);
 };
 return Object.freeze({get,matches(bank,limbs){return !disposed&&bank===skinTextures&&!!(bank&&limbs)===mappedLimbs;},get size(){return cache.size;},
  dispose(){if(disposed)return;disposed=true;for(const m of cache.values())m.dispose();cache.clear();}});
}
