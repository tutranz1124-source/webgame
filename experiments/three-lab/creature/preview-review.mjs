// Reproducible art-only review state. No gameplay, persistence or wallet.
export const REVIEW_DEFAULTS=Object.freeze({time:0,angle:30,distance:160,count:1,depth:'layered',quality:'low',texture:'off',floor:'grid',pool:'off',skin:'687d5d',bands:0,mottle:0,reduced:false,accents:true,lod:false});
const numeric=(v,min,max,fallback)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:fallback;
const pick=(v,values,fallback)=>values.includes(v)?v:fallback;
const flag=(v,fallback)=>typeof v==='boolean'?v:fallback;
const skinHex=v=>typeof v==='string'&&/^[0-9a-fA-F]{6}$/.test(v)?v.toLowerCase():REVIEW_DEFAULTS.skin;
const pigment=v=>Math.round(numeric(v,0,100,0));
// Numeric art controls only; no catalog ID, entitlement, or saved preference.
export function reviewSkinOptions(state){
 return {playerSkinColor:Number.parseInt(skinHex(state?.skin),16),playerSkinPattern:{bands:pigment(state?.bands)/100,mottle:pigment(state?.mottle)/100}};
}
const COUNTS=Object.freeze([1,12,24,36]);
export function normalizeReviewState(raw={},fixtureIds,themeIds){
 if(!fixtureIds?.length||!themeIds?.length)throw new RangeError('Empty review catalog');
 const d=REVIEW_DEFAULTS,count=pick(raw.count,COUNTS,d.count);
 return Object.freeze({fixture:pick(raw.fixture,fixtureIds,fixtureIds[0]),biome:pick(raw.biome,themeIds,themeIds[0]),
  depth:pick(raw.depth,['baseline','layered'],d.depth),quality:pick(raw.quality,['low','high'],d.quality),texture:pick(raw.texture,['off','256','512'],d.texture),floor:pick(raw.floor,['grid','panels'],d.floor),pool:pick(raw.pool,['off','64','112','128','144'],d.pool),skin:skinHex(raw.skin),bands:pigment(raw.bands),mottle:pigment(raw.mottle),time:numeric(raw.time,0,3,d.time),
  angle:Math.round(numeric(raw.angle,-180,180,d.angle)),distance:Math.round(numeric(raw.distance,95,850,count===1?d.distance:820)),count,
  reduced:flag(raw.reduced,d.reduced),accents:flag(raw.accents,d.accents),lod:flag(raw.lod,d.lod)});
}
export function parseReviewState(params,fixtureIds,themeIds){
 const str=k=>params.get(k),num=k=>{const v=str(k);return typeof v==='string'&&v.trim()!==''?Number(v):undefined;};
 const bool=k=>str(k)==='1'?true:str(k)==='0'?false:undefined;
 return normalizeReviewState({fixture:str('fixture'),biome:str('biome'),depth:str('depth'),quality:str('quality'),texture:str('texture'),floor:str('floor'),pool:str('pool'),skin:str('skin'),bands:num('bands'),mottle:num('mottle'),time:num('time'),angle:num('angle'),distance:num('distance'),count:num('count'),reduced:bool('reduced'),accents:bool('accents'),lod:bool('lod')},fixtureIds,themeIds);
}
export function reviewQuery(state){
 return '?'+['fixture','biome','depth','quality','texture','floor','pool','skin','bands','mottle','time','angle','distance','count','reduced','accents','lod'].map(k=>encodeURIComponent(k)+'='+encodeURIComponent(typeof state[k]==='boolean'?Number(state[k]):state[k])).join('&');
}
// Snapshot state at capture request, not when asynchronous toBlob completes.
export function reviewCaptureName(state){
 const safe=v=>String(v).replace(/[^a-zA-Z0-9_-]/g,'_');
 return [safe(state.fixture),safe(state.biome),state.depth,state.quality,...(state.texture==='off'?[]:['tex'+state.texture]),...(state.floor==='panels'?['floor-panels']:[]),...(state.pool==='off'?[]:['pool'+state.pool]),...(state.skin!==REVIEW_DEFAULTS.skin?['skin'+state.skin]:[]),...(state.bands?['bands'+state.bands]:[]),...(state.mottle?['mottle'+state.mottle]:[]),'t'+state.time.toFixed(6),'a'+state.angle,'d'+state.distance,'n'+state.count,'r'+Number(state.reduced),'acc'+Number(state.accents),'lod'+Number(state.lod)].join('-')+'.png';
}
