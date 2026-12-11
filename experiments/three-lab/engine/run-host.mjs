// Simulation remains the sole economy and terminal receipt authority.
// Archive support is opt-in; ordinary legacy and practice callers are unchanged.
export function createRunHost({profile, createSimulation, archiveHost=null}) {
  if(!profile.ok || !profile.active || profile.session.status!=='ready') throw Error('Persistent profile is not ready');
  let sim=createSimulation(profile.session.wallet), settlementAttempted=false, blocked=false;
  let archiveStart=archiveHost?beginArchive(sim):'disabled',archiveTerminal=null;
  const usable=()=>profile.active&&profile.session.status==='ready';
  const completed=status=>status==='ok'||status==='idle';
  function beginArchive(candidate){
    if(!('runReport' in candidate))return 'report-unavailable';
    return archiveHost.begin(candidate);
  }
  function archiveBlocked(){return !!archiveHost&&(archiveStart!=='ok'||(archiveTerminal!==null&&!completed(archiveTerminal)));}
  function syncBlock(){
    const next=!usable()||archiveBlocked();
    if(next!==blocked){blocked=next;sim.setPause('host-save',next);}
    return blocked;
  }
  function observeTerminal(){
    if(!archiveHost||!sim.runResult||archiveStart!=='ok')return;
    if(archiveTerminal===null)archiveTerminal=archiveHost.observe();
  }
  function settlement(retry=false){
    if(sim.runPhase!=='settlement'||!profile.active||archiveBlocked())return false;
    const status=profile.session.status;
    if(status!=='ready'&&!(retry&&status==='write-failed'))return false;
    if(settlementAttempted&&!retry)return false;
    settlementAttempted=true;
    const accepted=sim.settleVictory();observeTerminal();syncBlock();return accepted;
  }
  syncBlock();
  return {
    get simulation(){return sim;},
    get saveBlocked(){return !usable()||archiveBlocked();},
    get archiveStatus(){return archiveHost?(archiveStart!=='ok'?archiveStart:archiveTerminal??archiveHost.state):'disabled';},
    tick(dt,input,policy){
      observeTerminal();
      if(syncBlock()||sim.runResult)return {kind:'blocked'};
      if(sim.runPhase==='settlement'){settlement();return {kind:'settlement'};}
      sim.advance(dt,input);
      observeTerminal();
      if(syncBlock()||sim.runResult)return {kind:'blocked'};
      if(sim.runPhase==='settlement'){settlement();return {kind:'settlement'};}
      const result=policy?sim.autoUpgrade(policy):{kind:'idle'};
      observeTerminal();
      if(!syncBlock()&&sim.runPhase==='settlement')settlement();
      return result;
    },
    retrySettlement(){return settlement(true);},
    retryArchive(){
      if(!archiveHost)return 'disabled';
      if(!usable())return 'save-blocked';
      if(archiveStart!=='ok'){
        if(sim.runResult)return 'invalid';
        archiveStart=beginArchive(sim);syncBlock();return archiveStart;
      }
      if(!sim.runResult)return 'running';
      if(archiveTerminal!==null&&completed(archiveTerminal))return 'idle';
      archiveTerminal=archiveTerminal===null?archiveHost.observe():archiveHost.retry();
      syncBlock();return archiveTerminal;
    },
    recoverArchive(action){
      if(!archiveHost||archiveStart==='ok'||sim.runResult)return 'invalid';
      if(!usable())return 'save-blocked';
      const status=archiveHost.recover(action);
      if(status!=='ok'&&status!=='idle')return status;
      archiveStart=beginArchive(sim);syncBlock();return archiveStart;
    },
    restart({confirmed=false}={}){
      observeTerminal();
      if(syncBlock())return {ok:false,reason:'save-blocked'};
      if(!sim.runResult){
        if(!confirmed)return {ok:false,reason:'confirmation-required',goldPending:sim.runStats.goldPending};
        if(!sim.abandonRun()&&!sim.runResult)return {ok:false,reason:'abandon-rejected'};
      }
      observeTerminal();
      if(syncBlock())return {ok:false,reason:'archive-save-blocked'};
      const next=createSimulation(profile.session.wallet);
      if(archiveHost){
        const status=beginArchive(next);
        // Keep the terminal simulation available if allocating the next ID fails.
        // A subsequent explicit restart can retry; no frame creates a new ID.
        if(status!=='ok')return {ok:false,reason:'archive-start-'+status};
      }
      sim=next;archiveStart=archiveHost?'ok':'disabled';archiveTerminal=null;settlementAttempted=false;blocked=false;syncBlock();
      return {ok:true};
    }
  };
}
