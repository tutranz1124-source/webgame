// Startup recovery only. No storage access, wallet changes, synthetic runs or automatic retries.
const unavailable=Object.freeze({kind:'unavailable',title:'Run history unavailable',message:'Your saved history has not been changed. Close this session and check recovery options.',action:null});
const blocked=Object.freeze({kind:'blocked',title:'Save ownership unavailable',message:'Run history is protected. Reopen the game after restoring profile ownership.',action:null});
const hidden=Object.freeze({kind:'hidden',title:'',message:'',action:null});
export function archiveRecoveryModel({profile,host,practice=false}={}){
  if(practice)return hidden;
  if(!profile?.ok||!profile.active||profile.session?.status!=='ready')return blocked;
  const opened=profile.archive;
  if(!opened?.ok||!host)return unavailable;
  const snapshot=opened.session.snapshot;
  if(host.activeRunId!==null)return hidden; // Live terminal retry belongs to the run UI.
  if(snapshot.activeId===null)return hidden;
  const pending=snapshot.pending;
  if(pending&&pending.id!==snapshot.activeId)return unavailable;
  if(host.state==='conflict'||host.state==='exhausted'||host.state==='invalid')return unavailable;
  const failure=host.state==='write-failed'?' Previous save attempt failed; retry is explicit.':'';
  return Object.freeze(pending?{
    kind:'staged',title:'Finish saving your last run',
    message:'A completed run result is already saved for recovery. Confirm to finish recording it; Gold will not be paid again.'+failure,
    action:'commit-staged',label:'Finish saving run',confirm:null,snapshot,profile,host
  }:{
    kind:'interrupted',title:'Previous run was interrupted',
    message:'No completed result was recorded. Clear the interrupted run marker to continue. Previously saved Gold and run history are retained.'+failure,
    action:'discard-interrupted',label:'Clear interrupted run',
    confirm:'Clear this interrupted run marker? No result will be added to history.',snapshot,profile,host
  });
}
export function createArchiveRecoveryUI({document,container,getContext,confirm,onResolved=()=>{}}){
  let rendered=null,disposed=false,busy=false;
  const heading=document.createElement('h2'),message=document.createElement('p'),button=document.createElement('button'),status=document.createElement('p');
  heading.id='archive-recovery-title';button.type='button';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  container.setAttribute('role','region');container.setAttribute('aria-labelledby',heading.id);
  container.replaceChildren(heading,message,button,status);
  const same=(a,b)=>a?.action===b?.action&&a?.profile===b?.profile&&a?.host===b?.host&&a?.snapshot===b?.snapshot;
  function refresh(){
    if(disposed)return;
    const next=archiveRecoveryModel(getContext());rendered=next;
    container.hidden=next.kind==='hidden';heading.textContent=next.title;message.textContent=next.message;
    button.hidden=!next.action;button.disabled=busy||!next.action;button.textContent=next.label??'';
    button.onclick=next.action?()=>perform(next):null;
  }
  function perform(expected){
    if(disposed||busy||rendered!==expected||!same(expected,archiveRecoveryModel(getContext())))return false;
    busy=true;button.disabled=true;
    try{
      if(expected.confirm&&!confirm(expected.confirm))return false;
      if(disposed||!same(expected,archiveRecoveryModel(getContext())))return false;
      const result=expected.host.recover(expected.action);
      status.textContent=result==='ok'?'Run history recovery completed.':'Recovery did not complete. Your saved data remains protected.';
      if(result==='ok'){onResolved();return true;}
      return false;
    }finally{busy=false;refresh();}
  }
  refresh();
  return Object.freeze({refresh,dispose(){disposed=true;rendered=null;button.onclick=null;container.hidden=true;}});
}
