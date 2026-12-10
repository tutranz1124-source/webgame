import {validTorsoUV} from './skin-texture-host.mjs';
// Art-only ground. The arena dimensions, warning heights and collision remain core-owned.
export function floorPanelRequested(params,g08){return !!g08&&params.get('practice')==='1'&&params.get('floorSurface')==='panels';}
export function createFloorSurfaceHost({THREE,requested,factory,floor,grid}){
 const supported=typeof factory==='function',material=floor?.material,geometry=floor?.geometry;
 const width=geometry?.parameters?.width,height=geometry?.parameters?.height;
 const enabled=!!(requested&&supported&&material&&!Array.isArray(material)&&grid&&validTorsoUV(geometry)&&[width,height].every(v=>Number.isFinite(v)&&v>=160&&v<=100000));
 const bank=enabled?factory(THREE,width,height):null,maps=bank?.materialParams();let disposed=false;
 if(bank){Object.assign(material,maps);material.needsUpdate=true;grid.visible=false;}
 return {supported,mode:bank?'panels':'grid',
  snapshot(renderer){return {mode:bank?'panels':'grid',mapped:!!(bank&&!disposed&&material.map===maps.map&&material.normalMap===maps.normalMap&&material.roughnessMap===maps.roughnessMap),textureCount:disposed?0:bank?.textureCount??0,baseLevelBytes:disposed?0:bank?.baseLevelBytes??0,gridVisible:grid?.visible??null,rendererTextures:renderer?.info?.memory?.textures??null};},
  dispose(){if(disposed)return;disposed=true;bank?.dispose();}
 };
}
