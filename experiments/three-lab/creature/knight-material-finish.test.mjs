import test from "node:test";
import assert from "node:assert/strict";
import {resolveKnightMaterialFinish} from "./knight-material-finish.mjs";

test("forged metals gain controlled reflectivity without losing the source palette",()=>{
  const finish=resolveKnightMaterialFinish("Iron Armor",{metalness:.1,roughness:.9});
  assert.deepEqual(finish,{family:"metal",colorMultiplier:.84,metalness:.62,roughness:.46,envMapIntensity:1.25});
});

test("leather, cloth, skin and wood remain differentiated non-metal surfaces",()=>{
  const leather=resolveKnightMaterialFinish("Leather Strap",{metalness:.7,roughness:.4});
  const cloth=resolveKnightMaterialFinish("Cape Fabric",{metalness:.4,roughness:.5});
  const skin=resolveKnightMaterialFinish("Skin",{metalness:.5,roughness:.9});
  const wood=resolveKnightMaterialFinish("Oak Handle",{metalness:.5,roughness:.3});
  assert.equal(leather.family,"leather");
  assert.equal(leather.metalness,.08);
  assert.equal(leather.roughness,.72);
  assert.equal(cloth.family,"cloth");
  assert.equal(cloth.metalness,.03);
  assert.equal(cloth.roughness,.82);
  assert.equal(skin.family,"skin");
  assert.equal(skin.metalness,.04);
  assert.equal(skin.roughness,.72);
  assert.equal(wood.family,"wood");
  assert.equal(wood.metalness,.1);
  assert.equal(wood.roughness,.56);
});

test("unnamed materials preserve bounded source values and infer obvious metalness",()=>{
  assert.deepEqual(resolveKnightMaterialFinish("Material.001",{metalness:.7,roughness:.5}),{
    family:"metal",colorMultiplier:.84,metalness:.7,roughness:.36,envMapIntensity:1.25
  });
  assert.deepEqual(resolveKnightMaterialFinish("Material.002",{metalness:NaN,roughness:NaN}),{
    family:"base",colorMultiplier:.86,metalness:0,roughness:.58,envMapIntensity:1.05
  });
  const finish=resolveKnightMaterialFinish("Generic",{metalness:.4,roughness:-2});
  assert.equal(finish.family,"base");
  assert.equal(finish.metalness,.4);
  assert.equal(finish.roughness,.38);
});

test("finish records are immutable and deterministic",()=>{
  const first=resolveKnightMaterialFinish("Steel", {metalness:.4,roughness:.4});
  const second=resolveKnightMaterialFinish("Steel", {metalness:.4,roughness:.4});
  assert.deepEqual(first,second);
  assert.equal(Object.isFrozen(first),true);
});
