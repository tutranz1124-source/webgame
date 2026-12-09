// A9 host orchestration: simulation remains the sole economy/receipt authority.
export function createRunHost({profile, createSimulation}) {
  if(!profile.ok || !profile.active || profile.session.status!=='ready') throw Error('Persistent profile is not ready');
  let sim=createSimulation(profile.session.wallet), settlementAttempted=false, blocked=false;
  const usable=()=>profile.active&&profile.session.status==='ready';
  function syncBlock(){
    const next=!usable();
    if(next!==blocked){blocked=next;sim.setPause('host-save',next);}
    return blocked;
  }
  function settlement(retry=false){
    if(sim.runPhase!=='settlement'||!profile.active)return false;
    const status=profile.session.status;
    if(status!=='ready'&&!(retry&&status==='write-failed'))return false;
    if(settlementAttempted&&!retry)return false;
    settlementAttempted=true;
    const accepted=sim.settleVictory();syncBlock();return accepted;
  }
  return {
    get simulation(){return sim;},
    get saveBlocked(){return !usable();},
    tick(dt,input,policy){
      if(syncBlock()||sim.runResult)return {kind:'blocked'};
      if(sim.runPhase==='settlement'){settlement();return {kind:'settlement'};}
      sim.advance(dt,input);
      if(syncBlock()||sim.runResult)return {kind:'blocked'};
      if(sim.runPhase==='settlement'){settlement();return {kind:'settlement'};}
      const result=policy?sim.autoUpgrade(policy):{kind:'idle'};
      if(!syncBlock()&&sim.runPhase==='settlement')settlement();
      return result;
    },
    retrySettlement(){return settlement(true);},
    restart({confirmed=false}={}){
      if(syncBlock())return {ok:false,reason:'save-blocked'};
      if(!sim.runResult){
        if(!confirmed)return {ok:false,reason:'confirmation-required',goldPending:sim.runStats.goldPending};
        if(!sim.abandonRun()&&!sim.runResult)return {ok:false,reason:'abandon-rejected'};
      }
      const next=createSimulation(profile.session.wallet);
      sim=next;settlementAttempted=false;blocked=false;syncBlock();
      return {ok:true};
    }
  };
}
