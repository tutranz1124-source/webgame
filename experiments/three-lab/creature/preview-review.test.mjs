import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeReviewState,parseReviewState,reviewQuery,reviewCaptureName,reviewSkinOptions} from './preview-review.mjs';
const fixtures=['player-base','g08-professor-form-3','g08-specialization-forked-tendril'],themes=['laboratory','containment','goo-drain','fungal-funhouse'];
const parse=q=>parseReviewState(new URLSearchParams(q),fixtures,themes);
test('review defaults retain current preview and invalid input safely falls back',()=>{const a=parse('');assert.deepEqual(a,{fixture:'player-base',biome:'laboratory',depth:'layered',quality:'low',texture:'off',floor:'grid',pool:'off',skin:'687d5d',bands:0,mottle:0,time:0,angle:30,distance:160,count:1,reduced:false,accents:true,lod:false});assert.deepEqual(parse('?fixture=constructor&biome=__proto__&depth=invalid&quality=ultra&texture=1024&floor=invalid&time=Infinity&angle=NaN&distance=0&count=999&reduced=maybe&accents=2&lod=1.0'),a);assert.equal(parse('?count=24').distance,820);assert.equal(parse('?angle=&time=&distance=').angle,30);assert.throws(()=>normalizeReviewState({},[],themes));});
test('exact canonical review link round trips every supported view and quality combination',()=>{let count=0;for(const fixture of fixtures)for(const biome of themes)for(const depth of ['baseline','layered'])for(const quality of ['low','high'])for(const texture of ['off','256','512'])for(const floor of ['grid','panels'])for(const angle of [-180,-90,0,30,90,180])for(const n of [1,12,24,36])for(const reduced of [false,true]){const a=normalizeReviewState({fixture,biome,depth,quality,texture,floor,angle,count:n,time:1/60,distance:n===1?160:820,reduced,accents:!reduced,lod:reduced},fixtures,themes),b=parse(reviewQuery(a));assert.deepEqual(b,a);assert.equal(reviewQuery(b),reviewQuery(a));count++;}assert.equal(count,13824);});
test('capture name identifies camera, crowd, biome, time and flags without stale mutable state',()=>{const a=parse('?fixture=g08-professor-form-3&biome=containment&time=2.2&angle=90&distance=160&count=1&depth=layered&quality=high&reduced=1&accents=0&lod=1');assert.equal(reviewCaptureName(a),'g08-professor-form-3-containment-layered-high-t2.200000-a90-d160-n1-r1-acc0-lod1.png');for(const patch of [{angle:180},{count:12},{time:2.3},{depth:'baseline'},{quality:'low'},{texture:'256'},{reduced:false},{accents:true},{lod:false},{distance:820},{biome:'laboratory'}])assert.notEqual(reviewCaptureName(a),reviewCaptureName({...a,...patch}));});

test('camera values snap to the integer range controls for canonical state',()=>{const a=parse('?angle=30.4&distance=160.8&time=0.123456789');assert.equal(a.angle,30);assert.equal(a.distance,161);assert.equal(a.time,.123456789);assert.deepEqual(parse(reviewQuery(a)),a);});

test('quality is independently selectable and older links retain low preview quality',()=>{for(const depth of ['baseline','layered']){assert.equal(parse('?depth='+depth).quality,'low');const high=parse('?depth='+depth+'&quality=high');assert.equal(high.quality,'high');assert.equal(high.depth,depth);assert.deepEqual(parse(reviewQuery(high)),high);}});

test('texture tier is explicit, old links and off capture names remain compatible',()=>{const a=parse('');assert.equal(a.texture,'off');assert.equal(parse('?texture=512').texture,'512');assert.equal(parse('?texture=1024').texture,'off');assert.ok(reviewCaptureName(parse('?texture=512')).includes('-tex512-'));assert.ok(!reviewCaptureName(a).includes('-texoff-'));});

test('floor surface is independently reproducible without changing legacy capture names',()=>{const a=parse(''),b=parse('?floor=panels');assert.equal(a.floor,'grid');assert.equal(b.floor,'panels');assert.deepEqual(parse(reviewQuery(b)),b);assert.ok(reviewCaptureName(b).includes('-floor-panels-'));assert.ok(!reviewCaptureName(a).includes('floor-'));});

test('acid pool art reference is explicit and reproducible; legacy URLs stay off',()=>{for(const value of ['off','64','112','128','144']){const a=parse('?pool='+value);assert.equal(a.pool,value);assert.deepEqual(parse(reviewQuery(a)),a);assert.equal(reviewCaptureName(a).includes('-pool'+value+'-'),value!=='off');}for(const bad of ['1000','NaN','constructor','0'])assert.equal(parse('?pool='+bad).pool,'off');});

test('art palette and pigment controls canonicalize only six-digit RGB and integer percentages',()=>{
 const a=parse('?skin=A4B9D0&bands=37.6&mottle=80.4');
 assert.equal(a.skin,'a4b9d0');assert.equal(a.bands,38);assert.equal(a.mottle,80);assert.deepEqual(parse(reviewQuery(a)),a);
 assert.deepEqual(reviewSkinOptions(a),{playerSkinColor:0xa4b9d0,playerSkinPattern:{bands:.38,mottle:.8}});
 assert.ok(reviewCaptureName(a).includes('-skina4b9d0-bands38-mottle80-'));
 for(const input of ['#ffffff','fff','0xffffff','__proto__','ffffff%20','00000000'])assert.equal(parse('?skin='+encodeURIComponent(input)).skin,'687d5d');
 for(const input of ['-1','101','Infinity','NaN','']){const b=parse('?bands='+input+'&mottle='+input);assert.equal(b.bands,0);assert.equal(b.mottle,0);}
 assert.equal(parse('?skin=000000').skin,'000000');assert.equal(parse('?skin=FFFFFF').skin,'ffffff');
 const d=parse('');assert.deepEqual(reviewSkinOptions(d),{playerSkinColor:0x687d5d,playerSkinPattern:{bands:0,mottle:0}});
 for(const name of ['-skin','-bands','-mottle'])assert.ok(!reviewCaptureName(d).includes(name));
});
test('skin reference round trips with all texture tiers, representative pigments and colors',()=>{
 let count=0;for(const skin of ['687d5d','000000','ffffff','9859b8','23678a'])for(const bands of [0,25,50,100])for(const mottle of [0,25,50,100])for(const texture of ['off','256','512']){
  const a=normalizeReviewState({skin,bands,mottle,texture},fixtures,themes);assert.deepEqual(parse(reviewQuery(a)),a);count++;
 }assert.equal(count,240);
});
