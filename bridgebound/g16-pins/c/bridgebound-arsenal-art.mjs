// C-owned isolated art prototypes. No core or animation imports, damage or runtime selection.
// Local axes: +Y weapon length, +Z ornament front. Preview layout is not a solved grip pose.
import {createWarGauntletGeometry,createBridgeboundEquipmentMaterial} from './bridgebound-warrior-art.mjs';
export const ARSENAL_ART_IDS=Object.freeze(['warGauntlets','dualBlades','claws','warhammer','chainWhip','spear']);
const grip=(hand,point)=>Object.freeze({hand,point:Object.freeze(point)});
const pair=Object.freeze([grip('left',[0,0,0]),grip('right',[0,0,0])]);
export const ARSENAL_ART_GRIPS=Object.freeze({
 warGauntlets:pair,dualBlades:pair,claws:pair,
 warhammer:Object.freeze([grip('right',[0,0,0]),grip('left',[0,9,0])]),
 chainWhip:Object.freeze([grip('right',[0,0,0])]),
 spear:Object.freeze([grip('right',[0,0,0]),grip('left',[0,14,0])])
});
export function createArsenalArt(THREE,mergeGeometries,id,{hammerProfile='classic'}={}){
 if(!['classic','longHaft','broadHead'].includes(hammerProfile)||id!=='warhammer'&&hammerProfile!=='classic')throw RangeError('Invalid hammer art profile');
 if(!ARSENAL_ART_IDS.includes(id))throw new RangeError('Unknown arsenal art');
 const root=new THREE.Group(),parts=[],resources=new Set();let disposed=false,chain=null;
 root.name='arsenal-preview-'+id;
 const own=x=>(resources.add(x),x);
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.clear();for(const p of parts)p.clear();for(const x of resources)x.dispose();resources.clear();}
 try{
 const steel=own(new THREE.MeshStandardMaterial({color:0x8897aa,metalness:.82,roughness:.26})),edge=own(new THREE.MeshStandardMaterial({color:0xc6dce6,metalness:.72,roughness:.22})),bronze=own(new THREE.MeshStandardMaterial({color:0xc38a48,metalness:.7,roughness:.38})),wrap=own(new THREE.MeshStandardMaterial({color:0x30272e,roughness:.86})),dark=own(new THREE.MeshStandardMaterial({color:0x384455,metalness:.65,roughness:.38}));
 const part=(side=0)=>{const g=new THREE.Group();g.name='weapon-'+(side<0?'left':side>0?'right':'single');root.add(g);parts.push(g);return g;};
 const add=(g,geo,mat,x=0,y=0,z=0)=>{const m=new THREE.Mesh(own(geo),mat);m.position.set(x,y,z);g.add(m);return m;};
 const box=(g,w,h,d,mat,x,y,z=0)=>add(g,new THREE.BoxGeometry(w,h,d),mat,x,y,z);
 const tube=(g,r,h,mat,y)=>add(g,new THREE.CylinderGeometry(r,r,h,10),mat,0,y,0);
 const blade=(g,points,depth,mat,x=0,y=0,z=0)=>{
  const shape=new THREE.Shape();points.forEach(([a,b],i)=>i?shape.lineTo(a,b):shape.moveTo(a,b));shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.25,bevelThickness:.18,bevelSegments:1,steps:1,curveSegments:1});geo.translate(0,0,-depth/2);
  return add(g,geo,mat,x,y,z);
 };
 const handle=(g,len=8)=>{tube(g,1.45,len,wrap,0);tube(g,1.8,1.3,bronze,-len/2);tube(g,1.8,1.3,bronze,len/2);};
 if(id==='warGauntlets'){
  const mat=own(createBridgeboundEquipmentMaterial(THREE,{profile:'abyssForged'}));
  for(const side of [-1,1]){const g=part(side),m=add(g,createWarGauntletGeometry(THREE,mergeGeometries,{side,tier:'initiate',profile:'abyssForged'}),mat);m.scale.setScalar(5);}
 }else if(id==='dualBlades'){
  for(const side of [-1,1]){const g=part(side);handle(g);box(g,9,1.6,2.2,bronze,0,5);
   blade(g,[[-2,6],[2.8,6],[4.2,24],[1.4,36],[-1.8,27]],1.45,steel);
   blade(g,[[1.4,7],[2.8,7],[4.2,24],[1.4,36],[2,23]],.65,edge,0,0,.65);
  }
 }else if(id==='claws'){
  for(const side of [-1,1]){const g=part(side);box(g,10,9,5,dark,0,0);box(g,11,2,5.8,bronze,0,-3.7);
   for(let i=-1;i<=1;i++)blade(g,[[-1.3,3],[1.3,3],[2.2,12],[.5,21],[-1.8,15]],1.6,steel,i*3.3,0,1);
  }
 }else if(id==='warhammer'){
  const g=part(),extension=hammerProfile==='longHaft'?8:0,headHalf=hammerProfile==='broadHead'?12:9,headY=34+extension;
  // Experimental static silhouettes only. Preserve both grip centers, shaft
  // radius, wrist/socket frames and the accepted classic default.
  tube(g,1.2,40+extension,dark,13+extension/2).name='hammer-haft';
  tube(g,1.65,20,wrap,5).name='hammer-grip';tube(g,1.9,1.5,bronze,-7).name='hammer-pommel';
  box(g,headHalf*2,12,11,steel,0,headY).name='hammer-striking-head';
  for(const x of [-headHalf,headHalf])box(g,3.2,13,12,bronze,x,headY).name='hammer-striking-face';
  box(g,9,7,1.3,dark,0,headY,6).name='hammer-head-ornament';box(g,3,5,1,bronze,0,headY,7).name='hammer-head-ornament';
 }else if(id==='chainWhip'){
  const g=part();handle(g,10);
  // Static bounded S-shaped link preview only; no procedural attack path.
  const links=[];for(let i=0;i<12;i++){const m=add(g,new THREE.TorusGeometry(1.9,.48,5,10),i%4===0?bronze:steel,Math.sin(i*.36)*3,7+i*3.1,0);m.rotation.y=i%2?Math.PI/2:0;links.push(m);}
  const tip=blade(g,[[-1.4,0],[1.4,0],[2.4,5],[0,10],[-2.4,5]],1.6,steel,Math.sin(11*.36)*3,44);
  chain=Object.freeze({links:Object.freeze(links),tip});
 }else{
  const g=part();tube(g,1.08,56,dark,14);tube(g,1.5,8,wrap,0);tube(g,1.5,8,wrap,14);tube(g,1.9,2.4,bronze,40);
  blade(g,[[0,39],[4.3,47],[0,60],[-4.3,47]],1.5,steel);
  blade(g,[[0,41],[1.1,47],[0,58],[-1.1,47]],.4,edge,0,0,1);
  tube(g,1.55,2.4,bronze,-14);
 }
 // Distinct assembly roots and local grip metadata; layout belongs to gallery.
 return Object.freeze({id,root,parts:Object.freeze(parts.slice()),grips:ARSENAL_ART_GRIPS[id],chain,dispose});
 }catch(e){dispose();throw e;}
}
