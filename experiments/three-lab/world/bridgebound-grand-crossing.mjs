// G16 C: render-only rectangular crossing. Caller supplies actual A bounds/anchors.
// No generated anchors, collision, reward, timer, root motion or gameplay authority.
import {bridgeboundStoneLayout} from './bridgebound-stone-bridge.mjs';
const palette={deck:0x41464e,wall:0x39424a,ledge:0x99836a,support:0x28323c};
const freeze=Object.freeze;
export function grandCrossingLayout(bounds,anchors,{quality='high'}={}){
 const base=bridgeboundStoneLayout(bounds,anchors,{quality});
 const {minX,maxX,minZ,maxZ}=base.bounds,w=maxX-minX,d=maxZ-minZ,cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
 // Flush colored tessellation: same shared boundaries at y=0, no overlay
 // coplanarity, physical grooves, internal obstacles or outside walkable art.
 const nx=Math.ceil(w/(quality==='high'?28:56)),nz=Math.ceil(d/(quality==='high'?24:48));
 const axis=(lo,hi,n,marks)=>{const values=[lo,hi,...marks];for(let i=1;i<n;i++)values.push(lo+(hi-lo)*i/n);return [...new Set(values)].sort((a,b)=>a-b);};
 const edge=2.5,lane=cz+d*.23;
 const xs=axis(minX,maxX,nx,[minX+edge,maxX-edge]),zs=axis(minZ,maxZ,nz,[minZ+edge,maxZ-edge,cz-d*.23-.65,cz-d*.23+.65,lane-.65,lane+.65]);
 const cells=[];
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
  const x0=xs[i],x1=xs[i+1],z0=zs[j],z1=zs[j+1],x=(x0+x1)/2,z=(z0+z1)/2;
  const rim=x<minX+edge||x>maxX-edge||z<minZ+edge||z>maxZ-edge;
  const stripe=Math.abs(Math.abs(z-cz)-d*.23)<.65;
  const color=rim?0xa38b6b:stripe?0x737d80:[0x626c73,0x677078,0x697379,0x606970][(i*13+j*7)%4];
  cells.push(freeze({x0,x1,z0,z1,color,kind:rim?'edge':stripe?'lane':'stone'}));
 }
 const groups=freeze({deck:freeze([freeze({x:cx,y:-2.5,z:cz,sx:w,sy:4.8,sz:d})]),wall:base.groups.wall,ledge:base.groups.ledge,support:base.groups.support});
 return freeze({bounds:base.bounds,entries:base.entries,quality,cells:freeze(cells),groups,area:w*d,drawBudget:5,triangleBudget:2*cells.length+12*Object.values(groups).reduce((n,g)=>n+g.length,0)});
}
export function createGrandCrossing(THREE,scene,bounds,anchors,options={}){
 const layout=grandCrossingLayout(bounds,anchors,options),group=new THREE.Group(),owned=[],tmp=new THREE.Object3D();group.name='bridgebound-grand-crossing';let disposed=false;
 const own=x=>(owned.push(x),x);
 function dispose(){if(disposed)return;disposed=true;group.removeFromParent();group.clear();for(const x of owned.reverse())x.dispose();}
 try{
  const cube=own(new THREE.BoxGeometry(1,1,1));
  for(const [part,rows] of Object.entries(layout.groups)){
   if(!rows.length)continue;
   const mat=own(new THREE.MeshStandardMaterial({color:palette[part],roughness:.92}));
   const mesh=own(new THREE.InstancedMesh(cube,mat,rows.length));mesh.name='grand-crossing-'+part;
   rows.forEach((r,i)=>{tmp.position.set(r.x,r.y,r.z);tmp.scale.set(r.sx,r.sy,r.sz);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);});
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);
  }
  const pos=[],colors=[],color=new THREE.Color();
  for(const c of layout.cells){const {x0,x1,z0,z1}=c;pos.push(x0,0,z0,x0,0,z1,x1,0,z1,x0,0,z0,x1,0,z1,x1,0,z0);color.setHex(c.color);for(let i=0;i<6;i++)colors.push(color.r,color.g,color.b);}
  const g=own(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const surface=new THREE.Mesh(g,own(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95})));surface.name='grand-crossing-surface';group.add(surface);
  scene.add(group);return freeze({group,layout,dispose});
 }catch(e){dispose();throw e;}
}
