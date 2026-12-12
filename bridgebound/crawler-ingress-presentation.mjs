// C08 actual model; caller supplies owner-reviewed B ingress sampler.
// No invented active pose, targetability, admission or simulation authority.
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundCrawler} from '../experiments/three-lab/creature/bridgebound-crawler-model.mjs';
export function createCrawlerIngressPresentation(THREE,scene,layout,sample,{reduced=false}={}){
 if(typeof sample!=='function')throw TypeError('Ingress sampler required');
 const entries=new Map(layout.entries.map(e=>[e.index,e])),models=new Map();
 let runId=null,disposed=false,frames=0,admissions=0;
 function reset(){for(const model of models.values())model.dispose();models.clear();runId=null;frames=admissions=0;}
 function update(s){
   if(disposed)return new Set();
   if(s?.runId!==runId){reset();runId=s?.runId??null;}
   const visible=new Set();
   if(s?.status==='running'){
     for(const a of s.creatures){
       if(a.state==='active'||a.state==='queued')continue;
       const f=sample(s,a.id,entries.get(a.anchor),{scale:.65,reduced});
       if(!f)throw Error('Unsupported ingress frame');
       let model=models.get(a.id);
       if(!model){model=createBridgeboundCrawler(THREE,mergeGeometries);scene.add(model.root);models.set(a.id,model);}
       if(!model.update(f))throw Error('Invalid crawler geometry frame');
       visible.add(a.id);frames++;
     }
   }
   for(const [id,model] of models)if(!visible.has(id)){
     if(s?.creatures.some(a=>a.id===id&&a.state==='active'))admissions++;
     model.dispose();models.delete(id);
   }
   return visible;
 }
 function dispose(){if(disposed)return;reset();disposed=true;}
 return {update,reset,dispose,diagnostics:()=>({frames,admissions,visible:models.size})};
}
