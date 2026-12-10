import {validTorsoUV} from './skin-texture-host.mjs';
// C supplies regional surface recipes; D borrows existing maps, never owns them.
export function createRegionalSurfaceHost({THREE,factory,borrowed,unit,enabled=true,profiling=false}){
 const source=enabled&&borrowed&&validTorsoUV(unit)&&typeof factory==='function'?factory(THREE,borrowed):null;
 const maps=source?borrowed.materialParams():null,recipes=new Map(),tags=new WeakMap(),uvCache=new WeakMap();
 function params(tag){if(!source)return {};if(!recipes.has(tag))recipes.set(tag,source(tag));return recipes.get(tag);}
 return {enabled:!!source,params:source?params:null,
  track(material,tag){if(profiling&&material&&typeof material==='object')tags.set(material,tag);return material;},
  snapshot(body){
   const rows=new Map();
   body?.traverseVisible(node=>{
    const m=node.material,tag=tags.get(m);if(!node.isMesh||!tag||['skin','pupil','mouth'].includes(tag))return;
    const expected=params(tag),g=node.geometry;if(!g)return;
    if(!uvCache.has(g))uvCache.set(g,validTorsoUV(g));
    const mapped=!!(maps&&m.map===maps.map&&m.normalMap===maps.normalMap&&m.roughnessMap===maps.roughnessMap);
    const normal=[m.normalScale?.x??null,m.normalScale?.y??null],want=[expected?.normalScale?.x??null,expected?.normalScale?.y??null];
    const row={tag,uv:uvCache.get(g),mapped,expectedMapped:!!expected?.map,normal,expectedNormal:want};
    const key=JSON.stringify(row);if(!rows.has(key))rows.set(key,{...row,count:0});rows.get(key).count++;
   });
   return {enabled:!!source,regions:[...rows.values()].sort((a,b)=>a.tag.localeCompare(b.tag))};
  }};
}
