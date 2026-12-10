import test from 'node:test';
import assert from 'node:assert/strict';
import {floorPanelRequested,createFloorSurfaceHost} from './floor-surface-host.mjs';
const fixture=()=>({floor:{geometry:{parameters:{width:800,height:640},attributes:{position:{count:4},uv:{count:4,itemSize:2,getX:()=>.5,getY:()=>.5}}},material:{color:{},roughness:.95}},grid:{visible:true}});
test('panel floor requires explicit G08 practice, not normal persistent or unrelated URL',()=>{for(const [q,g,v] of [['practice=1&floorSurface=panels',true,true],['practice=1&floorSurface=panels&benchmark=1',true,true],['floorSurface=panels',true,false],['practice=1&floorSurface=panels',false,false],['practice=1',true,false]])assert.equal(floorPanelRequested(new URLSearchParams(q),g),v);});
test('borrow three maps, preserve tint and ground geometry, hide only grid and dispose once',()=>{
 const {floor,grid}=fixture(),color=floor.material.color,geometry=floor.geometry,params={map:{},normalMap:{},roughnessMap:{},normalScale:{x:.32,y:.32}};let n=0,disposed=0;
 const h=createFloorSurfaceHost({requested:true,floor,grid,factory:(_,w,height)=>{assert.equal(w,800);assert.equal(height,640);n++;return {materialParams:()=>params,textureCount:3,baseLevelBytes:786432,dispose:()=>disposed++};}});
 assert.equal(n,1);assert.equal(floor.geometry,geometry);assert.equal(floor.material.color,color);assert.equal(floor.material.roughness,.95);assert.equal(grid.visible,false);
 assert.deepEqual(h.snapshot({info:{memory:{textures:3}}}),{mode:'panels',mapped:true,textureCount:3,baseLevelBytes:786432,gridVisible:false,rendererTextures:3});h.dispose();h.dispose();assert.equal(disposed,1);assert.equal(h.snapshot().textureCount,0);
});
test('disabled, missing module, invalid UV or size leave original grid/material untouched',()=>{
 for(const mode of ['off','missing','uv','size']){const {floor,grid}=fixture();let n=0;if(mode==='uv')delete floor.geometry.attributes.uv;if(mode==='size')floor.geometry.parameters.width=100;
 const h=createFloorSurfaceHost({requested:mode!=='off',factory:mode==='missing'?undefined:()=>{n++;},floor,grid});
 assert.equal(h.mode,'grid');assert.equal(h.snapshot().mapped,false);assert.equal(grid.visible,true);assert.equal(floor.material.map,undefined);assert.equal(n,0);h.dispose();}
});
