// Deterministic screenshot cases; actual captures require a working browser renderer.
const cases=[
 ['player-base',0],['spit-5',.75],['slappy-5',.75],['bubble-5',.75],['wiring-5',.75],
 ['shock-1',1],['shock-5',1],['slobber-1',1],['slobber-5',1],['acid-1',1],['acid-3',1],['acid-5',1],
 ['dual-fusion',1],['fusion-morph',.8],['acid-morph',.8],['acid-wiring-slappy',1],['rank-growth',.75],
 ['defeat',2],['victory',2],['enemy-idle',1],['biter-charge',1],['intern-windup',1],['reject-windup',1],
 ['gloop-parent',1],['gloop-child',1],['gloop-child-emergence',.2],['gloop-child-emergence',.6],
 ['professor-tier-2',1],['professor-tier-3',1],['professor-reactor',1],['professor-inspection',1],
 ['containment-overseer',1],['panic-button-windup',1]
];
export function captureMatrix(){
 return cases.flatMap(([fixture,time])=>[false,true].map(reduced=>({id:fixture+'-'+time+'-'+(reduced?'reduced':'normal'),fixture,time,reduced,actors:1,accents:true,lod:false,angle:30,distance:fixture.includes('reactor')||fixture.includes('inspection')?340:200})));
}
export function captureQuery(config){
 return new URLSearchParams({fixture:config.fixture,t:String(config.time),reduced:config.reduced?'1':'0',actors:String(config.actors),accents:config.accents?'1':'0',lod:config.lod?'1':'0',angle:String(config.angle),distance:String(config.distance)}).toString();
}
export function parseCaptureQuery(search,fixtures){
 const p=new URLSearchParams(search);
 const num=(key,fallback,min,max)=>{const raw=p.get(key);if(raw===null||raw.trim()==='')return fallback;const n=Number(raw);return Number.isFinite(n)&&n>=min&&n<=max?n:fallback;};
 const actors=num('actors',1,1,36);
 return {fixture:fixtures.some(f=>f.id===p.get('fixture'))?p.get('fixture'):fixtures[0].id,time:num('t',0,0,3),actors:[1,12,24,36].includes(actors)?actors:1,reduced:p.get('reduced')==='1',accents:p.get('accents')!=='0',lod:p.get('lod')==='1',angle:num('angle',30,-180,180),distance:num('distance',160,95,850)};
}
