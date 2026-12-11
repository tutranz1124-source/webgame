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

// Player-only surface vocabulary; preserve the selected cosmetic palette,
// accepted hit/charge emission, and existing opaque rendering.
const HERO_ROUGHNESS=Object.freeze({skin:.50,gland:.36,bubble:.19,acid:.29,toxic:.46,adaptive:.47,charged:.34,electric:.31,ivory:.42,plate:.68});
const HORN_DETAIL_RANK=Object.freeze({'insulator':1,'conductor-rib':2,'root-collar':3,'conductor-rib-rear':4,'distal-collar':5});
// B7 supplies the full decorative vector, not fractional gameplay ranks.
// Keep all installed ornament geometry visible; only pigment matures.
export function hornDetailRevealStep(rank,id,cue,{reduced=false,quiet=false}={}){
 const threshold=Object.hasOwn(HORN_DETAIL_RANK,id)?HORN_DETAIL_RANK[id]:0;
 if(reduced||quiet||!threshold||!Number.isInteger(rank)||rank<threshold||rank>5||
    cue?.rank!==rank||cue.reveal?.rank!==rank||cue.reveal.active!==true)return 4;
 const w=cue.reveal.weights;
 if(!Array.isArray(w)||w.length!==5||w.some((v,i)=>!Number.isFinite(v)||v<0||v>1||(i>=rank&&v!==0)||(i>0&&v>w[i-1]+1e-8)))return 4;
 return Math.round(w[threshold-1]*4);
}
export function heroMaterialSpec(kind,tag,cues={},playerSkinColor=SKINS.player){
 const base=organicMaterialSpec(kind,tag,cues,playerSkinColor);
 if(kind!=='player'||!Object.hasOwn(HERO_ROUGHNESS,tag))return base;
 const flash=clamp(cues.hit)>.22;
 const ornament=['ivory','plate','charged'].includes(tag)&&!flash&&!cues.reduced&&
   Number.isInteger(cues.detailRevealStep)&&cues.detailRevealStep>=0&&cues.detailRevealStep<=4?cues.detailRevealStep:4;
 const color=ornament===4?base.params.color:mix(base.params.color,0x525c53,.20*(1-ornament/4));
 return {key:'hero:'+base.key+':'+ornament,params:{...base.params,color,roughness:HERO_ROUGHNESS[tag]}};
}

// Inject THREE.MeshStandardMaterial from the installed renderer. Every material
// is bank-owned; consumers must not mutate or dispose the returned instances.
export function createOrganicMaterialBank(MeshStandardMaterial,{playerSkinColor,organSurfaceParams=null,heroMaterials=false}={}) {
  if(typeof MeshStandardMaterial!=='function') throw new TypeError('Material constructor required');
  const color=normalizePlayerSkinColor(playerSkinColor),cache=new Map(); let disposed=false;
  return Object.freeze({
    get(kind,tag,cues) {
      if(disposed) throw new Error('Material bank disposed');
      const {key,params}=(heroMaterials===true?heroMaterialSpec:organicMaterialSpec)(kind,tag,cues,color);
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
