// C world art only: deterministic material detail and architectural depth.
// No new collision, anchors, walkable surfaces, gameplay or camera controls.
import * as THREE from 'three';
import {createGrandCrossing} from './bridgebound-grand-crossing.mjs';

const profiles=Object.freeze({
 low:Object.freeze({resolution:64,bump:false,piers:4,archSpans:0,archSegments:0}),
 medium:Object.freeze({resolution:128,bump:true,piers:5,archSpans:4,archSegments:7}),
 high:Object.freeze({resolution:256,bump:true,piers:7,archSpans:6,archSegments:9})
});

function stoneTextures(profile,own){
 const n=profile.resolution,data=new Uint8Array(n*n*4),relief=profile.bump?new Uint8Array(n*n):null;
 let seed=0x18c0ffee;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 // Periodic lattice avoids a hard discontinuity at repeated UV boundaries.
 const grains=new Float32Array(16*16);for(let i=0;i<grains.length;i++)grains[i]=random();
 const at=(a,b)=>grains[(b%16)*16+(a%16)];
 const smooth=t=>t*t*(3-2*t);
 const grain=(x,y)=>{const fx=x*16/n,fy=y*16/n,ix=Math.floor(fx),iy=Math.floor(fy),u=smooth(fx-ix),v=smooth(fy-iy);return (at(ix,iy)*(1-u)+at(ix+1,iy)*u)*(1-v)+(at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u)*v;};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,g=grain(x,y),fine=random(),pit=fine<.025?8:0;
  const c=Math.round(214+g*23+fine*5-pit);
  data[i]=c;data[i+1]=Math.max(0,c-2);data[i+2]=Math.max(0,c-4);data[i+3]=255;
  if(relief)relief[y*n+x]=Math.round(118+g*38+fine*6-pit);
 }
 function texture(bytes,colorSpace,format=THREE.RGBAFormat){const t=own(new THREE.DataTexture(bytes,n,n,format));t.colorSpace=colorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
 return {map:texture(data,THREE.SRGBColorSpace),// Three r180 bump shader samples only .x; retain the same height in R8.
 bumpMap:relief?texture(relief,THREE.NoColorSpace,THREE.RedFormat):null,bytes:data.byteLength+(relief?.byteLength??0)};
}

// Reuse exact repeated corners within each cell, without welding across seams.
export function indexCrossingSurface(geometry){
 const entries=Object.entries(geometry.attributes),count=geometry.getAttribute('position').count;
 const bytes=()=>Object.values(geometry.attributes).reduce((n,a)=>n+a.array.byteLength,geometry.index?.array.byteLength??0);
 const before=bytes(),unchanged=()=>({before,after:before,verticesBefore:count,verticesAfter:count,indexed:false});
 if(geometry.index||geometry.groups.length||Object.keys(geometry.morphAttributes).length||count%6||!count||
    entries.some(([,a])=>a.isInterleavedBufferAttribute||!(a.array instanceof Float32Array)||a.count!==count))return unchanged();
 const bits=entries.map(([,a])=>new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length));
 for(let i=0;i<count;i+=6)for(let j=0;j<entries.length;j++){
  const size=entries[j][1].itemSize,b=bits[j];
  // Cross products can produce opposite signed zero on coplanar flat normals.
  // Only normal zero signs are interchangeable; all other components stay bit-exact.
  const equal=(x,y)=>x===y||(entries[j][0]==='normal'&&(x&0x7fffffff)===0&&(y&0x7fffffff)===0);
  for(let k=0;k<size;k++)if(!equal(b[i*size+k],b[(i+3)*size+k])||!equal(b[(i+2)*size+k],b[(i+4)*size+k]))return unchanged();
 }
 const unique=count/6*4,Index=unique>=65535?Uint32Array:Uint16Array;
 const stride=entries.reduce((n,[,a])=>n+a.itemSize*4,0);
 if(unique*stride+count*Index.BYTES_PER_ELEMENT>=before)return unchanged();
 const indices=new Index(count);
 for(let i=0,j=0;i<count;i+=6,j+=4)indices.set([j,j+1,j+2,j,j+2,j+3],i);
 for(let j=0;j<entries.length;j++){
  const [name,a]=entries[j],size=a.itemSize,array=new Float32Array(unique*size),out=new Uint32Array(array.buffer),src=bits[j];
  for(let i=0,d=0;i<count;i+=6,d+=4)for(const [k,v] of [0,1,2,5].entries())out.set(src.subarray((i+v)*size,(i+v+1)*size),(d+k)*size);
  const attr=new THREE.BufferAttribute(array,size,a.normalized);attr.name=a.name;attr.setUsage(a.usage);geometry.setAttribute(name,attr);
 }
 geometry.setIndex(new THREE.BufferAttribute(indices,1));
 return {before,after:bytes(),verticesBefore:count,verticesAfter:unique,indexed:true};
}

export function createReforgedCrossing(scene,bounds,anchors,{quality='medium',indexSurface=true}={}){
 if(!Object.hasOwn(profiles,quality))throw RangeError('Unknown Reforged quality');
 const profile=profiles[quality];
 const base=createGrandCrossing(THREE,scene,bounds,anchors,{quality:quality==='low'?'low':'high',style:'openCrossing'}),group=new THREE.Group(),owned=[];let disposed=false;
 group.name='reforged-crossing-art';const own=x=>(owned.push(x),x);
 function dispose(){if(disposed)return;disposed=true;group.removeFromParent();group.clear();base.dispose();for(const o of owned.reverse())o.dispose();}
 try{
  const surface=base.group.getObjectByName('grand-crossing-surface'),p=surface.geometry.getAttribute('position'),uv=[];
  for(let i=0;i<p.count;i++)uv.push(p.getX(i)/28,p.getZ(i)/28);
  surface.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  // The frozen base emits exactly six vertices per layout cell. Recover that
  // visual topology in the color buffer, never move vertices or alter cells.
  const colors=surface.geometry.getAttribute('color'),cells=base.layout.cells;
  if(!colors||colors.count!==p.count||p.count!==cells.length*6)throw Error('Unexpected paving topology');
  const stonePalette=[0x626b71,0x696d6f,0x5d656d,0x70716e,0x61696e];
  const tone=new THREE.Color();let pavingCells=0,jointCells=0;
  for(let i=0;i<cells.length;i++){
   const cell=cells[i];let value=cell.color;
   if(cell.kind==='stone'){const seed=(Math.imul(Math.round(cell.x0*100),73856093)^Math.imul(Math.round(cell.z0*100),19349663))>>>0;value=stonePalette[seed%stonePalette.length];pavingCells++;}
   if(cell.kind==='joint'){value=0x3b454c;jointCells++;}
   tone.setHex(value);
   for(let k=0;k<6;k++)colors.setXYZ(i*6+k,tone.r,tone.g,tone.b);
  }
  colors.needsUpdate=true;
  const surfacePacking=indexSurface?indexCrossingSurface(surface.geometry):null;
  const textures=stoneTextures(profile,own);
  // Base owns original material; C owns replacement material and both maps.
  surface.material=own(new THREE.MeshStandardMaterial({vertexColors:true,map:textures.map,bumpMap:textures.bumpMap,bumpScale:profile.bump ? .18 : 0,roughness:.94}));
  const {minX,maxX,minZ,maxZ}=bounds,cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,depth=maxZ-minZ;
  const groups={stone:[],trim:[],ruin:[]};let archBlocks=0;
  const add=(part,x,y,z,w,h,d,rotation=0)=>{
   // Rotation is in the XY plane: calculate conservative world-aligned footprint.
   const halfX=(Math.abs(Math.cos(rotation))*w+Math.abs(Math.sin(rotation))*h)/2;
   const halfY=(Math.abs(Math.sin(rotation))*w+Math.abs(Math.cos(rotation))*h)/2;
   if(y+halfY>0&&x+halfX>minX&&x-halfX<maxX&&z+d/2>minZ&&z-d/2<maxZ)throw Error('Art intersects playable floor');
   groups[part].push({x,y,z,w,h,d,rotation});
  };
  for(const sign of [-1,1]){
   const edge=sign<0?minZ:maxZ,z=edge+sign*9;
   for(let j=0;j<12;j++){
    const x=minX+20+j*(maxX-minX-40)/11;
    if(anchors.some(a=>Math.abs(a.edgeZ-edge)<1e-5&&Math.abs(a.landing.x-x)<32))continue;
    const h=8+(j%3)*4;
    add('stone',x,h/2-3,z,25,h,7);add('trim',x,h-2,z,27,2,8);
    if(j%3===0)add('ruin',x,h+3,z,7,8,7);
   }
   // A coherent ruined arcade beyond the deck. Its highest voussoir remains
   // below deck height, preserving the combat silhouette and camera clearance.
   const zz=edge+sign*105,span=(maxX-minX-40)/(profile.piers-1),radius=span/2-3;
   const springY=-radius-16,bottom=-145;
   for(let j=0;j<profile.piers;j++){
    const x=minX+20+j*span,top=profile.archSpans?springY:-25-(j%3)*8;
    add('ruin',x,(bottom+top)/2,zz,18,top-bottom,21);
    add('stone',x,top-5,zz,23,7,25);
    add('trim',x,top,zz,25,3,27);
    add('stone',x,bottom+6,zz,27,12,29);
   }
   for(let j=0;j<profile.archSpans;j++){
    const centerX=minX+20+(j+.5)*span,step=Math.PI/profile.archSegments;
    for(let k=0;k<profile.archSegments;k++){
     // Leave selected broken crowns, not unsupported isolated floating blocks.
     if((j+1)%4===0&&Math.abs(k-(profile.archSegments-1)/2)<=1)continue;
     const angle=(k+.5)*step;
     add(k===Math.floor(profile.archSegments/2)?'trim':'ruin',centerX+radius*Math.cos(angle),springY+radius*Math.sin(angle),zz,2*radius*Math.tan(step/2)*.96,11,16,angle-Math.PI/2);archBlocks++;
    }
   }
  }
  for(const sign of [-1,1]){
   const x=sign<0?minX-26:maxX+26;
   for(const z of [cz-depth*.35,cz+depth*.35]){
    add('stone',x,-9,z,25,42,25);add('trim',x,13,z,29,4,29);add('ruin',x,20,z,13,14,13);
   }
  }
  const box=own(new THREE.BoxGeometry(1,1,1)),tmp=new THREE.Object3D();
  // Same opaque material properties, original linear colors and matrix order.
  // Consolidate the three exterior batches without dropping any architecture.
  const palette={stone:0x4c5459,trim:0x84745d,ruin:0x303b45};
  const count=Object.values(groups).reduce((n,rows)=>n+rows.length,0);
  const mat=own(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95}));
  const mesh=own(new THREE.InstancedMesh(box,mat,count));mesh.name='reforged-architecture';
  const color=new THREE.Color();let index=0;
  for(const [part,rows] of Object.entries(groups)){
   color.setHex(palette[part]);
   for(const r of rows){
    tmp.position.set(r.x,r.y,r.z);tmp.rotation.set(0,0,r.rotation);tmp.scale.set(r.w,r.h,r.d);tmp.updateMatrix();
    mesh.setMatrixAt(index,tmp.matrix);mesh.setColorAt(index,color);index++;
   }
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);
  scene.add(group);return Object.freeze({group,base,layout:base.layout,dispose,diagnostics:()=>({area:base.layout.area,anchors:base.layout.entries.length,additionalInstances:Object.values(groups).reduce((n,g)=>n+g.length,0),additionalDrawCalls:group.children.length,textureBytes:textures.bytes,textureResolution:profile.resolution,bump:profile.bump,archBlocks,pavingCells,jointCells,surfacePacking,quality,disposed})});
 }catch(e){dispose();throw e;}
}
