// Render-only metamorphosis. Only an accepted boss tier changes the target.
// Simulation seconds supplied by host; no attack timing or HP inference.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const validTier=t=>[1,2,3].includes(t);
const duration=.55;
const smooth=t=>{const u=clamp(t,0,1);return u*u*(3-2*u);};
const value=(s,t)=>s.from+(s.tier-1-s.from)*smooth((t-s.born)/duration);
export function sampleBossMetamorph(previous,{tier,time,reduced=false,reset=false}={}){
 if(!validTier(tier)||!Number.isFinite(time)||time<0)return null;
 const old=!reset&&previous&&validTier(previous.tier)&&[previous.from,previous.born,previous.time].every(Number.isFinite)&&previous.from>=0&&previous.from<=2&&previous.born<=previous.time&&previous.time<=time?previous:null;
 const track=!old||reduced?{tier,from:tier-1,born:time}:old.tier!==tier?{tier,from:value(old,time),born:time}:{tier,from:old.from,born:old.born};
 return Object.freeze({...track,time,weight:value(track,time)});
}
// Five stable slots. Geometry is shared; all centers follow a sampled body-local
// surface frame. Tier changes shape, not hit radius or warning footprints.
export const BOSS_ART_SLOTS=Object.freeze(['plate-left','plate-right','sac-left','sac-right','dorsal-core']);
export function bossMetamorphLayout(state,{sampleSurface,bossPose,reduced=false}={}){
 if(!state||!validTier(state.tier)||!Number.isFinite(state.weight)||typeof sampleSurface!=='function')return [];
 const w=clamp(state.weight,0,2),open=w/2,crest=reduced?1:clamp(Number.isFinite(bossPose?.crestScale)?bossPose.crestScale:1,1,1.75);
 const out=[];
 const add=(id,material,d,scale,offset,visible=true)=>{
  const frame=sampleSurface(d);
  if(!frame||![frame.root,frame.normal].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))||Math.abs(Math.hypot(...frame.normal)-1)>1e-5)throw new RangeError('Invalid boss surface frame');
  out.push({id,material,position:frame.root.map((v,i)=>v+frame.normal[i]*offset),axis:frame.normal.slice(),scale:scale.map(v=>Math.max(.01,v)),visible});
 };
 for(const side of [-1,1]){
  const label=side<0?'left':'right';
  add('plate-'+label,'armor',[side*(.43+.35*open),.55-.12*open,-.8],[5.4-1.2*open,2.6+open,6+1.5*open],.3);
  add('sac-'+label,'organ',[side*.38,.62,-.9],[3.6*open,(3+2*open)*open*crest,3.9*open],.5,open>.015);
 }
 add('dorsal-core','core',[0,.34,-1],[5*open,2.5*open,5*open],.5,open>.015);
 return out;
}
// Caller owns shared mesh geometry/materials; the rig owns exactly five nodes.
// No per-frame allocations of GPU resources. D may replace old boss ornaments.
export function createBossMetamorphRig({THREE,parent,geometry,materials}){
 const nodes=new Map(),up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3();let disposed=false;
 const tags=['armor','armor','organ','organ','core'];
 try{for(let i=0;i<BOSS_ART_SLOTS.length;i++){const id=BOSS_ART_SLOTS[i],node=new THREE.Mesh(geometry,materials[tags[i]]);node.visible=false;nodes.set(id,node);parent.add(node);}}
 catch(e){for(const n of nodes.values())parent.remove(n);throw e;}
 function clear(){for(const n of nodes.values())n.visible=false;}
 return {update(state,options={}){
  if(disposed)throw Error('Boss metamorph rig disposed');
  const layout=options.visible===false?[]:bossMetamorphLayout(state,options);clear();
  for(const p of layout){const m=nodes.get(p.id);m.position.set(...p.position);m.scale.set(...p.scale);m.quaternion.setFromUnitVectors(up,axis.set(...p.axis));m.visible=p.visible;}
  return layout;
 },clear,dispose(){if(disposed)return;disposed=true;for(const n of nodes.values())parent.remove(n);nodes.clear();}};
}
