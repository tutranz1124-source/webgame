// G15 C01: conventional forged equipment, pure visual assets.
// Wrist-local origin is the existing IK endpoint; +Y cuff toward elbow,
// -Y knuckle direction, +Z dorsal plate. Side -1 left, +1 right.
// No gameplay IDs, rank inference, attachment timing or collision authority.
const COLORS=Object.freeze({iron:0x526575,steel:0xb2c4d0,edge:0xd5e0e5,leather:0x40372f,brass:0xc49a59,visor:0x182229});
const TIERS=Object.freeze(['initiate','adept','master']);
export const BRIDGEBOUND_ART_VERSION=2;
export const WAR_GAUNTLET_ART=Object.freeze({wrist:[0,0,0],cuffAxis:[0,1,0],strikeAxis:[0,-1,0],maxRadius:1.6,previewScale:5});
function check(tier){if(!TIERS.includes(tier))throw new RangeError('Invalid visual equipment tier');}
function block(center,size,bevel,color){return {center,size,bevel,color};}
const silhouette=(row,outline)=>({...row,outline});
// Counterclockwise convex contours; no self intersections or concave bevels.
// C17: crown/chin taper, chest waist taper, and rounded shoulder shells.
const helm=[[-.32,-1],[.32,-1],[.72,-.78],[.94,-.32],[1,.32],[.82,.72],[.46,1],[-.46,1],[-.82,.72],[-1,.32],[-.94,-.32],[-.72,-.78]];
const cuirass=[[-.46,-1],[.46,-1],[.70,-.55],[.94,.05],[1,.48],[.84,.82],[.60,1],[-.60,1],[-.84,.82],[-1,.48],[-.94,.05],[-.70,-.55]];
const shoulderShell=[[-.72,-1],[.72,-1],[1,-.35],[.94,.30],[.66,.78],[.30,1],[-.30,1],[-.66,.78],[-.94,.30],[-1,-.35]];
const plate=[[-.65,-1],[.65,-1],[1,-.25],[.78,.8],[.45,1],[-.45,1],[-.78,.8],[-1,-.25]];
// Optional visual style only. No unlock, rank, collision, or element inference.
export const BRIDGEBOUND_ART_PROFILES=Object.freeze(['classic','abyssForged','feelForged']);
function checkProfile(profile){if(!BRIDGEBOUND_ART_PROFILES.includes(profile))throw new RangeError('Invalid visual art profile');}
const FORGED=Object.freeze({[COLORS.iron]:0x273e4b,[COLORS.steel]:0x7498a6,[COLORS.edge]:0xd6e2da,[COLORS.leather]:0x352b32,[COLORS.brass]:0xcc9c55,[COLORS.visor]:0x101820});
// G17 optional high-readability pigment. Exactly the existing forged shapes;
// brighten armor facets and joint contrast at the wider gameplay camera.
const FEEL_PIGMENT=Object.freeze({0x273e4b:0x486474,0x7498a6:0xa6bcc2,0xd6e2da:0xe7ebe0,0x352b32:0x464e57,0xcc9c55:0xd8ad70,0x101820:0x1c2931,0x526d79:0x77949e});
const FORGED_HELM=[[-.27,-1],[.27,-1],[.59,-.80],[.83,-.40],[1,.22],[.91,.64],[.55,1],[-.55,1],[-.91,.64],[-1,.22],[-.83,-.40],[-.59,-.80]];
const FORGED_CHEST=[[-.40,-1],[.40,-1],[.63,-.62],[.87,-.10],[1,.48],[.78,.83],[.47,1],[-.47,1],[-.78,.83],[-1,.48],[-.87,-.10],[-.63,-.62]];
const FORGED_SHOULDER=[[-.63,-1],[.63,-1],[.89,-.45],[1,.04],[.79,.63],[.37,1],[-.37,1],[-.79,.63],[-1,.04],[-.89,-.45]];
const FORGED_PANEL=[[-.58,-1],[.58,-1],[1,-.22],[.85,.53],[.42,1],[-.42,1],[-.85,.53],[-1,-.22]];
// A six-vertex knuckle contour is enough at gameplay distance. Preserve
// the original 8-point shapes only on large panels, not every small block.
const FORGED_KNUCKLE=[[-.70,-1],[.70,-1],[1,.10],[.65,1],[-.65,1],[-1,.10]];
function forgedRows(rows,part,profile){
 if(profile==='classic')return rows;
 return rows.map((r,i)=>{
  let outline=r.outline, color=FORGED[r.color]??r.color;
  if(outline===helm)outline=FORGED_HELM;
  else if(outline===cuirass)outline=FORGED_CHEST;
  else if(outline===shoulderShell)outline=FORGED_SHOULDER;
  else if(outline===plate)outline=FORGED_PANEL;
  // Shaped main forged shells and independent finger plating rather than
  // rectangular blocks; dimensions and wrist-local attachment stay fixed.
  if(part==='gauntlet'&&[1,3].includes(i))outline=FORGED_PANEL;
  if(part==='gauntlet'&&i>=6&&i<=13&&i%2===0)outline=FORGED_KNUCKLE;
  if(part==='helmet'&&i===1)outline=FORGED_PANEL;
  // Select accent panels by their physical position rather than an index
  // that shifts when a Master-tier rear plate is inserted.
  if(part==='helmet'&&i===4||part==='gauntlet'&&i===2||
     part==='chest'&&r.center[0]===0&&r.center[2]===1)color=0xcc9c55;
  if(part==='chest'&&r.center[0]===0&&r.center[1]<0&&r.center[2]>.5)
   color=r.center[1]===-.42?0x526d79:0x273e4b;
  if(profile==='feelForged')color=FEEL_PIGMENT[color]??color;
  return {...r,outline,color,forged:true};
 });
}
// Chamfered polygon faces, actual beveled edges; no emissive material.
// Merged non-indexed geometry permits hard panel normals and one draw per part.
function make(THREE,mergeGeometries,rows){
 const parts=[];
 try{
  for(const r of rows){
   const [w,h,d]=r.size,b=r.bevel;
   const shape=new THREE.Shape();
   const points=r.outline?r.outline.map(([x,y])=>[x*(w/2-b),y*(h/2-b)]):[[-w/2+b,-h/2+b],[w/2-b,-h/2+b],[w/2-b,h/2-b],[-w/2+b,h/2-b]];
   shape.moveTo(...points[0]);for(const v of points.slice(1))shape.lineTo(...v);shape.closePath();
   const g=new THREE.ExtrudeGeometry(shape,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:1,steps:1,curveSegments:1});parts.push(g);
   g.translate(0,0,-d/2+b);
   const p=g.attributes.position,c=new THREE.Color(r.color),colors=new Float32Array(p.count*3),n=g.attributes.normal;
   // Baked, panel-local pigment gradient emphasizes upper edges and bevels.
   // No new triangles, texture, material slot, shader or runtime light.
   // Classic retains the original uniform vertex colors byte-for-byte.
   for(let i=0;i<p.count;i++){
    const shade=r.forged?Math.max(.82,Math.min(1.12,.95+.12*Math.max(-1,Math.min(1,p.getY(i)/(h*.5)))+.05*Math.abs(n.getX(i)))):1;
    colors.set([Math.min(1,c.r*shade),Math.min(1,c.g*shade),Math.min(1,c.b*shade)],i*3);
   }
   if(r.tilt)g.rotateZ(r.tilt);
   g.translate(...r.center);
   g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  }
  const g=mergeGeometries(parts,false);if(!g)throw Error('Equipment geometry merge failed');
  try{g.computeBoundingBox();g.computeBoundingSphere();return g;}catch(e){g.dispose();throw e;}
 }finally{for(const g of parts)g.dispose();}
}
export function createWarGauntletGeometry(THREE,mergeGeometries,{side=1,tier='initiate',profile='classic'}={}){
 check(tier);checkProfile(profile);if(side!==-1&&side!==1)throw new RangeError('Invalid gauntlet side');
 const detail=tier==='initiate'?0:tier==='adept'?1:2;
 const rows=[
  block([0,-.24,0],[1.36,1.26,1.02],.12,COLORS.leather),
  block([0,.34,0],[1.28,.72,1.04],.12,COLORS.iron),
  block([0,.62,0],[1.38,.19,1.14],.06,COLORS.steel),
  block([0,-.18,.46],[1.36,.94,.30],.10,COLORS.steel),
  block([0,-.14,.62],[.96,.49,.10],.04,detail?COLORS.brass:COLORS.iron),
  block([-side*.64,-.28,.10],[.38,.70,.64],.10,COLORS.iron),
 ];
 // Four individually readable finger/knuckle plates, no spikes or claws.
 for(const x of [-.48,-.16,.16,.48]){
  rows.push(block([x,-.86,.10],[.29,.39,.83],.08,COLORS.steel));
  rows.push(block([x,-.89,.50],[.27,.24,.10],.04,detail?COLORS.edge:COLORS.iron));
 }
 if(detail)for(const x of [-.53,.53])rows.push(block([x,.31,.51],[.12,.39,.10],.04,COLORS.brass));
 if(detail===2)rows.push(block([0,-.14,.69],[.40,.24,.09],.035,COLORS.edge));
 const g=make(THREE,mergeGeometries,forgedRows(rows,'gauntlet',profile));
 // All tiers retain exactly the same wrist origin and host scale.
 const p=g.attributes.position;
 for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))>WAR_GAUNTLET_ART.maxRadius+1e-6){g.dispose();throw RangeError('Gauntlet exceeds art envelope');}
 return g;
}
// Head and torso are in the existing normalized mesh space. These closed
// equipment shells replace visible organic surfaces, not anatomical joints.
export function createWarriorArmorGeometry(THREE,mergeGeometries,part,{tier='initiate',profile='classic'}={}){
 check(tier);checkProfile(profile);const trim=tier==='initiate'?COLORS.edge:COLORS.brass;
 let rows;
 if(part==='helmet')rows=[
  silhouette(block([0,.05,0],[1.74,1.86,1.72],.22,COLORS.iron),helm),
  block([0,.12,.78],[1.59,.28,.23],.10,COLORS.visor),
  silhouette(block([0,.40,.80],[1.55,.24,.26],.08,COLORS.steel),shoulderShell),
  silhouette(block([0,-.30,.80],[1.42,.60,.28],.10,COLORS.steel),helm),
  block([0,-.06,.95],[.16,.55,.11],.04,trim),
  ...[-1,1].map(s=>block([s*.72,-.34,.51],[.31,.55,.60],.12,COLORS.iron)),
 ];
 else if(part==='chest')rows=[
  silhouette(block([0,.12,0],[1.78,1.54,1.52],.20,COLORS.iron),cuirass),
  silhouette(block([0,.29,.73],[1.66,.80,.34],.12,COLORS.steel),cuirass),
  silhouette(block([0,.12,-.76],[1.58,1.32,.24],.10,COLORS.iron),cuirass),
  ...[-1,1].map(s=>({...block([s*.37,.32,-.91],[.62,.24,.12],.045,trim),tilt:s*.28})),
  block([0,-.30,-.81],[.24,.72,.14],.05,COLORS.steel),
  ...(tier==='master'?[silhouette(block([0,.34,-.94],[.48,.60,.13],.05,COLORS.brass),plate)]:[]),
  ...[-1,1].map(s=>({...block([s*.43,.30,.91],[.68,.43,.16],.06,COLORS.iron),tilt:-s*.12})),
  block([0,.29,1.00],[.13,.46,.11],.04,trim),
  ...[-.16,-.42,-.64].map((y,i)=>block([0,y,.67-i*.06],[1.38-i*.13,.34,.36],.10,COLORS.iron)),
  block([0,-.78,.41],[1.12,.20,.75],.08,COLORS.leather),
 ];
 else if(part==='pauldron')rows=[
  silhouette(block([0,0,0],[1.58,1.54,1.67],.20,COLORS.iron),shoulderShell),
  silhouette(block([0,.46,.04],[1.54,.50,1.62],.12,COLORS.steel),shoulderShell),
  block([0,-.30,.72],[1.34,.40,.28],.12,trim),
 ];
 else if(part==='boot')rows=[
  block([0,-.18,-.04],[1.66,1.64,1.78],.22,COLORS.iron),
  block([0,-.40,.49],[1.62,.91,.98],.15,COLORS.steel),
  block([0,-.85,.08],[1.72,.30,1.84],.10,COLORS.leather),
  block([0,.32,-.24],[1.50,.66,1.12],.17,COLORS.iron),
 ];
 else if(part==='greave'||part==='vambrace'||part==='cuisses'){
  // Segment-local Y follows the solved limb, +Z outer plate. Ends remain
  // inset from joints; geometry is never used for collision or reach.
  rows=[silhouette(block([0,0,0],[1.52,1.60,1.38],.18,COLORS.iron),plate),
   silhouette(block([0,.04,.66],[1.26,1.34,.28],.10,COLORS.steel),plate),
   block([0,.12,.81],[.14,.82,.09],.035,trim),
   block([0,-.53,-.56],[1.28,.20,.23],.07,COLORS.leather)];
 }else throw new RangeError('Unknown warrior armor part');
 return make(THREE,mergeGeometries,forgedRows(rows,part,profile));
}
export function createBridgeboundEquipmentMaterial(THREE,{profile='classic'}={}){
 checkProfile(profile);
 return new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:profile==='classic'?.43:profile==='feelForged'?.28:.48,roughness:profile==='classic'?.48:profile==='feelForged'?.67:.59});
}
