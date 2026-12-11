// Canonical archive transactions under the existing exclusive profile owner.
// No simulation, wallet or legacy journal mutations. Construct only with an
// archive session opened over that owner's guarded storage.
const terminal=new Set(['victory','defeat','abandoned']);
export function createArchiveRunHost({profile, opened, practice=false}){
  const archive=practice?null:opened?.ok===true?opened.session:null;
  let binding=null, receipt=null, failure=null, busy=false;
  const usable=()=>profile?.ok===true&&profile.active===true&&profile.session?.status==='ready';
  const unavailable=()=>practice?'practice':!usable()?'save-blocked':!archive?'archive-unavailable':null;
  // Reentrant storage hooks must not start another transaction.
  function execute(operation){
    if(busy)return 'busy';
    const blocked=unavailable();if(blocked)return blocked;
    busy=true;try{return operation();}finally{busy=false;}
  }
  function persist(){
    if(!binding||!receipt)return 'report-unavailable';
    if(!usable())return 'save-blocked';
    const staged=archive.stageRun(binding.id,receipt);
    if(staged!=='ok')return staged;
    if(!usable())return 'save-blocked';
    const committed=archive.commitStaged();
    if(committed==='ok'){binding=null;receipt=null;}
    return committed;
  }
  function capture(){
    if(!binding)return 'idle';
    const sim=binding.sim, result=sim.runResult;
    if(!result)return 'running';
    if(!terminal.has(result.outcome))return 'invalid';
    if(!receipt){
      const report=sim.runReport;
      if(!report||report.result!==result||!Object.isFrozen(report)||!Object.isFrozen(result))return 'report-unavailable';
      receipt=report;
    }
    return persist();
  }
  function record(operation){
    const status=execute(operation);
    if(status!=='ok'&&status!=='idle'&&status!=='running'&&status!=='busy')failure=status;
    else if(status==='ok')failure=null;
    return status;
  }
  return Object.freeze({
    get state(){
      const blocked=unavailable();
      if(blocked)return blocked;
      if(failure)return failure;
      if(binding)return receipt?'pending':'bound';
      if(archive.snapshot.pending)return 'staged-recovery';
      return archive.snapshot.activeId!==null?'interrupted-recovery':'idle';
    },
    get activeRunId(){return binding?.id??null;},
    begin(sim){
      return execute(()=>{
        if(binding||archive.snapshot.activeId!==null)return 'recovery-required';
        if(!sim||typeof sim!=='object'||sim.runResult||sim.runPhase!=='running')return 'invalid';
        const started=archive.beginRun();
        if(started.status!=='ok'){failure=started.status;return started.status;}
        binding={id:started.id,sim};failure=null;receipt=null;return 'ok';
      });
    },
    // Call after simulation advance, settlement or accepted abandonment.
    // A failed terminal write is never retried automatically every frame.
    observe(){
      if(busy)return 'busy';
      if(practice)return 'practice';
      if(failure)return failure;
      if(!binding)return 'idle';
      if(!binding.sim.runResult)return 'running';
      return record(capture);
    },
    retry(){
      if(!binding)return 'idle';
      if(failure&&!['write-failed','report-unavailable','save-blocked'].includes(failure))return failure;
      return record(capture);
    },
    // Startup recovery is explicit: commit a durable staged receipt, or
    // discard an interrupted active ID that never acquired a terminal report.
    // Never discard a staged receipt; never fabricate an abandoned result.
    recover(action){
      return execute(()=>{
        if(binding)return 'invalid';
        const snap=archive.snapshot;
        if(snap.activeId===null)return 'idle';
        if(action==='commit-staged'&&snap.pending){
          const status=archive.commitStaged();failure=status==='ok'?null:status;return status;
        }
        if(action==='discard-interrupted'&&!snap.pending){
          const status=archive.discardInterruptedRun();failure=status==='ok'?null:status;return status;
        }
        return 'invalid';
      });
    }
  });
}
