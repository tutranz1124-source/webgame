// Deterministic, render-only torso sculpt. No random seeds or gameplay writes.
import { sculptPoint,heroFormSampler,normalizeHeroForm } from '../anatomy.mjs';
import {creatureMorphology,MORPH_KEYS,VISUAL_RANK_CAPS} from './morphology.mjs';
import {humanoidTorsoPoint} from './hero-humanoid-study.mjs';

const KEYS=MORPH_KEYS;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const unit=(x,y,z)=>{const d=Math.hypot(x,y,z);return [x/d,y/d,z/d];};
const regions=[
  ['spit',unit(1,.45,.1),.15,5],
  ['slappy',unit(1,.1,.1),.19,6],
  ['slobber',unit(1,.1,.1),.21,6],
  ['bubble',unit(-1,.15,-.65),.24,4],
  ['acid',unit(-1,.15,-.65),.27,4],
  ['wiring',unit(-.35,1,0),.07,5],
  ['wiring',unit(.35,1,0),.045,5],
  ['shock',unit(-1,.15,-.65),.19,4],
  ['shock',unit(-.35,1,0),.10,5],
  ['shock',unit(.35,1,0),.07,5],
  ['attack',unit(.2,.4,-1),.08,5],
  ['handshake',unit(1,.1,.1),.19,6],['neural',unit(1,.45,.1),.20,5],
  ['kinetic',unit(1,.1,.1),.23,5],['fortress',unit(-1,.15,-.65),.28,4],
  ['tendril',unit(1,.18,-.22),.19,5],['bone',unit(0,.48,-1),.16,4],
  ['bioelectricHorn',unit(.85,.70,-.25),.06,8],['toxicGlands',unit(0,.65,-1),.08,8],['parasiteSeeds',unit(-.85,.70,-.25),.10,7],['acidTrail',unit(.72,-.12,-1),.13,6],['membrane',unit(0,-.15,-1),.08,3],['regeneration',unit(-.72,-.25,-.5),.07,5]
];

// Pass the authoritative ranks (or morphology.ranks). Capture once per change.
// Sampler uses unit-sphere inputs, as does the existing sculptPoint.
export function createBodySurface(ranks,{heroDetail=false,heroForm='classic',heroTorsoStudy='baseline'}={}) {
  if (!ranks||typeof ranks!=='object'||Array.isArray(ranks)) throw new TypeError('Expected ranks');
  const valid=creatureMorphology(ranks).ranks;
  const r={};
  for(const k of KEYS) {
    const v=valid[k],max=VISUAL_RANK_CAPS[k];
    if(!Number.isInteger(v)||v<0||v>max) throw new RangeError('Invalid visual rank: '+k);
    r[k]=v/max;
  }
  if(r.shock&&(r.bubble||r.wiring)) throw new RangeError('Conflicting fusion snapshot');
  if(r.slobber&&(r.spit||r.slappy)) throw new RangeError('Conflicting Slobber snapshot');
  if(r.acid&&(r.spit||r.bubble||r.shock||r.slobber))throw new RangeError('Conflicting Acid snapshot');
  r.retainedHealth=r.fortress>0?1:r.health;r.retainedSpeed=r.kinetic>0?1:r.speed;
  return surfaceFromWeights(r,heroDetail===true,heroForm,heroTorsoStudy);
}

// Cosmetic fractional weights are not accepted gameplay ranks. Mixed source/target
// fusion weights exist only inside a bounded render transition.
function surfaceFromWeights(weights,heroDetail=false,heroForm='classic',heroTorsoStudy='baseline'){
  const form=heroDetail?normalizeHeroForm(heroForm):'classic',baseSculpt=heroDetail?heroFormSampler(form):sculptPoint;
  const integrated=heroDetail&&form==='athletic'&&heroTorsoStudy==='integrated';
  const r=Object.freeze({...weights});
  const active=regions.filter(([k])=>r[k]>0).map(([k,dir,amp,power])=>[dir,amp*r[k],power]);
  const key=[...KEYS,'retainedHealth','retainedSpeed'].map(k=>r[k]).join(':');
  const sculpt=(x,y,z,kind)=>{
    const base=baseSculpt(x,y,z,kind);
    if(kind!=='player') return base;
    let bulge=0;
    for(const [[dx,dy,dz],amp,power] of active) {
      const weight=clamp((1+x*dx+y*dy+z*dz)*.5,0,1);
      bulge+=amp*weight**power;
    }
    // Passive shape bias only; uniform health scaling is handled by morphology.
    const retained=effectiveBodyTraits(r);
    const waist=.06*retained.speed*(1-y*y),shell=.045*retained.health*(x*x-z*z);
    const f=1+clamp(bulge-waist+shell,-.08,.32);
    return (integrated?humanoidTorsoPoint(base,x,y,z):base).map(v=>v*f);
  };
  return Object.freeze({key:heroDetail?'hero:'+(form==='classic'?'':form+':')+(integrated?'integrated:':'')+key:key,sculpt,weights:r,...(integrated?{heroTorsoStudy:'integrated'}:{}),...(heroDetail?{heroDetail:true,...(form==='classic'?{}:{heroForm:form})}:{})});
}

export function blendBodySurfaces(from,to,progress){
 if(!Number.isFinite(progress))throw new RangeError('Invalid surface progress');
 if(Boolean(from.heroDetail)!==Boolean(to.heroDetail)||(from.heroForm??'classic')!==(to.heroForm??'classic')||(from.heroTorsoStudy??'baseline')!==(to.heroTorsoStudy??'baseline'))throw new RangeError('Cannot blend different torso art modes');
 if(progress<=0)return from;if(progress>=1)return to;
 const weights={};for(const k of [...KEYS,'retainedHealth','retainedSpeed'])weights[k]=from.weights[k]+(to.weights[k]-from.weights[k])*progress;
 return surfaceFromWeights(weights,from.heroDetail===true,from.heroForm,from.heroTorsoStudy);
}
// The passive is retained throughout source-to-fusion morph, regardless of
// transferred weapon rank. Blend the effective traits, not result rank weights.
export function effectiveBodyTraits(weights){
 return {health:clamp(weights.retainedHealth??(weights.health||0),0,1),speed:clamp(weights.retainedSpeed??(weights.speed||0),0,1)};
}
export function bodyVisual(plan,surface){
 const {health:h,speed:s}=effectiveBodyTraits(surface.weights);
 return {...plan.body,scale:[1+.18*h,1+.105*h,1+.18*h],legTaper:1-.18*s};
}
