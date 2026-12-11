// G14C21: original low-detail enemy silhouettes for focused combat.
// One merged mesh per ordinary enemy, vertex pigment only. Root-local Y-up,
// +Z facing, ground at y=0. Renderer owns scale, pose, hit/telegraph/death and pooling.
// Never use art bounds as a collider; bosses/unknown roles retain legacy art.
const part=(shape,center,scale,color,rz=0)=>Object.freeze({shape,center:Object.freeze(center),scale:Object.freeze(scale),color,rz});
const freeze=a=>Object.freeze(a);
export const FOCUSED_ENEMY_KINDS=freeze(['enemy','biter','intern','reject','swarm','armored','toxic','support']);
const eye=0xe6d9b0;
const profiles=Object.freeze({
 enemy:freeze([part('ico',[0,14,0],[11,14,10],0x737b72),part('box',[0,16,9],[6,3,2],eye)]),
 biter:freeze([part('ico',[0,12,-2],[12,12,11],0x98654f),part('box',[0,10,10],[15,7,10],0x69493c),part('box',[0,15,15],[8,2,1],eye)]),
 intern:freeze([part('oct',[0,17,0],[8,17,8],0x66878d),part('box',[0,19,6],[7,3,2],eye)]),
 reject:freeze([part('ico',[0,17,0],[17,17,13],0x80637d),part('box',[0,15,12],[11,4,3],eye),part('oct',[-13,20,0],[5,10,7],0x664d63),part('oct',[13,20,0],[5,10,7],0x664d63)]),
 swarm:freeze([part('ico',[0,8,-3],[8,8,14],0x9a895f),part('oct',[-8,8,0],[7,3,9],0x6e6248),part('oct',[8,8,0],[7,3,9],0x6e6248),part('box',[0,9,10],[4,2,3],eye)]),
 armored:freeze([part('box',[0,15,0],[30,30,25],0x7a8a8d),part('box',[0,18,-2],[35,13,22],0x4f626a),part('box',[0,15,13],[9,3,2],eye)]),
 toxic:freeze([part('ico',[0,14,0],[13,14,12],0x698752),part('ico',[0,26,-3],[9,8,8],0x91a65b),part('box',[0,13,11],[6,3,2],eye)]),
 support:freeze([part('oct',[0,14,0],[7,14,8],0x8c7598),part('oct',[0,28,0],[14,7,10],0xa18bb0),part('box',[0,22,6],[6,3,2],eye)])
});
export function focusedEnemyParts(kind){return Object.hasOwn(profiles,kind)?profiles[kind]:null;}
export function createFocusedEnemyGeometry(THREE,mergeGeometries,kind){
 const rows=focusedEnemyParts(kind);if(!rows)return null;
 const pieces=[];
 try{
  for(const p of rows){
   const raw=p.shape==='box'?new THREE.BoxGeometry(1,1,1):p.shape==='oct'?new THREE.OctahedronGeometry(1,0):new THREE.IcosahedronGeometry(1,1);
   let g=raw;
   if(raw.index){try{g=raw.toNonIndexed();}finally{raw.dispose();}}
   pieces.push(g);g.deleteAttribute('uv');
   g.scale(...p.scale);g.rotateZ(p.rz);g.translate(...p.center);g.computeVertexNormals();
   const pos=g.attributes.position,c=new THREE.Color(p.color),colors=new Float32Array(pos.count*3);
   for(let i=0;i<pos.count;i++){const shade=.80+.20*Math.max(0,Math.min(1,pos.getY(i)/36));colors.set([c.r*shade,c.g*shade,c.b*shade],i*3);}
   g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  }
  const result=mergeGeometries(pieces,false);if(!result)throw Error('Focused enemy merge failed');
  try{result.computeBoundingBox();result.computeBoundingSphere();return result;}catch(e){result.dispose();throw e;}
 }finally{for(const g of pieces)g.dispose();}
}
// One bank per renderer. Borrow resources only; caller owns mesh and visibility.
export function createFocusedEnemyBank({THREE,mergeGeometries}){
 const geometries=new Map();let material=null,disposed=false;
 return {get(kind){
  if(disposed)throw Error('Focused enemy bank disposed');if(!focusedEnemyParts(kind))return null;
  if(!geometries.has(kind)){
   const g=createFocusedEnemyGeometry(THREE,mergeGeometries,kind);
   try{if(!material)material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.86,flatShading:true});geometries.set(kind,g);}catch(e){g.dispose();throw e;}
  }
  const geometry=geometries.get(kind);
  return {geometry,material,triangles:geometry.attributes.position.count/3};
 },dispose(){if(disposed)return;disposed=true;for(const g of geometries.values())g.dispose();geometries.clear();material?.dispose();material=null;}};
}
