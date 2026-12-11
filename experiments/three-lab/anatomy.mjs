// Shared art direction: asymmetric silhouettes, tapered flesh and recessed faces.
// Pure helpers are independent of WebGL; the renderer owns shared geometry resources.
const profiles={
 player:{seed:1,pear:.16,lean:.13,lobes:.085,belly:.13,roughness:.38,core:[12,15,10],jaw:[7,3,3]},
 enemy:{seed:2,pear:.22,lean:-.12,lobes:.10,belly:.08,roughness:.53,core:[10,14,9],jaw:[6,3,3]},
 biter:{seed:3,pear:-.13,lean:.18,lobes:.09,belly:.16,roughness:.43,core:[14,13,12],jaw:[9,4,4]},
 intern:{seed:4,pear:-.20,lean:-.08,lobes:.06,belly:.08,roughness:.33,core:[10,15,9],jaw:[4,2.5,2]},
 reject:{seed:5,pear:.12,lean:.20,lobes:.14,belly:.20,roughness:.48,core:[15,16,13],jaw:[9,4,4]},
 professor:{seed:6,pear:-.15,lean:-.17,lobes:.16,belly:.12,roughness:.43,core:[15,18,13],jaw:[8,3.5,3.8]},
 swarm:{seed:7,pear:-.2,lean:.22,lobes:.1,belly:.04,roughness:.58,core:[10,9,14],jaw:[6,2.8,4]},
 armored:{seed:8,pear:.08,lean:-.06,lobes:.04,belly:.1,roughness:.8,core:[19,17,15],jaw:[7,2.8,3]},
 toxic:{seed:9,pear:.32,lean:.10,lobes:.25,belly:.24,roughness:.3,core:[14,18,14],jaw:[5,4,4]},
 support:{seed:10,pear:-.22,lean:-.14,lobes:.12,belly:.15,roughness:.34,core:[10,19,11],jaw:[4,2.5,3]}
};
export function anatomyProfile(kind){return profiles[kind]||profiles.enemy;}
// Soft sculpted muscle volumes; directions align with the existing body-local
// sockets. No extra mesh or changed rig dimensions. Keep the surface continuous.
const anatomyVolumes=Object.freeze({
 player:[[.75,.30,.10,.16,5],[-.72,.26,.08,.12,5],[0,-.45,.80,.10,4],[0,.55,-.8,.13,5]],
 enemy:[[.70,.25,0,.10,5],[-.70,.25,0,.09,5],[0,-.45,.8,.13,4]],
 biter:[[.70,.15,.55,.18,5],[-.70,.15,.55,.18,5],[0,-.35,.9,.11,4]],
 intern:[[0,.75,-.65,.15,5],[0,-.4,.85,.09,5]],
 reject:[[.8,.4,0,.18,4],[-.8,.4,0,.18,4],[0,.75,-.65,.16,5]],
 professor:[[.65,.6,0,.16,4],[-.65,.6,0,.13,4],[0,.9,-.4,.19,5]],
 swarm:[[.6,0,-.8,.12,5],[-.6,0,-.8,.12,5]],
 armored:[[.8,.35,-.4,.16,4],[-.8,.35,-.4,.16,4],[0,.75,-.65,.17,4]],
 toxic:[[0,-.45,-.85,.18,4],[.7,.3,-.5,.12,5],[-.7,.3,-.5,.12,5]],
 support:[[.6,.5,-.6,.14,5],[-.6,.5,-.6,.14,5],[0,.7,.65,.08,5]]
});
const volumes=Object.fromEntries(Object.entries(anatomyVolumes).map(([k,list])=>[k,list.map(([x,y,z,a,p])=>{const d=Math.hypot(x,y,z);return [x/d,y/d,z/d,a,p];})]));
export function muscleRelief(x,y,z,kind){
 let value=0;
 for(const [dx,dy,dz,a,p] of (volumes[kind]||volumes.enemy))value+=a*Math.max(0,Math.min(1,(1+x*dx+y*dy+z*dz)*.5))**p;
 // Recess the front cheeks around the existing eye/mouth plane.
 const cheek=.055*Math.max(0,z)**4*Math.max(0,1-Math.abs(y-.22)*2)*Math.max(0,1-Math.abs(x)*1.8);
 return Math.min(.22,value)-cheek;
}
// Frozen G08 shape reference for before/after comparison.
export function sculptPointG08(x,y,z,kind){
 const p=anatomyProfile(kind),angle=Math.atan2(z,x),belt=Math.max(0,1-y*y);
 const radius=1-p.pear*y+p.lobes*belt*Math.sin(angle*3+p.seed+y*2)+muscleRelief(x,y,z,kind)*belt;
 return [x*radius+p.lean*y*y, y*(1+.035*Math.sin(angle*2+p.seed)*belt),z*radius+p.belly*Math.max(0,-y)*belt];
}
// Continuous anatomical volumes instead of attached spheres. +Z is the face.
// Tuple: upper rib width, waist taper, pelvic width, dorsal arch, lower flank.
const silhouetteProfiles=Object.freeze({
 player:[.20,.13,.13,.19,.08],enemy:[.12,.08,.14,.12,.10],
 biter:[.26,.11,.07,.12,.04],intern:[.08,.15,.07,.17,.03],
 reject:[.25,.07,.19,.21,.13],professor:[.24,.16,.11,.26,.08],
 swarm:[.09,.14,.07,.21,.03],armored:[.28,.06,.22,.24,.10],
 toxic:[.08,.04,.23,.21,.16],support:[.15,.19,.06,.24,.04]
});
const smooth01=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
const bell=(y,center,width)=>Math.exp(-(((y-center)/width)**2));
// Dorsal surface grooves distinguish existing enemy roles without new meshes.
// A smooth rear-only mask preserves the face, poles, and lateral test plane.
export function enemyDorsalRelief(x,y,z,kind){
 const mask=smooth01((-z-.45)/.45)*Math.max(0,1-y*y);
 if(mask===0)return 0;
 const wave=v=>(.5+.5*Math.cos(v))**3;
 let groove=0;
 switch(kind){
  case 'biter':groove=.065*wave(12*y+5*Math.abs(x));break;
  case 'intern':groove=.045*wave(14*x);break;
  case 'reject':groove=.065*wave(9*y+6*x);break;
  case 'swarm':groove=.08*wave(20*y);break;
  case 'armored':groove=.075*Math.max(wave(12*y),wave(10*x));break;
  case 'toxic':groove=.06*wave(10*x+4*Math.sin(8*y));break;
  case 'support':groove=.055*wave(13*x-7*y);break;
 }
 return mask*groove;
}
export function sculptPoint(x,y,z,kind){
 const p=sculptPointG08(x,y,z,kind);
 const [rib,waist,pelvis,arch,flank]=silhouetteProfiles[kind]||silhouetteProfiles.enemy;
 // Fade out deformation at fixed player face plane and poles; retain rig scale.
 const side=1-smooth01((z-.02)/.43),belt=Math.max(0,1-y*y),back=smooth01((-z-.05)/.65);
 const shoulder=bell(y,.46,.32),mid=bell(y,-.02,.28),hips=bell(y,-.49,.29);
 const width=(rib*shoulder-waist*mid+pelvis*hips)*side*belt;
 const depth=(arch*bell(y,.36,.48)*back+flank*hips*side)*belt;
 const relief=enemyDorsalRelief(x,y,z,kind);
 return [p[0]*(1+width),p[1],p[2]*(1+depth)*(1-relief)];
}
// Premium player-only torso surface. Broad musculature is sculpted into the
// original continuous skin; no new meshes, collision or rig dimensions.
// Front facial plane and poles remain exact. Mutations sample this same surface.
export function heroTorsoPoint(x,y,z,kind='player'){
 const p=sculptPoint(x,y,z,kind);
 if(kind!=='player'||z>=.45||Math.abs(y)>=1)return p;
 const mask=(1-smooth01((z-.02)/.43))*Math.max(0,1-y*y);
 const flank=x*x,back=smooth01((-z-.08)/.72);
 const shoulder=bell(y,.43,.27),waist=bell(y,-.08,.24),hip=bell(y,-.48,.25);
 const scapula=bell(Math.abs(x),.46,.27)*bell(y,.36,.32)*back;
 const spinal=bell(x,0,.21)*bell(y,.15,.61)*back;
 const width=mask*(.105*shoulder+.06*hip-.055*waist)*(.45+.55*flank);
 const depth=mask*(.075*scapula-.045*spinal+.055*hip*back);
 return [p[0]*(1+width),p[1],p[2]*(1+depth)];
}
// G13 shape-language studies. Distinct broad volumes rather than fine detail.
// Preserve the front attachment plane and poles; torso/socket users must share
// this sampler. The selected study is an art mode, not a gameplay mutation.
export const HERO_FORM_STUDIES=Object.freeze(['athletic','armored','asymmetric']);
export function normalizeHeroForm(value){return HERO_FORM_STUDIES.includes(value)?value:'classic';}
export function heroFormPoint(x,y,z,kind='player',form='classic'){
 const p=heroTorsoPoint(x,y,z,kind);
 form=normalizeHeroForm(form);
 if(kind!=='player'||form==='classic'||z>=.45||Math.abs(y)>=1)return p;
 const mask=(1-smooth01((z-.02)/.43))*Math.max(0,1-y*y);
 const upper=bell(y,.43,.34),waist=bell(y,-.08,.34),hip=bell(y,-.48,.28);
 const back=smooth01((-z-.04)/.66);
 let w=0,d=0;
 switch(form){
  case 'athletic':
   w=.13*upper-.29*waist-.09*hip;
   d=back*(.055*upper-.16*waist-.06*hip);break;
  case 'armored':
   w=.16*upper-.17*waist+.06*hip;
   d=back*(.13*upper-.07*waist+.025*hip);break;
  case 'asymmetric':
   // Blend across the sagittal plane: base lean means p[0] is not zero
   // at x=0, and a hard sign branch also jumps on the dorsal surface.
   {const side=smooth01((x+.25)/.50);
    w=(.025+.125*side)*upper-.20*waist+(.10-.17*side)*hip;
    d=back*((.025+.085*side)*upper-.10*waist);}
   break;
 }
 const q=[p[0]*(1+mask*w),p[1],p[2]*(1+mask*d)];
 // Bound lateral expansion relative to the pre-existing hero radial envelope.
 // Retain Y exactly; no translation or scale of the actor or its collision.
 const cap=Math.sqrt(Math.max(0,1.58**2-q[1]**2)),r=Math.hypot(q[0],q[2]);
 if(r>cap&&r>0){q[0]*=cap/r;q[2]*=cap/r;}
 return q;
}
export function heroFormSampler(form='classic'){
 const selected=normalizeHeroForm(form);
 return (x,y,z,kind)=>heroFormPoint(x,y,z,kind,selected);
}
// G13 minimalist enemies: large, low-frequency contractions only. Preserve
// frontal facial plane, axial poles, actor scale and topology; never use this
// art surface as a gameplay collision or movement envelope.
export const MINIMAL_ENEMY_KINDS=Object.freeze(['enemy','biter','intern','reject','swarm','armored','toxic','support']);
// Upper, middle, lower flank contraction; rear depth contraction by band.
const minimalProfiles=Object.freeze({
 enemy:[.15,.045,.025,.16,.08,.03], // low pear
 biter:[.02,.02,.18,.025,.02,.18], // forward wedge
 intern:[.20,.17,.18,.16,.18,.20], // narrow spindle
 reject:[.02,.015,.025,.10,.045,.12], // broad barrel
 swarm:[.12,.19,.14,.025,.015,.025], // narrow, long beetle
 armored:[.035,.01,.07,.04,.01,.08], // heavy rounded block
 toxic:[.18,.025,.025,.20,.02,.02], // bottom-heavy reservoir
 support:[.10,.22,.20,.08,.19,.18] // broad crest, narrow stem
});
export function minimalEnemyPoint(x,y,z,kind){
 const p=sculptPoint(x,y,z,kind);
 if(!Object.hasOwn(minimalProfiles,kind)||z>=.45||Math.abs(y)>=1)return p;
 const [u,m,l,du,dm,dl]=minimalProfiles[kind],mask=(1-smooth01((z-.02)/.43))*Math.max(0,1-y*y);
 const upper=bell(y,.48,.32),middle=bell(y,0,.32),lower=bell(y,-.48,.32);
 const back=smooth01((-z-.03)/.55);
 const width=Math.min(.22,u*upper+m*middle+l*lower);
 const depth=Math.min(.22,du*upper+dm*middle+dl*lower);
 return [p[0]*(1-mask*width),p[1],p[2]*(1-mask*back*depth)];
}
// Lathe profile for a unit-length tapered flesh segment; overlaps adjacent joints.
export function limbProfile(t){
 const u=Math.max(0,Math.min(1,t));
 return (.94-.32*u)*(1-.16*Math.sin(Math.PI*u))+.10*Math.sin(Math.PI*u*2);
}
// Cosmetic secondary motion is deterministic in simulation time and disabled in reduced mode.
export function fleshMotion(t,id,charge,release,reduced){
 const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
 const c=clamp(charge),r=clamp(release),time=Number.isFinite(t)?t:0,seed=Number.isFinite(id)?id:0;
 return reduced?{breath:0,jiggle:0,blink:1}:{breath:Math.sin(time*3.2+seed)*.035,jiggle:Math.sin(time*26+seed)*r*.10,blink:1-.87*Math.pow(Math.max(0,Math.cos(time*1.8+seed*1.7)),100)};
}
