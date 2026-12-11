// C22 reversible art adapter. D owns actor pool, critical-state classification,
// rigid batching, warning nodes and accepted pose order. No hit/collision authority.
// Call prepare BEFORE normal pose/visibility writes, apply AFTER those writes.
// Bank is renderer-owned and must outlive every adapter borrowing its resources.
export function createFocusedEnemyVisual({THREE,actor,bank,legacyRoots,protectedRoots=[]}){
 const {root,body,visualKind}=actor??{};
 if(!root||!body||body.parent!==root||typeof bank?.get!=='function'||!Array.isArray(legacyRoots)||!Array.isArray(protectedRoots)||!legacyRoots.includes(body)||new Set(legacyRoots).size!==legacyRoots.length||legacyRoots.some(n=>!n||n.parent!==root||n===actor.shadow||n===actor.warning?.root||protectedRoots.includes(n)))throw RangeError('Invalid focused enemy visual roots');
 const legacy=legacyRoots.slice(),matrix=new THREE.Matrix4();let mesh=null,saved=null,disposed=false;
 function prepare(){
  if(saved){for(const [node,visible] of saved)node.visible=visible;saved=null;}
  if(mesh)mesh.visible=false;
 }
 function apply({enabled=false,critical=true,batchSafe=false}={}){
  if(disposed)throw Error('Focused enemy visual disposed');prepare();
  if(enabled!==true||critical!==false||batchSafe!==true||!root.visible||!body.visible)return {mode:'legacy'};
  if(actor.visualKind!==visualKind||legacy.some(n=>n.parent!==root))return {mode:'legacy',reason:'changed-rig'};
  const art=bank.get(visualKind);if(!art)return {mode:'legacy',reason:'unsupported-kind'};
  // Copy existing body pose. Conservative AABB support prevents floor penetration;
  // only a small local vertical lift is allowed, otherwise leave the original rig.
  body.updateMatrix();const e=body.matrix.elements,b=art.geometry.boundingBox;
  if(!b||!e.every(Number.isFinite)||![b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].every(Number.isFinite))return {mode:'legacy',reason:'invalid-pose'};
  const bottom=e[13]+[e[1],e[5],e[9]].reduce((n,v,i)=>{const a=['x','y','z'][i];return n+v*(v>=0?b.min[a]:b.max[a]);},0);
  const lift=Math.max(0,-bottom);if(!Number.isFinite(lift)||lift>3)return {mode:'legacy',reason:'floor'};
  if(!mesh){mesh=new THREE.Mesh(art.geometry,art.material);mesh.name='focused-enemy-visual';mesh.matrixAutoUpdate=false;mesh.visible=false;root.add(mesh);}
  mesh.geometry=art.geometry;mesh.material=art.material;matrix.copy(body.matrix);matrix.elements[13]+=lift;mesh.matrix.copy(matrix);mesh.matrixWorldNeedsUpdate=true;
  saved=legacy.map(n=>[n,n.visible]);for(const [n] of saved)n.visible=false;mesh.visible=true;
  return {mode:'focused',triangles:art.triangles,localFloorLift:lift};
 }
 return {prepare,apply,reset:prepare,dispose(){if(disposed)return;prepare();disposed=true;if(mesh)root.remove(mesh);mesh=null;}};
}
