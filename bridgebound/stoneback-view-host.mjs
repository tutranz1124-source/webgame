// D-owned resource lifecycle adapter for isolated, receipt-linked Stoneback review.
// A owns snapshots/events, B owns presentation, C owns actual geometry.
// Inject the approved B functions and a C-compatible view factory; no game mutation.
export function createStonebackViewHost({advance,sampleDeath,createView,options}){
 if(typeof advance!=='function'||typeof sampleDeath!=='function'||typeof createView!=='function'||!options)throw TypeError('Invalid Stoneback dependencies');
 const views=new Map();
 let state=null,previous=null,disposed=false,faulted=false,terminalAge=0,created=0,removed=0,peak=0;
 function release(id){const v=views.get(id);if(!v)return;views.delete(id);removed++;v.dispose();}
 function clear(){for(const id of [...views.keys()])release(id);}
 function reset(){
  clear();state=null;previous=null;terminalAge=0;faulted=false;created=removed=peak=0;
 }
 function requireView(id){
  let v=views.get(id);
  if(!v){
   v=createView(id);
   if(!v||typeof v.dispose!=='function'||typeof v.active!=='function'||typeof v.ingress!=='function'||typeof v.death!=='function'){
    v?.dispose?.();throw Error('Invalid Stoneback view');
   }
   views.set(id,v);created++;peak=Math.max(peak,views.size);
  }
  return v;
 }
 function project(active,ingress,deaths){
  const rows=new Map();
  function add(id,kind,row){
   if(!Number.isSafeInteger(id)||id<=0||rows.has(id))throw Error('Invalid or duplicate Stoneback actor');
   rows.set(id,{kind,row});
  }
  for(const r of active)add(r.actorId,'active',r);
  for(const r of ingress)add(r.actorId,'ingress',r);
  for(const r of deaths)if(r?.visible)add(r.actorId,'death',r);
  // Evict before allocation, so the resource bound is not exceeded even on transitions.
  for(const id of [...views.keys()])if(!rows.has(id))release(id);
  for(const [id,{kind,row}] of rows){
   if(requireView(id)[kind](row)!==true)throw Error('Rejected Stoneback '+kind+' view');
  }
 }
 function fail(error){faulted=true;clear();throw error;}
 function step(snapshot,events){
  if(disposed||faulted)throw Error('Stoneback host unavailable');
  if(!snapshot||!Array.isArray(events))throw TypeError('Invalid tick');
  try{
   if(state&&snapshot.runId!==state.runId)reset();
   // Checkpoint restore starts a new empty visual epoch at the saved tick.
   // Seed only the presentation state; no fake ingress, damage or receipt.
   if(!state&&!previous&&snapshot.checkpointRestored===true&&snapshot.tick>0&&snapshot.status==='running'&&snapshot.creatures.length===0&&events.length===0){
    state={runId:snapshot.runId,tick:snapshot.tick,cursor:0,gap:false,reduced:!!options.reduced,active:[],ingress:[],deaths:[],hits:[],...(options.turnSmoothing?{turnSmoothing:true}:{})};
    previous=snapshot;terminalAge=0;
    return {state,active:[],ingress:[],deaths:[],accepted:[],interruptions:[],captured:[],gap:false};
   }
   const old=state;
   const result=advance(old,previous,snapshot,events,options);
   if(!result||result.gap)throw Error('Stoneback receipt continuity failure');
   if(old&&old.tick===snapshot.tick)return result; // B validated replay; never allocate again.
   project(result.active,result.ingress,result.deaths);
   state=result.state;previous=snapshot;terminalAge=0;
   return result;
  }catch(e){return fail(e);}
 }
 // Age only the existing B captures after a true terminal snapshot. No extra receipt,
 // no new actor, no call to the core. Caller controls focus/pause and seconds.
 function advanceTerminal(seconds){
  if(disposed||faulted||previous?.status!=='defeat'||!Number.isFinite(seconds)||seconds<=0||!views.size)return false;
  try{
   terminalAge+=Math.min(seconds,.1)*60;
   const deaths=state.deaths.map(c=>sampleDeath(c,state.tick-c.tick+terminalAge,{reduced:state.reduced}));
   project([],[],deaths);return true;
  }catch(e){return fail(e);}
 }
 function dispose(){if(disposed)return;reset();disposed=true;}
 return Object.freeze({step,advanceTerminal,reset,dispose,diagnostics:()=>({runId:state?.runId??null,tick:state?.tick??null,cursor:state?.cursor??0,live:views.size,created,removed,peak,faulted,disposed,terminalAge})});
}
