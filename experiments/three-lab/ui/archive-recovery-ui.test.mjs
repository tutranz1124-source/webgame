import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveRecoveryModel,createArchiveRecoveryUI} from './archive-recovery-ui.mjs';
function fixture({pending=false,activeId=7}={}){
 const session={snapshot:Object.freeze({activeId,pending:pending?Object.freeze({id:activeId}):null})};
 const profile={ok:true,active:true,session:{status:'ready'},archive:{ok:true,session}};
 const calls=[];let resolves=0,confirmed=0,allow=true,onConfirm=null,writeStatus='ok';
 const host={activeRunId:null,state:pending?'staged-recovery':'interrupted-recovery',recover(action){
  calls.push(action);if(writeStatus==='ok'){session.snapshot=Object.freeze({activeId:null,pending:null});this.state='idle';}else this.state=writeStatus;return writeStatus;
 }};
 const context={profile,host,practice:false};
 function node(){return {hidden:false,disabled:false,textContent:'',onclick:null,children:[],setAttribute(){},replaceChildren(...nodes){this.children=nodes;}};}
 const container=node(),ui=createArchiveRecoveryUI({document:{createElement:node},container,getContext:()=>context,confirm(){confirmed++;onConfirm?.();return allow;},onResolved(){resolves++;}});
 return {session,profile,host,context,calls,container,ui,button:container.children[2],status:container.children[3],setAllow:v=>allow=v,setConfirm:fn=>onConfirm=fn,setWriteStatus:v=>writeStatus=v,counts:()=>({resolves,confirmed})};
}
test('staged recovery offers only commit and no wallet action',()=>{
 const f=fixture({pending:true});assert.equal(archiveRecoveryModel(f.context).action,'commit-staged');assert.equal(f.button.onclick(),true);assert.deepEqual(f.calls,['commit-staged']);assert.deepEqual(f.counts(),{resolves:1,confirmed:0});assert.equal(f.container.hidden,true);
});
test('interrupted marker requires confirmation and never records a result',()=>{
 const f=fixture();f.setAllow(false);assert.equal(f.button.onclick(),false);assert.deepEqual(f.calls,[]);f.setAllow(true);assert.equal(f.button.onclick(),true);assert.deepEqual(f.calls,['discard-interrupted']);assert.deepEqual(f.counts(),{resolves:1,confirmed:2});
});
test('stale callback cannot commit a newly staged or different receipt',()=>{
 const f=fixture();const old=f.button.onclick;f.session.snapshot=Object.freeze({activeId:8,pending:Object.freeze({id:8})});assert.equal(old(),false);assert.deepEqual(f.calls,[]);f.ui.refresh();assert.equal(f.button.onclick(),true);assert.deepEqual(f.calls,['commit-staged']);
});
test('ownership revoked during confirmation cannot discard',()=>{
 const f=fixture();f.setConfirm(()=>f.profile.active=false);assert.equal(f.button.onclick(),false);assert.deepEqual(f.calls,[]);assert.equal(f.button.hidden,true);
});
test('write failure remains explicit and retryable without calling resolved',()=>{
 const f=fixture({pending:true});f.setWriteStatus('write-failed');assert.equal(f.button.onclick(),false);assert.equal(f.counts().resolves,0);assert.equal(f.button.hidden,false);assert.match(f.container.children[1].textContent,/retry is explicit/);f.setWriteStatus('ok');assert.equal(f.button.onclick(),true);assert.deepEqual(f.calls,['commit-staged','commit-staged']);
});
test('conflict and invalid archive expose no recovery mutation',()=>{
 const f=fixture();f.host.state='conflict';f.ui.refresh();assert.equal(f.button.hidden,true);assert.equal(f.button.onclick,null);f.profile.archive={ok:false,reason:'corrupt',raw:'bad'};f.ui.refresh();assert.equal(f.button.hidden,true);assert.deepEqual(f.calls,[]);
});
test('practice and live bound run hide startup recovery',()=>{
 const f=fixture();f.context.practice=true;f.ui.refresh();assert.equal(f.container.hidden,true);f.context.practice=false;f.host.activeRunId=7;f.ui.refresh();assert.equal(f.container.hidden,true);assert.deepEqual(f.calls,[]);
});
test('dispose invalidates previously rendered action',()=>{
 const f=fixture();const old=f.button.onclick;f.ui.dispose();assert.equal(old(),false);assert.deepEqual(f.calls,[]);assert.equal(f.container.hidden,true);
});
test('no active run means no recovery action',()=>{const f=fixture({activeId:null});assert.equal(f.container.hidden,true);assert.equal(f.button.onclick,null);});
