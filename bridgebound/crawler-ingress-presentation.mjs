// D lifecycle only. B supplies poses; C supplies model; A owns admission and combat.
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundCrawler} from '../experiments/three-lab/creature/bridgebound-crawler-model.mjs';
const MAX_IDLE_MODELS=4;
export function createCrawlerIngressPresentation(THREE,scene,layout,sample,{rules=null,reduced=false,activeSampler=null}={}){
 if(typeof sample!=='function'||(activeSampler!==null&&(typeof activeSampler!=='function'||!rules)))throw TypeError('Invalid crawler sampler');
 const entries=new Map(layout.entries.map(e=>[e.index,e])),models=new Map(),idleModels=[],visible=new Set();
 let runId=null,tick=-1,disposed=false,frames=0,admissions=0,activeFrames=0,contactFrames=0,reactionFrames=0,created=0,removed=0,jawFrames=0;
 function releaseIdle(){for(const model of idleModels)model.dispose();idleModels.length=0;}
 function reset(){for(const row of models.values())row.model.dispose();models.clear();releaseIdle();runId=null;tick=-1;visible.clear();frames=admissions=activeFrames=contactFrames=reactionFrames=created=removed=jawFrames=0;}
 function update(s,reactionState=null){
   if(disposed)return new Set();
   if(!s){reset();return new Set();}
   if(s.runId!==runId||s.tick<tick){reset();runId=s.runId;}
   if(s.tick===tick)return new Set(visible);
   tick=s.tick;visible.clear();
   if(s.status==='running'){
     for(const a of s.creatures){
       if(a.state==='queued')continue;
       let row=models.get(a.id),f,state=null;
       if(a.state==='active'){
         if(!activeSampler)continue;
         const result=activeSampler(row?.state??null,{snapshot:s,actorId:a.id,rules,reactionState,idleHeading:row?.yaw??0,scale:.65,reduced});
         if(!result)throw Error('Unsupported active crawler frame');
         f=result.frame;state=result.state;
         if(row&&row.phase!=='active')admissions++;
         activeFrames++;if(f.jawOpen>0)jawFrames++;
         if(f.phase==='contact')contactFrames++;
         if(f.reactionEventId!=null)reactionFrames++;
       }else{
         f=sample(s,a.id,entries.get(a.anchor),{scale:.65,reduced});
         if(!f)throw Error('Unsupported ingress frame');
         frames++;
       }
       if(!row){
         const model=idleModels.pop()??createBridgeboundCrawler(THREE,mergeGeometries);
         // Only the mesh rig is recycled. Each actor gets its own sampler history.
         row={model,state:null,yaw:0,phase:null};models.set(a.id,row);created++;
         scene.add(model.root);
       }
       if(!row.model.update(f))throw Error('Invalid crawler geometry frame');
       row.state=state;row.frame=f;row.yaw=f.yaw;row.phase=a.state;visible.add(a.id);
     }
   }
   for(const [id,row] of models)if(!visible.has(id)){
     if(s.status==='running'&&row.phase!=='active'&&s.creatures.some(a=>a.id===id&&a.state==='active'))admissions++;
     const model=row.model;
     if(s.status==='running'&&idleModels.length<MAX_IDLE_MODELS){
       model.root.visible=false;model.root.removeFromParent();idleModels.push(model);
     }else model.dispose();
     models.delete(id);removed++;
   }
   if(s.status!=='running')releaseIdle();
   return new Set(visible);
 }
 function dispose(){if(disposed)return;reset();disposed=true;}
 return {update,reset,dispose,poseRows:()=>[...models].filter(([,row])=>row.phase==='active').map(([actorId,row])=>({actorId,frame:row.frame})),diagnostics:()=>({frames,admissions,visible:models.size,activeFrames,contactFrames,reactionFrames,created,removed,jawFrames})};
}
