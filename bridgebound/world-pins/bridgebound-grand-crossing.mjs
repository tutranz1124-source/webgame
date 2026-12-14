// G16 C: render-only rectangular crossing. Caller supplies actual A bounds/anchors.
// No generated anchors, collision, reward, timer, root motion or gameplay authority.
import {bridgeboundStoneLayout} from './bridgebound-stone-bridge.mjs';
const palette={deck:0x41464e,wall:0x39424a,ledge:0x99836a,support:0x28323c};
const freeze=Object.freeze;
export const CROSSING_ART_STYLES=freeze(['grandCrossing','openCrossing']);
// G17: broad staggered ashlar field, flush boundary ribbons and below-deck
// architectural definition. All dimensions come from caller bounds.
function openCrossingLayout(base){
 const {minX,maxX,minZ,maxZ}=base.bounds,w=maxX-minX,d=maxZ-minZ,cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
 const high=base.quality==='high',rim=4,trim=1.2,lane=d*.28,cells=[];
 const add=(x0,x1,z0,z1,color,kind)=>{if(x1>x0&&z1>z0)cells.push(freeze({x0,x1,z0,z1,color,kind}));};
 // Entire perimeter is a flush surface, not a collision rail.
 add(minX,maxX,minZ,minZ+rim,0x8b8270,'edge');add(minX,maxX,maxZ-rim,maxZ,0x8b8270,'edge');
 add(minX,minX+rim,minZ+rim,maxZ-rim,0x8b8270,'edge');add(maxX-rim,maxX,minZ+rim,maxZ-rim,0x8b8270,'edge');
 const xlo=minX+rim,xhi=maxX-rim,zlo=minZ+rim,zhi=maxZ-rim;
 const marks=[zlo,zlo+trim,cz-lane-trim/2,cz-lane+trim/2,cz+lane-trim/2,cz+lane+trim/2,zhi-trim,zhi];
 const palette=[0x626a70,0x666e73,0x60686d,0x697076,0x636b70];
 let row=0;
 for(let band=0;band<marks.length-1;band++){
  const lo=marks[band],hi=marks[band+1],ribbon=band%2===0;
  if(ribbon){add(xlo,xhi,lo,hi,band===0||band===6?0x484d50:0x7a8281,'lane');continue;}
  const nz=Math.ceil((hi-lo)/(high?24:48)),nx=Math.ceil((xhi-xlo)/(high?38:76)),step=(xhi-xlo)/nx;
  for(let j=0;j<nz;j++,row++){
   const z0=lo+(hi-lo)*j/nz,z1=lo+(hi-lo)*(j+1)/nz;
   const xs=[xlo,xhi];for(let k=0;k<nx;k++){const x=xlo+(k+(row%2?.5:0))*step;if(x>xlo&&x<xhi)xs.push(x);}xs.sort((a,b)=>a-b);
   for(let k=0;k<xs.length-1;k++){
    const x0=xs[k],x1=xs[k+1],seam=Math.min(.22,(x1-x0)/4,(z1-z0)/4),tone=palette[(row*7+k*11)%palette.length];
    // Narrow non-overlapping flush mortar strips, no holes or z-fighting.
    add(x0,x1,z0,z0+seam,0x51585b,'joint');add(x0,x0+seam,z0+seam,z1,0x51585b,'joint');
    add(x0+seam,x1,z0+seam,z1,tone,'stone');
   }
  }
 }
 const wall=[...base.groups.wall],ledge=[...base.groups.ledge],support=[...base.groups.support];
 const box=(x,y,z,sx,sy,sz)=>freeze({x,y,z,sx,sy,sz});
 // End abutments and shallow recessed pilasters give the widened bridge
 // a clear rectangular silhouette without enclosing the playable floor.
 for(const x of [minX+3,maxX-3])wall.push(box(x,-23,cz,6,40,d));
 for(const sign of [-1,1]){
  const edge=sign<0?minZ:maxZ;
  for(const e of base.entries.filter(e=>e.outward===sign)){
   for(const offset of [-17,17])wall.push(box(e.x+offset,-23,edge-sign*1.5,4,36,3));
   // Fixed lower lip remains from the original ingress contract.
  }
  for(let i=0;i<=(high?8:4);i++){
   const x=minX+12+(w-24)*i/(high?8:4);
   if(base.entries.some(e=>e.outward===sign&&Math.abs(e.x-x)<22))continue;
   wall.push(box(x,-24,edge-sign*2.5,5,35,5));
  }
 }
 const groups=freeze({deck:freeze([box(cx,-2.5,cz,w,4.8,d)]),wall:freeze(wall),ledge:freeze(ledge),support:freeze(support)});
 return freeze({bounds:base.bounds,entries:base.entries,quality:base.quality,style:'openCrossing',cells:freeze(cells),groups,area:w*d,drawBudget:5,triangleBudget:2*cells.length+12*Object.values(groups).reduce((n,g)=>n+g.length,0)});
}

export function grandCrossingLayout(bounds,anchors,{quality='high',style='grandCrossing'}={}){
 if(!CROSSING_ART_STYLES.includes(style))throw RangeError('Invalid crossing art style');
 const base=bridgeboundStoneLayout(bounds,anchors,{quality});
 if(style==='openCrossing')return openCrossingLayout(base);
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
