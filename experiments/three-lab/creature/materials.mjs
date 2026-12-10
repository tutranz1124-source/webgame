// Shared opaque organic materials; no per-creature lights or material mutation.
const SKINS = Object.freeze({player:0x687d5d,enemy:0x73766b,biter:0x94664e,intern:0x648a91,reject:0x876277});
const SKIN_ROUGHNESS = Object.freeze({player:.43,enemy:.55,biter:.48,intern:.37,reject:.51});
const RECIPES = Object.freeze({
  gland:[0x9bbd67,.31,0x4e7028,.025,.12],
  bubble:[0x71c4ac,.24,0x286d55,.035,.18],
  acid:[0xa2c54c,.33,0x638528,.05,.32],
  toxic:[0xa67cba,.39,0x714387,.035,.24],
  adaptive:[0xc4a477,.38,0,0,0],
  charged:[0x5ba5a4,.25,0x49c6d6,.12,.65],
  electric:[0x93d8e9,.28,0x78d8f0,.18,.75],
  ivory:[0xe4e2bd,.36,0,0,0],
  pupil:[0x191d20,.25,0,0,0],
  mouth:[0x34212c,.52,0,0,0],
  plate:[0x85916b,.65,0,0,0]
});
export const MATERIAL_TAGS = Object.freeze(['skin',...Object.keys(RECIPES)]);
export const CREATURE_KINDS = Object.freeze(Object.keys(SKINS));
// A bank is bound to one supplied art palette for its entire lifetime.
// No skin ID, unlock, price, persistence or gameplay meaning is assigned here.
export function normalizePlayerSkinColor(value){return Number.isInteger(value)&&value>=0&&value<=0xffffff?value:SKINS.player;}
const clamp = n=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
function mix(a,b,t) {
  let out=0;
  for(const shift of [0,8,16]) out|=Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift;
  return out;
}

// Discrete variants bound cache cardinality. Reduced motion keeps static glow.
// Hit takes precedence; caller supplies the existing simulation-derived hit cue.
export function organicMaterialSpec(kind,tag,{charge=0,hit=0,reduced=false}={},playerSkinColor=SKINS.player) {
  if (!Object.hasOwn(SKINS,kind)) throw new RangeError('Unknown creature kind');
  if (!MATERIAL_TAGS.includes(tag)) throw new RangeError('Unknown material tag');
  const skin=tag==='skin', [base,roughness,emissive,idle,boost]=skin?[kind==='player'?normalizePlayerSkinColor(playerSkinColor):SKINS[kind],SKIN_ROUGHNESS[kind],0,0,0]:RECIPES[tag];
  const flash=clamp(hit)>.22, tier=flash||reduced||!boost?0:Math.round(clamp(charge)*3);
  const params={color:flash?mix(base,0xffe1b9,.55):base,roughness,metalness:0,emissive,emissiveIntensity:idle+boost*tier/3};
  return {key:(skin?kind==='player'&&base!==SKINS.player?kind+'-'+base.toString(16):kind:'shared')+':'+tag+':'+(flash?'hit':tier),params};
}

// Inject THREE.MeshStandardMaterial from the installed renderer. Every material
// is bank-owned; consumers must not mutate or dispose the returned instances.
export function createOrganicMaterialBank(MeshStandardMaterial,{playerSkinColor,organSurfaceParams=null}={}) {
  if(typeof MeshStandardMaterial!=='function') throw new TypeError('Material constructor required');
  const color=normalizePlayerSkinColor(playerSkinColor),cache=new Map(); let disposed=false;
  return Object.freeze({
    get(kind,tag,cues) {
      if(disposed) throw new Error('Material bank disposed');
      const {key,params}=organicMaterialSpec(kind,tag,cues,color);
      if(!cache.has(key)){
        const surface=tag==='skin'||tag==='pupil'||tag==='mouth'||!organSurfaceParams?null:organSurfaceParams(tag);
        const extension=surface?.map?{map:surface.map,normalMap:surface.normalMap,roughnessMap:surface.roughnessMap,normalScale:surface.normalScale}:{};
        cache.set(key,new MeshStandardMaterial({...params,...extension}));
      }
      return cache.get(key);
    },
    get size(){return cache.size;},
    dispose(){
      if(disposed)return;
      disposed=true;
      for(const material of cache.values())material.dispose();
      cache.clear();
    }
  });
}
