import test from 'node:test';
import assert from 'node:assert/strict';
import {createRunHost} from './run-host.mjs';
function fixture(){
  const wallet={}, session={wallet,status:'ready'}, profile={ok:true,active:true,session}, runs=[];
  const createSimulation=w=>{
    assert.equal(w,wallet);
    const sim={runPhase:'running',runResult:null,runStats:{goldPending:9},advances:0,autos:0,settles:0,abandons:0,pauses:[],
      setPause(...args){this.pauses.push(args);},
      advance(){this.advances++;},autoUpgrade(){this.autos++;return {kind:'idle'};},
      settleVictory(){this.settles++;if(session.status!=='ready')return false;this.runPhase='victory';this.runResult={outcome:'victory'};return true;},
      abandonRun(){this.abandons++;this.runPhase='abandoned';this.runResult={outcome:'abandoned'};return true;}};
    runs.push(sim);return sim;
  };
  const host=createRunHost({profile,createSimulation});return {host,profile,session,runs};
}
const tick=h=>h.tick(.016,{x:0,y:0},{xp:true,gold:true});
test('normal tick advances once and calls authoritative auto upgrade once',()=>{
  const {host,runs}=fixture();assert.equal(tick(host).kind,'idle');assert.equal(runs[0].advances,1);assert.equal(runs[0].autos,1);
});
test('save failure during advance blocks auto upgrade and subsequent advances',()=>{
  const {host,session,runs}=fixture(),s=runs[0];s.advance=()=>{s.advances++;session.status='write-failed';};
  tick(host);tick(host);assert.equal(s.advances,1);assert.equal(s.autos,0);assert.deepEqual(s.pauses,[['host-save',true]]);
  assert.equal(host.restart({confirmed:true}).reason,'save-blocked');
});
test('settlement automatically attempts once, explicit retry can recover write failure',()=>{
  const {host,session,runs}=fixture(),s=runs[0];s.runPhase='settlement';
  s.settleVictory=()=>{s.settles++;if(s.settles===1){session.status='write-failed';return false;}session.status='ready';s.runPhase='victory';s.runResult={outcome:'victory'};return true;};
  tick(host);tick(host);assert.equal(s.settles,1);assert.equal(s.advances,0);assert.equal(s.autos,0);
  assert.equal(host.retrySettlement(),true);assert.equal(s.settles,2);assert.equal(host.retrySettlement(),false);assert.equal(host.saveBlocked,false);
});
test('unsuccessful ready settlement does not retry per frame',()=>{
  const {host,runs}=fixture(),s=runs[0];s.runPhase='settlement';s.settleVictory=()=>{s.settles++;return false;};tick(host);tick(host);assert.equal(s.settles,1);assert.equal(host.retrySettlement(),false);assert.equal(s.settles,2);
});
test('ownership loss and conflict block all actions including settlement retry',()=>{
  for(const lose of [f=>{f.profile.active=false;},f=>{f.session.status='conflict';}]){const f=fixture(),s=f.runs[0];s.runPhase='settlement';lose(f);tick(f.host);assert.equal(f.host.retrySettlement(),false);assert.equal(f.host.restart({confirmed:true}).reason,'save-blocked');assert.equal(s.settles,0);}
});
test('restart requires explicit abandon confirmation and shares wallet',()=>{
  const {host,runs}=fixture();assert.deepEqual(host.restart(),{ok:false,reason:'confirmation-required',goldPending:9});assert.equal(runs[0].abandons,0);
  assert.deepEqual(host.restart({confirmed:true}),{ok:true});assert.equal(runs[0].abandons,1);assert.equal(host.simulation,runs[1]);tick(host);assert.equal(runs[0].advances,0);assert.equal(runs[1].advances,1);
});
test('terminal run never advances and can restart without abandon',()=>{
  const {host,runs}=fixture();runs[0].runResult={outcome:'defeat'};tick(host);assert.equal(runs[0].advances,0);assert.equal(host.restart().ok,true);assert.equal(runs[0].abandons,0);
});
test('settlement entered during advance skips automation and records receipt through core',()=>{
  const {host,runs}=fixture(),s=runs[0];s.advance=()=>{s.advances++;s.runPhase='settlement';};assert.equal(tick(host).kind,'settlement');assert.equal(s.settles,1);assert.equal(s.autos,0);assert.equal(s.runResult.outcome,'victory');
});
