// G15C09: optional wrist-local forged attunement accents. No gameplay state,
// timers, skill inference, damage or effects emitted. Host supplies explicit
// authoritative element (attack-locked while attacking). Neutral is null.
// Adds independent meshes; never recolors or disposes borrowed equipment.
import {WAR_GAUNTLET_ART} from './bridgebound-warrior-art.mjs';
const ELEMENTS=Object.freeze(['fire','earth']);
const PROFILES=Object.freeze(['classic','abyssForged']);
function checkProfile(profile){if(!PROFILES.includes(profile))throw new RangeError('Unknown attunement art profile');}
export function createGauntletAttunementGeometry(THREE,mergeGeometries,element,{profile='classic'}={}){
 checkProfile(profile);
 if(!ELEMENTS.includes(element))throw new RangeError('Unknown gauntlet attunement');
 const parts=[];
 const plate=(x,y,z,w,h,d,bevel,color,shape)=>{
  const s=new THREE.Shape(),points=shape.map(([a,b])=>[a*(w/2-bevel),b*(h/2-bevel)]);
  s.moveTo(...points[0]);for(const pt of points.slice(1))s.lineTo(...pt);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:d-2*bevel,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,steps:1,curveSegments:1});parts.push(g);
  g.translate(x,y,z-d/2+bevel);
  const c=new THREE.Color(color),p=g.attributes.position,colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++)colors.set([c.r,c.g,c.b],i*3);
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
 };
 const hex=[[-.65,-1],[.65,-1],[1,0],[.65,1],[-.65,1],[-1,0]];
 const shield=[[-.55,-1],[.55,-1],[1,-.25],[.8,.65],[.4,1],[-.4,1],[-.8,.65],[-1,-.25]];
 try{
  if(profile==='abyssForged'){
   // Forged fire uses an upward spearhead and warm narrow inlays;
   // earth uses a squat, faceted mineral shield. No glow or hitbox growth.
   if(element==='fire'){
    plate(0,-.15,.76,.92,.56,.14,.045,0x75351d,shield);
    const flame=[[-.54,-1],[.54,-1],[1,-.22],[0,1],[-1,-.22]];
    plate(0,-.15,.84,.48,.43,.07,.025,0xffbc64,flame);
    for(const x of [-.31,.31])plate(x,-.19,.84,.14,.27,.07,.025,0xc76a36,hex);
    for(const x of [-.48,-.16,.16,.48])plate(x,-.89,.575,.23,.16,.07,.025,0xa84424,hex);
   }else{
    plate(0,-.12,.79,1.08,.66,.24,.075,0x4c594d,shield);
    plate(0,-.12,.91,.48,.43,.10,.035,0xc1c0a0,hex);
    for(const x of [-.40,.40])plate(x,-.13,.86,.20,.42,.12,.04,0x819270,shield);
   }
  }else if(element==='fire'){
   // Tempered copper backing and three narrow hot-metal channels. No light,
   // particles or expanded strike envelope.
   plate(0,-.15,.76,.92,.56,.14,.045,0x803c22,shield);
   for(const x of [-.25,0,.25])plate(x,-.15,.84,.13,.39,.07,.025,0xe7a05b,hex);
   for(const x of [-.48,-.16,.16,.48])plate(x,-.89,.575,.23,.16,.07,.025,0xb65732,hex);
  }else{
   // Broad layered slate/bronze plate, contrasting mineral seams.
   plate(0,-.12,.79,1.08,.66,.24,.075,0x666a59,shield);
   plate(0,-.12,.91,.48,.43,.10,.035,0xb6b18a,hex);
   for(const x of [-.40,.40])plate(x,-.13,.86,.20,.42,.12,.04,0x8e9279,shield);
  }
  const g=mergeGeometries(parts,false);if(!g)throw Error('Attunement merge failed');
  try{
   const p=g.attributes.position;for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))>WAR_GAUNTLET_ART.maxRadius+1e-6)throw RangeError('Attunement exceeds wrist envelope');
   g.computeBoundingBox();g.computeBoundingSphere();return g;
  }catch(e){g.dispose();throw e;}
 }finally{for(const g of parts)g.dispose();}
}
export function createBridgeboundGauntletAttunement(THREE,mergeGeometries,warriorRoot,{profile='classic'}={}){
 checkProfile(profile);
 const hands=['left','right'].map(n=>warriorRoot?.getObjectByName('g15-gauntlet-'+n));
 if(hands.some(h=>!h?.isMesh||h.getObjectByName('g15-attunement')))throw RangeError('Expected unmodified bilateral gauntlets');
 const cache=new Map(),meshes=[],owned=[];let current=null,disposed=false;
 function dispose(){if(disposed)return;disposed=true;for(const m of meshes)m.removeFromParent();for(const r of owned)r.dispose();cache.clear();}
 try{
  // Neutral placeholder geometry is borrowed and never owned by this layer.
  const material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.45,roughness:.62});owned.push(material);
  for(const h of hands){const m=new THREE.Mesh(h.geometry,material);m.name='g15-attunement';m.visible=false;h.add(m);meshes.push(m);}
  return {
   setElement(element){
    if(disposed)throw Error('Attunement disposed');
    if(element!==null&&!ELEMENTS.includes(element))throw new RangeError('Unknown gauntlet attunement');
    if(element===current)return false;
    if(element!==null&&!cache.has(element)){const g=createGauntletAttunementGeometry(THREE,mergeGeometries,element,{profile});cache.set(element,g);owned.push(g);}
    for(const m of meshes){m.visible=element!==null;if(element!==null)m.geometry=cache.get(element);}
    current=element;return true;
   },
   get element(){return current;},
   dispose
  };
 }catch(e){dispose();throw e;}
}
