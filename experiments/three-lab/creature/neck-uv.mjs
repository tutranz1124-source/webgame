// Map the existing closed socket-local neck without changing its silhouette,
// cap winding or weighted normals. Wall seam and cap charts are separate.
export function neckUVTopology(neck){
 const {rings,sides,indices:original}=neck,stride=sides+1,wall=rings*stride,cap=rings*sides,count=wall+2*(sides+1);
 const uv=new Float32Array(count*2),source=new Uint16Array(count),indices=new Uint16Array(original.length);
 for(let i=0;i<rings;i++)for(let j=0;j<=sides;j++){
  const k=i*stride+j;source[k]=i*sides+j%sides;uv[k*2]=j/sides;uv[k*2+1]=i/(rings-1);
 }
 for(let end=0;end<2;end++){
  const start=wall+end*(sides+1),ring=end?(rings-1)*sides:0;
  for(let j=0;j<sides;j++){const k=start+j,a=j*2*Math.PI/sides;source[k]=ring+j;uv[k*2]=.5+.5*Math.cos(a);uv[k*2+1]=.5+.5*Math.sin(a);}
  source[start+sides]=cap+end;uv[(start+sides)*2]=uv[(start+sides)*2+1]=.5;
 }
 let k=0;
 for(let i=0;i<rings-1;i++)for(let j=0;j<sides;j++){const a=i*stride+j,b=a+1,c=a+stride,d=c+1;indices.set([a,c,b,b,c,d],k);k+=6;}
 for(let j=0;j<sides;j++){
  const next=(j+1)%sides,end=wall+sides+1;indices.set([wall+sides,wall+j,wall+next,end+sides,end+next,end+j],k);k+=6;
 }
 return {uv,source,indices};
}
export function copyNeckAttribute(topology,from,to){
 if(to.length!==topology.source.length*3)throw new RangeError('Invalid mapped neck buffer');
 for(let i=0;i<topology.source.length;i++){const a=topology.source[i]*3,b=i*3;to[b]=from[a];to[b+1]=from[a+1];to[b+2]=from[a+2];}
 return to;
}
// Original geometry remains the CPU normal source. Only the mapped geometry
// is rendered; both are owned by the caller via this adapter.
export function createNeckUVGeometry(THREE,original,neck){
 const topology=neckUVTopology(neck),geometry=new THREE.BufferGeometry();
 try{
  const position=new THREE.BufferAttribute(new Float32Array(topology.source.length*3),3).setUsage(THREE.DynamicDrawUsage);
  const normal=new THREE.BufferAttribute(new Float32Array(position.array.length),3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',position);geometry.setAttribute('normal',normal);
  geometry.setAttribute('uv',new THREE.BufferAttribute(topology.uv,2));geometry.setIndex(new THREE.BufferAttribute(topology.indices,1));
  return {geometry,update(){
   copyNeckAttribute(topology,original.attributes.position.array,position.array);
   copyNeckAttribute(topology,original.attributes.normal.array,normal.array);
   position.needsUpdate=normal.needsUpdate=true;geometry.computeBoundingSphere();
  },dispose(){geometry.dispose();}};
 }catch(e){geometry.dispose();throw e;}
}
