import {anatomyProfile,sculptPoint} from '../anatomy.mjs';
// G03.B12 — species-specific body-local face anatomy and shared tooth geometry.
export function creatureVisualKind(kind,isBoss=false){
 return kind==='reject'&&isBoss===true?'professor':['player','enemy','biter','intern','reject','professor','swarm','armored','toxic','support'].includes(kind)?kind:'enemy';
}

// x/y are unit-sphere parameters, not world coordinates; z is forward.
const layouts={
  player:{eyes:[[-.39,.46,4.1],[.35,.26,3.5]],mouth:[.04,-.28],teeth:5,fang:0},
  enemy:{eyes:[[-.46,.41,3.4],[.39,.22,2.6]],mouth:[-.08,-.30],teeth:4,fang:.12},
  biter:{eyes:[[-.53,.43,3.8],[.51,.37,3.3]],mouth:[.02,-.26],teeth:6,fang:.32},
  intern:{eyes:[[.02,.39,6.0]],mouth:[.12,-.31],teeth:3,fang:0},
  reject:{eyes:[[-.44,.40,3.8],[.31,.58,4.5],[.62,.04,2.7]],mouth:[-.13,-.30],teeth:5,fang:.20},
  professor:{eyes:[[-.43,.49,4.3],[.42,.50,4.3],[.02,.80,2.1]],mouth:[.04,-.31],teeth:7,fang:.24},
  swarm:{eyes:[[-.52,.3,3],[.52,.3,3],[-.18,.64,2],[.18,.64,2]],mouth:[0,-.25],teeth:4,fang:.3},
  armored:{eyes:[[-.35,.42,2.8],[.35,.42,2.8]],mouth:[0,-.39],teeth:4,fang:0},
  toxic:{eyes:[[0,.35,5.2]],mouth:[0,-.3],teeth:3,fang:.06},
  support:{eyes:[[-.45,.34,3.1],[.45,.34,3.1],[0,.66,3.4]],mouth:[0,-.28],teeth:3,fang:0}
 };
export function faceLayout(kind){
 const f=Object.hasOwn(layouts,kind)?layouts[kind]:layouts.enemy;
 return {eyes:f.eyes.map(e=>e.slice()),mouth:f.mouth.slice(),teeth:f.teeth,fang:f.fang};
}

export function faceSurface(kind,scale,x,y){
 const z=Math.sqrt(Math.max(0,1-x*x-y*y));
 const p=sculptPoint(x,y,z,kind);
 return [p[0]*scale[0],24+p[1]*scale[1],p[2]*scale[2]];
}

export function facePose(kind,coreScale,jawScale,eyeOpen=1){
 const layout=faceLayout(kind),base=anatomyProfile(kind);
 const scale=base.core.map((v,i)=>Number.isFinite(coreScale?.[i])&&coreScale[i]>0?coreScale[i]:v);
 const jaw=base.jaw.map((v,i)=>Number.isFinite(jawScale?.[i])&&jawScale[i]>0?jawScale[i]:v);
 const openness=Math.max(.06,Math.min(1,Number.isFinite(eyeOpen)?eyeOpen:1));
 const eyes=layout.eyes.map(([x,y,r])=>{
  const p=faceSurface(kind,scale,x,y);
  return {socket:p,center:[p[0],p[1],p[2]+r*.28],radius:r,open:openness};
 });
 const surface=faceSurface(kind,scale,...layout.mouth);
 const center=[surface[0],surface[1],surface[2]+jaw[2]*.22];
 return {eyes,jaw:{center,scale:jaw},lip:{center:[center[0],center[1],center[2]-.7],scale:[jaw[0]*1.16,jaw[1]*1.22,jaw[2]*1.18]}};
}

export function toothLayout(kind){
 const {teeth,fang}=faceLayout(kind),out=[];
 for(const row of [-1,1])for(let i=0;i<teeth;i++){
  const u=teeth===1?0:i/(teeth-1)*2-1;
  const height=.25+fang*(Math.abs(u)>.8?1:.25);
  out.push({position:[u*.66,row*(.52-height*.15),.73-Math.abs(u)*.10],radius:Math.min(.13,.52/teeth),height,rotationZ:row>0?Math.PI:0});
 }
 return out;
}

export function createSpeciesTeeth(THREE,mergeGeometries,kind){
 const parts=[];
 try{
  for(const t of toothLayout(kind)){
   const g=new THREE.ConeGeometry(t.radius,t.height,5);
   parts.push(g);g.rotateZ(t.rotationZ);g.translate(...t.position);
  }
  const merged=mergeGeometries(parts);
  if(!merged)throw new Error('Species teeth merge failed');
  return merged;
 }finally{for(const g of parts)g.dispose();}
}

export function applyFacePose(rig,pose){
 // All nodes are body-local, teeth remain children of jaw. No allocations or material edits here.
 if(rig.eyeRigs.length!==pose.eyes.length||rig.eyeSockets.length!==pose.eyes.length)throw new RangeError('Face layout mismatch');
 for(let i=0;i<pose.eyes.length;i++){
  const e=pose.eyes[i],eye=rig.eyeRigs[i],socket=rig.eyeSockets[i];
  socket.position.set(...e.socket);eye.position.set(...e.center);
  eye.scale.set(1,e.open,1);
 }
 rig.jaw.position.set(...pose.jaw.center);rig.jaw.scale.set(...pose.jaw.scale);
 rig.lip.position.set(...pose.lip.center);rig.lip.scale.set(...pose.lip.scale);
}

// Pigment follows the existing face anchors, not animation or world position.
// Broad brow shadow, lighter cheek tissue, and a shallow mouth crease.
export function facialPigment(x,y,z,kind){
 if(![x,y,z].every(Number.isFinite)||z<=.4)return {socket:0,cheek:0,mouth:0};
 const f=Object.hasOwn(layouts,kind)?layouts[kind]:layouts.enemy;
 const g=(dx,dy,sx,sy)=>Math.exp(-((dx/sx)**2+(dy/sy)**2));
 const w=Math.min(1,(z-.4)/.25);let socket=0,cheek=0;
 for(const [ex,ey,r] of f.eyes){
  const width=.16+.013*r;
  socket=Math.max(socket,g(x-ex,y-ey-.045,width,.16));
  cheek=Math.max(cheek,g(x-ex,y-ey+.24,width*1.35,.13));
 }
 const mouth=g(x-f.mouth[0],y-f.mouth[1],.31,.12);
 return {socket:socket*w,cheek:cheek*w,mouth:mouth*w};
}
// Fixed, bounded profile classes. Reuse the same four geometries across actors
// of the same class. Existing transforms, blink and jaw ownership stay intact.
export const FACE_PARTS=Object.freeze(['socket','eye','pupil','lip']);
export function faceArtClass(kind){
 if(kind==='professor'||kind==='biter'||kind==='armored'||kind==='reject')return 'heavy';
 if(kind==='intern'||kind==='toxic')return 'single';
 if(kind==='swarm'||kind==='support')return 'cluster';
 return 'soft';
}
// Player-only premium sculpt. Preserve the rear seam and local rig anchors.
// All details are baked into the four existing meshes, not extra draw calls.
function heroFacePartPoint(part,x,y,z){
 const w=Math.max(0,z)**2;
 const brow=Math.max(0,y),lower=Math.max(0,-y),corner=Math.abs(x);
 const ridge=Math.exp(-(((y-.38)/.28)**2)); // broad supraorbital arch
 if(part==='socket'){
  const arch=.17*brow+.12*ridge*corner;
  const cheek=.13*lower*(.5+.5*corner);
  return [x*(1+w*(.075+.045*lower)),y*(1+w*(arch+cheek)),z*(1+w*(arch-.05*lower))];
 }
 if(part==='eye')return [x*(1+.055*w),y*(1-w*(.08+.055*brow)),z*(1-.16*w)];
 if(part==='pupil')return [x*(1-.17*w),y*(1+.09*w),z*(1-.10*w)];
 const rim=.17*corner+.11*lower;
 return [x*(1+.065*w),y*(1+w*rim),z*(1+w*(rim-.105))];
}
export function facePartPoint(part,x,y,z,kind,{heroDetail=false}={}){

 if(!FACE_PARTS.includes(part))throw new RangeError('Unknown face part');
 if(heroDetail===true&&kind==='player')return heroFacePartPoint(part,x,y,z);
 const group=faceArtClass(kind),heavy=group==='heavy',single=group==='single',cluster=group==='cluster';
 // All shapes keep original local center/axes, back unchanged. A positive
 // front mask tapers deformation toward the seam; no added eyelid meshes.
 const front=Math.max(0,z),w=front*front;
 if(part==='socket'){
  const brow=(heavy?.17:single?.08:cluster?.10:.12)*Math.max(0,y);
  const cheek=.08*Math.max(0,-y);
  return [x*(1+w*(heavy?.08:.04)),y*(1+w*(brow+cheek)),z*(1+w*(brow-cheek*.5))];
 }
 if(part==='eye')return [x*(1+w*(single?.025:.045)),y*(1-w*(heavy?.09:.035)),z*(1-.14*w)];
 if(part==='pupil')return [x*(1-w*(heavy?.20:cluster?.12:.08)),y*(1+w*(single?.12:.06)),z*(1-.08*w)];
 // Flatten the lip's front center, retain thicker corners and lower jaw rim.
 const rim=.10*Math.abs(x)+.08*Math.max(0,-y);
 return [x*(1+.04*w),y*(1+w*rim),z*(1+w*(rim-.07))];
}
export function createFaceGeometryBank(THREE,{heroDetail=false}={}){
 const cache=new Map();let disposed=false;
 return {get(kind,part){
  if(disposed)throw Error('Face geometry bank disposed');
  if(!FACE_PARTS.includes(part))throw new RangeError('Unknown face part');
  const hero=heroDetail===true&&kind==='player';
  const key=(hero?'hero':faceArtClass(kind))+':'+part;
  if(!cache.has(key)){
   const geometry=new THREE.SphereGeometry(1,hero?32:16,hero?24:12);
   try{const p=geometry.attributes.position;for(let i=0;i<p.count;i++)p.setXYZ(i,...facePartPoint(part,p.getX(i),p.getY(i),p.getZ(i),kind,{heroDetail:hero}));p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();cache.set(key,geometry);}
   catch(error){geometry.dispose();throw error;}
  }
  return cache.get(key);
 },get size(){return cache.size;},dispose(){if(disposed)return;disposed=true;for(const g of cache.values())g.dispose();cache.clear();}};
}
