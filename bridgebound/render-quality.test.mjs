import test from 'node:test';
import assert from 'node:assert/strict';
import {renderPixelRatio,setProperty,setText,setAttributeValue} from './render-quality.mjs';
test('render quality is a bounded explicit resolution choice',()=>{
 for(const d of [.5,1,1.25,1.5,2,4]){assert.equal(renderPixelRatio('standard',d),Math.min(1.5,d));assert.equal(renderPixelRatio('light',d),Math.min(1,d));}
 for(const d of [0,-1,Infinity,NaN,undefined])assert.equal(renderPixelRatio('standard',d),1);
 assert.throws(()=>renderPixelRatio('unknown',2),RangeError);
});
test('unchanged DOM projections avoid redundant writes',()=>{
 let writes=0,value='old';const node={get textContent(){return value},set textContent(v){writes++;value=v}};
 assert.equal(setText(node,'new'),true);assert.equal(setText(node,'new'),false);assert.equal(writes,1);
 const x={disabled:false};assert.equal(setProperty(x,'disabled',true),true);assert.equal(setProperty(x,'disabled',true),false);
 const attr=new Map(),n={getAttribute:k=>attr.get(k)??null,setAttribute:(k,v)=>{writes++;attr.set(k,v)}};
 assert.equal(setAttributeValue(n,'aria-expanded',true),true);assert.equal(setAttributeValue(n,'aria-expanded','true'),false);assert.equal(writes,2);
});
