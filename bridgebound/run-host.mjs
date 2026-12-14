// D-owned fixed-step presentation host. All gameplay and rewards remain in A.
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELEMENTS} from '../src/core/bridgebound.ts';
import {planBridgeboundInvestment} from '../src/core/bridgebound-investment.ts';
const STEP=BRIDGEBOUND_V1.tickSeconds;
const MAX_FRAME=.1,MAX_STEPS=6;
let sequence=0;
export function createRunHost({onStep=()=>{},onState=()=>{},onError=()=>{}}={}){
  let useFrames=false,run=null,remainder=0,previousTime=null,frame=null,cursor=0,disposed=false,faulted=false;
  let movement={x:0,y:0},autoEngage=true,droppedSeconds=0,purchase=null,attune=null;
  let policy=null;
  const pauses=new Set();
  const snapshot=()=>run?.snapshot()??null;
  function cancel(){
    if(frame!==null){cancelAnimationFrame(frame);frame=null;}
    previousTime=null;remainder=0;
  }
  function publish(){onState(snapshot());}
  function running(){return !disposed&&!faulted&&run&&pauses.size===0&&snapshot().status==='running';}
  function fail(error){
    faulted=true;purchase=null;attune=null;policy=null;cancel();run?.setPaused(true);onError(error);
  }
  function schedule(){
    if(useFrames&&frame===null&&running())frame=requestAnimationFrame(loop);
  }
  function loop(now){
    frame=null;
    if(!running())return;
    try{
      if(previousTime!==null)advance((now-previousTime)/1000);
      previousTime=now;schedule();
    }catch(error){fail(error);}
  }
  // Called from rAF, or explicitly by deterministic native tests. No wall-clock
  // time enters the core, and long background stalls never become spawn debt.
  function advance(seconds){
    if(!running()||!Number.isFinite(seconds)||seconds<=0)return 0;
    const accepted=Math.min(seconds,MAX_FRAME);
    droppedSeconds+=seconds-accepted;
    remainder+=accepted;
    let count=0;
    try{
      while(remainder+1e-9>=STEP&&count<MAX_STEPS&&running()){
        remainder=Math.max(0,remainder-STEP);
        const command=purchase,elementCommand=attune;purchase=null;attune=null;
        const manual={movement:{...movement},autoEngage,...(command?{purchase:command}:{}),...(elementCommand?{attune:elementCommand}:{})};
        const events=run.step(policy?planBridgeboundInvestment(snapshot(),policy,manual):manual);
        if(policy&&events.some(e=>e.kind==='elementSelected'&&policy.element!==null&&e.element!==policy.element))policy=null;
        const state=snapshot();
        // A returns a complete ordered batch per tick. Reject gaps instead
        // of fabricating a receipt or replaying partial presentation history.
        let next=cursor;
        for(const event of events){
          if(event.runId!==state.runId||event.tick!==state.tick||event.eventId!==next+1)
            throw Error('BRIDGEBOUND event stream discontinuity');
          next=event.eventId;
        }
        cursor=next;count++;
        onStep(state,events);
      }
      if(remainder>=STEP){droppedSeconds+=remainder;remainder=0;}
      publish();
      if(!running())cancel();
      return count;
    }catch(error){fail(error);return count;}
  }
  function start(seed=0,{scheduleFrames=true,balanceProfile='baseline',investment=null}={}){
    if(disposed)throw Error('Run host disposed');
    if(run)throw Error('End the existing run before starting another');
    if(!Number.isSafeInteger(seed))throw RangeError('Invalid seed');
    if(!['baseline','masteryTrial'].includes(balanceProfile))throw RangeError('Invalid balance profile');
    if(investment!==null&&(!['technique','mastery'].includes(investment?.plan)||![null,'fire','earth'].includes(investment?.element)||investment.plan==='mastery'&&balanceProfile!=='masteryTrial'))throw RangeError('Invalid investment policy');
    useFrames=scheduleFrames;run=new BridgeboundRun('g15-host-'+(++sequence),seed,balanceProfile);
    policy=investment===null?null:Object.freeze({runId:run.runId,plan:investment.plan,element:investment.element});
    cursor=0;faulted=false;droppedSeconds=0;purchase=null;attune=null;movement={x:0,y:0};autoEngage=true;
    run.setPaused(pauses.size>0);publish();
    if(scheduleFrames)schedule();
    return snapshot();
  }
  function end(){
    cancel();purchase=null;attune=null;policy=null;useFrames=false;run=null;cursor=0;faulted=false;droppedSeconds=0;
    movement={x:0,y:0};autoEngage=true;pauses.delete('manual');publish();
  }
  function setPause(reason,active){
    if(disposed)return;
    if(!['manual','hidden','blur'].includes(reason))throw RangeError('Unknown pause reason');
    const had=pauses.has(reason);
    if(had===Boolean(active))return;
    if(active)pauses.add(reason);else pauses.delete(reason);
    cancel();purchase=null;attune=null;movement={x:0,y:0};
    run?.setPaused(pauses.size>0||faulted);publish();schedule();
  }
  function setMovement(x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y))throw RangeError('Invalid movement');
    movement={x,y};
  }
  function setAutoEngage(value){autoEngage=Boolean(value);}
  // One pending run-scoped intent; only the core may accept/spend it.
  function requestPurchase(runId,skillId){
    if(!running()||purchase)return false;
    const s=snapshot();
    if(s.runId!==runId||!s.skills.some(n=>n.id===skillId&&n.available))return false;
    purchase={runId,skillId};publish();return true;
  }
  function requestAttunement(runId,element){
    if(!running()||attune||!Object.hasOwn(BRIDGEBOUND_ELEMENTS,element))return false;
    const s=snapshot();if(s.runId!==runId||!s.attunementAvailable)return false;
    attune={runId,element};publish();return true;
  }
  function stopInvestment(runId){
    if(disposed||!run||run.runId!==runId||!policy)return false;
    policy=null;publish();return true;
  }
  function dispose(){
    if(disposed)return;disposed=true;cancel();purchase=null;attune=null;policy=null;run=null;pauses.clear();
  }
  return Object.freeze({start,end,advance,setPause,setMovement,setAutoEngage,requestPurchase,requestAttunement,stopInvestment,dispose,snapshot,
    diagnostics:()=>({cursor,droppedSeconds,pausedReasons:[...pauses],faulted,pendingSkill:purchase?.skillId??null,pendingElement:attune?.element??null,investment:policy?{...policy}:null})});
}
