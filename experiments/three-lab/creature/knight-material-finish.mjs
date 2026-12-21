// Pure material response policy for the pinned KayKit Knight.
// Keep source maps intact; only tune the cloned per-lease material response.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const finite=(value,fallback)=>Number.isFinite(value)?value:fallback;

export function resolveKnightMaterialFinish(name,source={}) {
  const label=String(name??"").toLowerCase().replace(/[^a-z0-9]+/g," ");
  const sourceMetalness=clamp(finite(source.metalness,0),0,1);
  const sourceRoughness=clamp(finite(source.roughness,.58),0,1);
  let family=null;

  if(/\b(metal|iron|steel|steelplate|breastplate|armor|armour|plate|blade|shield|bronze|brass|silver|gold|chain|chainmail|mail|maille|gauntlet|pauldron|pauldrons|cuirass|cuisses|poleyn|bevor|fauld|besagew|rondel|couter|rerebrace|vamplate|sallet|barbute|plackart|brigandine|lamellar|scale|spangenhelm|bascinet|burgonet|morion|armet|closehelm|kettlehelm|cabasset|chapel|cerveliere|pigfaced|barbut|arbut|salade|helm|greave|greaves|vambrace|vambraces|bracer|visor|crest|gorget|tasset|sabaton|rivet|pommel|guard|fuller|buckler|hilt)\b/.test(label)) family="metal";
  else if(/\b(leather|hide|strap|belt)\b/.test(label)) family="leather";
  else if(/\b(cloth|fabric|linen|cape|tunic|hood)\b/.test(label)) family="cloth";
  else if(/\b(skin|flesh|face|body)\b/.test(label)) family="skin";
  else if(/\b(wood|oak|handle)\b/.test(label)) family="wood";
  else if(sourceMetalness>=.48) family="metal";
  else family="base";

  switch(family) {
    case "metal":
      return Object.freeze({
        family,colorMultiplier:.84,
        metalness:clamp(Math.max(.62,sourceMetalness),.62,.86),
        roughness:clamp(sourceRoughness*.72,.28,.46),
        envMapIntensity:1.25
      });
    case "leather":
      return Object.freeze({
        family,colorMultiplier:.90,
        metalness:Math.min(sourceMetalness,.08),
        roughness:clamp(Math.max(.72,sourceRoughness),.68,.90),
        envMapIntensity:.95
      });
    case "cloth":
      return Object.freeze({
        family,colorMultiplier:.92,
        metalness:Math.min(sourceMetalness,.03),
        roughness:clamp(Math.max(.82,sourceRoughness),.80,.96),
        envMapIntensity:.85
      });
    case "skin":
      return Object.freeze({
        family,colorMultiplier:.94,
        metalness:Math.min(sourceMetalness,.04),
        roughness:clamp(sourceRoughness,.48,.72),
        envMapIntensity:.95
      });
    case "wood":
      return Object.freeze({
        family,colorMultiplier:.90,
        metalness:Math.min(sourceMetalness,.10),
        roughness:clamp(sourceRoughness,.56,.82),
        envMapIntensity:.90
      });
    default:
      return Object.freeze({
        family,colorMultiplier:.86,
        metalness:clamp(sourceMetalness,0,.72),
        roughness:clamp(sourceRoughness,.38,.78),
        envMapIntensity:1.05
      });
  }
}
