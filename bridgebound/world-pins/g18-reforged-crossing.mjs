// C world art: adds weathered material and outside-deck architecture to verified G17.
// No new collision, anchors, walkable surfaces, gameplay or camera controls.
import * as THREE from 'three';
import {createGrandCrossing} from './bridgebound-grand-crossing.mjs';
function stoneTexture(){
 const n=128,data=new Uint8Array(n*n*4);let seed=0x18c0ffee;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const grains=new Float32Array(16*16);for(let i=0;i<grains.length;i++)grains[i]=random();
 const grain=(x,y)=>{const fx=x/8,fy=y/8,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;const at=(a,b)=>grains[((b+16)%16)*16+(a+16)%16];return (at(ix,iy)*(1-u)+at(ix+1,iy)*u)*(1-v)+(at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u)*v;};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,grainValue=grain(x,y),fine=random(),pit=fine<.025?25:0,c=Math.max(0,Math.min(255,Math.round(172+grainValue*59+fine*19-pit)));
  data[i]=c;data[i+1]=c;data[i+2]=Math.max(0,c-3);data[i+3]=255;
 }
 const t=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function createReforgedCrossing(scene,bounds,anchors,{quality='medium'}={}){
 if(!['low','medium','high'].includes(quality))throw RangeError('Unknown Reforged quality');
 const base=createGrandCrossing(THREE,scene,bounds,anchors,{quality:quality==='low'?'low':'high',style:'openCrossing'}),group=new THREE.Group(),owned=[];let disposed=false;
 group.name='reforged-crossing-art';const own=x=>(owned.push(x),x);
 function dispose(){if(disposed)return;disposed=true;group.removeFromParent();group.clear();base.dispose();for(const o of owned.reverse())o.dispose();}
 try{
  const surface=base.group.getObjectByName('grand-crossing-surface'),p=surface.geometry.getAttribute('position'),uv=[];
  for(let i=0;i<p.count;i++)uv.push(p.getX(i)/28,p.getZ(i)/28);
  surface.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const tex=own(stoneTexture()),oldMat=surface.material;
  // Base owns original material; C owns the replacement and texture.
  surface.material=own(new THREE.MeshStandardMaterial({vertexColors:true,map:tex,roughness:.94}));
  const {minX,maxX,minZ,maxZ}=bounds,cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,depth=maxZ-minZ;
  const groups={stone:[],trim:[],ruin:[]};
  const add=(part,x,y,z,w,h,d)=>{if(y+h/2>0&&x+w/2>minX&&x-w/2<maxX&&z+d/2>minZ&&z-d/2<maxZ)throw Error('Art intersects playable floor');groups[part].push({x,y,z,w,h,d});};
  // Parapet remnants sit strictly outside the floor; leave clear gaps around all six ingress paths.
  for(const sign of [-1,1]){
   const edge=sign<0?minZ:maxZ,z=edge+sign*9;
   for(let j=0;j<12;j++){
    const x=minX+20+j*(maxX-minX-40)/11;
    if(anchors.some(a=>Math.abs(a.edgeZ-edge)<1e-5&&Math.abs(a.landing.x-x)<32))continue;
    const h=8+(j%3)*4;
    add('stone',x,h/2-3,z,25,h,7);add('trim',x,h-2,z,27,2,8);
    if(j%3===0)add('ruin',x,h+3,z,7,8,7);
   }
   // Distant buttresses and broken arcade silhouettes in the abyss.
   for(let j=0;j<(quality==='low'?4:8);j++){
    const x=minX+(j+.5)*(maxX-minX)/(quality==='low'?4:8),zz=edge+sign*(65+(j%3)*22);
    add('ruin',x,-51,zz,18,94+(j%3)*14,19);
    add('trim',x,-8+(j%3)*7,zz,23,5,23);
    if(quality!=='low'&&j%2===0)add('ruin',x+21,-39,zz,42,7,12);
   }
  }
  for(const sign of [-1,1]){
   const x=sign<0?minX-26:maxX+26;
   for(const z of [cz-depth*.35,cz+depth*.35]){
    add('stone',x,-9,z,25,42,25);add('trim',x,13,z,29,4,29);add('ruin',x,20,z,13,14,13);
   }
  }
  const box=own(new THREE.BoxGeometry(1,1,1)),tmp=new THREE.Object3D();
  for(const [part,rows] of Object.entries(groups)){
   if(!rows.length)continue;
   const mat=own(new THREE.MeshStandardMaterial({color:{stone:0x4c5459,trim:0x84745d,ruin:0x303b45}[part],roughness:.95}));
   const mesh=own(new THREE.InstancedMesh(box,mat,rows.length));mesh.name='reforged-'+part;
   rows.forEach((r,i)=>{tmp.position.set(r.x,r.y,r.z);tmp.scale.set(r.w,r.h,r.d);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);});
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  scene.add(group);return Object.freeze({group,base,layout:base.layout,dispose,diagnostics:()=>({area:base.layout.area,anchors:base.layout.entries.length,additionalInstances:Object.values(groups).reduce((n,g)=>n+g.length,0),additionalDrawCalls:group.children.length,textureBytes:128*128*4,quality,disposed})});
 }catch(e){dispose();throw e;}
}
