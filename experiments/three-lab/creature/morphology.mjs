// Render-only anatomy recipes. Ranks are read from authoritative progression.
const WEAPONS = ['spit','slappy','bubble','wiring','shock','slobber','acid'];
const PASSIVES = ['speed','health','attack'];
export const MORPH_KEYS = Object.freeze([...WEAPONS,...PASSIVES]);

function readRanks(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new TypeError('Expected progression snapshot');
  const ranks = {};
  for (const id of MORPH_KEYS) {
    const n = p[id] === undefined ? 0 : p[id], max = WEAPONS.includes(id) ? 5 : 3;
    if (!Number.isInteger(n) || n < 0 || n > max) throw new RangeError('Invalid visual rank: '+id);
    ranks[id] = n;
  }
  if (ranks.shock && (ranks.bubble || ranks.wiring)) throw new RangeError('Conflicting fusion snapshot');
  if(ranks.slobber&&(ranks.spit||ranks.slappy)) throw new RangeError('Conflicting Slobber snapshot');
  if(ranks.acid&&(ranks.spit||ranks.bubble||ranks.shock||ranks.slobber))throw new RangeError('Conflicting Acid snapshot');
  return ranks;
}

// Details are decorative lobes/plates/nodes, NOT independently firing organs.
// Offsets and scales are in unscaled parent-organ local coordinates, in world units.
const detail = (id, shape, offset, scale, material) => ({id,shape,offset,scale,material});
function organ(id, socket, neck, rank, shape, scale, material, details) {
  return {id,socket,neck,rank,shape,scale,material,neckSize:1+.12*(rank-1),details};
}
function gland(r) {
  const d=[];
  if(r>=2) d.push(detail('ridge','ridge',[0,6,0],[2.5,2.7,2.5],'skin'));
  if(r>=3) d.push(detail('lobe-left','lobe',[-6,1,0],[3,3,2.5],'gland'));
  if(r>=4) d.push(detail('lobe-right','lobe',[6,2,0],[3,3,2.5],'gland'));
  if(r>=5) d.push(detail('crown','ridge',[0,8,0],[3,2,2.5],'skin'));
  return organ('spit','gland','gland',r,r>=3?'lobed-gland':'gland',[5+.5*r,5+.7*r,5+.3*r],'gland',d);
}
function arm(r) {
  const d=[];
  if(r>=2) d.push(detail('knuckle','plate',[0,6,0],[3,2,2.5],'skin'));
  if(r>=3) d.push(detail('side-lobe','lobe',[6,0,0],[3,3,2],'skin'));
  if(r>=4) d.push(detail('guard','plate',[-6,0,0],[3,3,2],'skin'));
  if(r>=5) d.push(detail('crest','ridge',[0,7,0],[3,2,3],'skin'));
  return organ('slappy','armRight','arm',r,r>=3?'club':'fist',[4+.8*r,4+.6*r,4+.4*r],'skin',d);
}
function gut(r, shock) {
  const m=shock?'charged':'bubble',d=[];
  if(r>=2) d.push(detail('rib','ridge',[0,9,0],[5,3,4],'skin'));
  if(r>=3) d.push(detail('sac-left','lobe',[-7,1,0],[4,4,3],m));
  if(r>=4) d.push(detail('sac-right','lobe',[7,2,0],[4,4,3],m));
  if(r>=5) d.push(detail('mantle','plate',[0,11,0],[5,2,4],'skin'));
  if(shock) d.push(detail('conductor','node',[0,10,0],[2,2,2],'electric'));
  return organ(shock?'shock-gut':'bubble','gut','gut',r,shock?'resonator':r>=3?'lobed-sac':'sac',[7+.45*r,8+.7*r,7+.4*r],m,d);
}
function antenna(r, side, shock) {
  const sign=side==='Left'?-1:1,d=[];
  if(r>=2) d.push(detail('node','node',[sign*3.5,-1,0],[1.4,1.4,1.4],'electric'));
  if(r>=3) d.push(detail('branch','spur',[sign*4,0,0],[1.5,3,1],'skin'));
  if(r>=4) d.push(detail('branch-node','node',[sign*4,3,0],[1.2,1.2,1.2],'electric'));
  if(r>=5) d.push(detail('collar','ridge',[0,-5,0],[2.2,1.5,2.2],'skin'));
  return organ((shock?'shock-':'wiring-')+side.toLowerCase(),'antenna'+side,'antenna',r,r>=3?'branched-tip':'tip',[3+.25*r,3+.5*r,3+.25*r],'electric',d);
}

// Body multipliers are relative to the unmodified anatomy profile. Apply once;
// replace the previous health expansion if adopted, don't stack both.
export function creatureMorphology(progression) {
  const ranks=readRanks(progression), organs=[];
  if(ranks.spit) organs.push(gland(ranks.spit));
  if(ranks.slappy) organs.push(arm(ranks.slappy));
  if(ranks.slobber){
    const a=arm(ranks.slobber),g=gland(ranks.slobber);
    organs.push({...a,id:'slobber-arm'});
    organs.push({...g,id:'slobber-gland',neckSize:.55+.06*(ranks.slobber-1)});
  }
  if(ranks.bubble) organs.push(gut(ranks.bubble,false));
  if(ranks.acid){const a=gut(ranks.acid,false);organs.push({...a,id:'acid-gut',shape:'acid-sac',material:'acid',details:a.details.map(d=>({...d,material:d.material==='bubble'?'acid':d.material}))});}
  if(ranks.shock) organs.push(gut(ranks.shock,true));
  const electric=ranks.shock||ranks.wiring;
  if(electric) for(const side of ['Left','Right']) organs.push(antenna(electric,side,!!ranks.shock));
  const {health,speed,attack}=ranks;
  return {ranks,organs,body:{scale:[1+.06*health,1+.035*health,1+.06*health],skinPlates:health,legTaper:1-.06*speed,legBands:speed,nerveRidges:attack}};
}

// Stable identity allows the renderer to retain nodes between rank upgrades.
// Fusion removes consumed IDs and adds new IDs; no speculative recipe resolution.
export function morphologyDelta(previous,next) {
  const a=new Map(previous.organs.map(o=>[o.id,o])),b=new Map(next.organs.map(o=>[o.id,o]));
  return {added:next.organs.filter(o=>!a.has(o.id)).map(o=>o.id),removed:previous.organs.filter(o=>!b.has(o.id)).map(o=>o.id),changed:next.organs.filter(o=>a.has(o.id)&&a.get(o.id).rank!==o.rank).map(o=>o.id),bodyChanged:JSON.stringify(previous.body)!==JSON.stringify(next.body)};
}
