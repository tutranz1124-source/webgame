import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureVisibility} from './spatial-visibility.mjs';
function harness(enabled=true) {
  const calls=[]; let valid=true;
  class Matrix4 { multiplyMatrices(a,b){calls.push(['multiply',a,b]);return this;} }
  class Frustum {
    setFromProjectionMatrix(m){calls.push(['frustum',m]);this.planes=[{constant:valid?0:NaN,normal:{x:1,y:0,z:0}}];}
    intersectsSphere(s){calls.push(['sphere',s.center.x,s.center.y,s.center.z,s.radius]);return s.center.x+s.radius>=0;}
  }
  class Sphere {center={set(x,y,z){Object.assign(this,{x,y,z});}};}
  const camera={projectionMatrix:{p:1},matrixWorldInverse:{i:1},updateMatrixWorld(){calls.push(['camera']);}};
  const visibility=createCreatureVisibility({THREE:{Matrix4,Frustum,Sphere},enabled});
  return {visibility,camera,calls,invalidate(){valid=false;}};
}
test('disabled and not-yet-initialized gates fail open',()=>{
  const a=harness(false);a.visibility.updateCamera(a.camera);assert.equal(a.visibility.shouldPose('enemy',-999,0),true);assert.equal(a.calls.length,0);
  const b=harness();assert.equal(b.visibility.shouldPose('enemy',-999,0),true);
});
test('updates camera world transform before extracting frustum',()=>{
  const h=harness();h.visibility.updateCamera(h.camera);assert.deepEqual(h.calls.map(c=>c[0]),['camera','multiply','frustum']);assert.deepEqual(h.calls[1].slice(1),[h.camera.projectionMatrix,h.camera.matrixWorldInverse]);
});
test('conservative bounds keep tangent and larger elite rigs',()=>{
  const h=harness();h.visibility.updateCamera(h.camera);assert.equal(h.visibility.shouldPose('enemy',-160,12),true);assert.equal(h.visibility.shouldPose('enemy',-161,12),false);assert.equal(h.visibility.shouldPose('reject',-161,12),true);assert.deepEqual(h.calls.at(-1),['sphere',-161,30,12,220]);
});
test('unknown topology or invalid coordinates stay visible',()=>{
  const h=harness();h.visibility.updateCamera(h.camera);assert.equal(h.visibility.shouldPose('future-boss',-999,0),true);assert.equal(h.visibility.shouldPose('enemy',NaN,0),true);assert.equal(h.visibility.shouldPose('enemy',0,Infinity),true);
});
test('invalid camera disables culling until next valid camera',()=>{
  const h=harness();h.visibility.updateCamera(h.camera);assert.equal(h.visibility.shouldPose('enemy',-999,0),false);h.invalidate();h.visibility.updateCamera(h.camera);assert.equal(h.visibility.shouldPose('enemy',-999,0),true);
});
test('skip resets planted feet but does not hide independent warning; stale consumed once',()=>{
  const h=harness(),actor={root:{visible:true},warning:{root:{visible:true}},feet:{old:true},gait:{phase:1}};
  h.visibility.skip(actor);h.visibility.skip(actor);assert.equal(actor.root.visible,false);assert.equal(actor.warning.root.visible,true);assert.equal(actor.feet,null);assert.deepEqual(actor.gait,{phase:1});assert.equal(h.visibility.consumeStale(actor),true);assert.equal(h.visibility.consumeStale(actor),false);
});
test('sphere filter preserves edge tangency with two-unit margin and actual height',()=>{
  const h=harness();h.visibility.updateCamera(h.camera);
  assert.equal(h.visibility.shouldRenderSphere(-9,12,35,7),true);
  assert.equal(h.visibility.shouldRenderSphere(-9.01,12,35,7),false);
  assert.deepEqual(h.calls.at(-1),['sphere',-9.01,12,35,9]);
});
test('sphere filter fails open when disabled, uninitialized or invalid',()=>{
  const d=harness(false);d.visibility.updateCamera(d.camera);assert.equal(d.visibility.shouldRenderSphere(-999,12,0,7),true);
  const h=harness();assert.equal(h.visibility.shouldRenderSphere(-999,12,0,7),true);h.visibility.updateCamera(h.camera);
  for(const args of [[NaN,12,0,7],[0,Infinity,0,7],[0,12,NaN,7],[-999,12,0,-1],[-999,12,0,Infinity]])assert.equal(h.visibility.shouldRenderSphere(...args),true);
  h.invalidate();h.visibility.updateCamera(h.camera);assert.equal(h.visibility.shouldRenderSphere(-999,12,0,7),true);
});
