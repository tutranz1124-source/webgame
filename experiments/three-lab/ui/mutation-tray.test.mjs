import test from 'node:test';
import assert from 'node:assert/strict';
import {mutationTrayEnabled,createMutationTrayState} from './mutation-tray.mjs';
test('arena tray is default in ordinary and practice games; benchmarks retain baseline',()=>{for(const [q,e] of [['',true],['practice=1&g08=1',true],['practice=1&mutationTray=1',true],['mutationTray=1',true],['practice=1',true],['practice=1&mutationTray=1&benchmark=1',false]])assert.equal(mutationTrayEnabled(new URLSearchParams(q)),e);});
test('collapse and reopen retain offer without spending and cancel confirmation',()=>{const s=createMutationTrayState(),r={},c={id:'fusion'},o={choices:[c]};s.sync(r,o);assert.equal(s.request(r,o,c,'shock',undefined,'Confirm'),true);assert.equal(s.toggle(r,o),true);assert.equal(s.collapsed,true);assert.equal(s.pending,null);assert.equal(s.toggle(r,o),true);assert.equal(s.collapsed,false);assert.equal(s.request(r,o,{},null,null,'Invalid'),false);});
test('confirmation validates reference identity and can be consumed once',()=>{const s=createMutationTrayState(),r={},c={id:'fusion'},o={id:1,choices:[c]};let n=0;s.sync(r,o);s.request(r,o,c,'shock',undefined,'Confirm');assert.equal(s.confirm(r,{...o},s.pending,()=>{n++;return true}),false);assert.equal(n,0);s.request(r,o,c,'shock',undefined,'Confirm');assert.equal(s.confirm(r,o,s.pending,p=>{assert.equal(p.choice,c);assert.equal(p.recipe,'shock');n++;return true}),true);assert.equal(s.confirm(r,o,s.pending,()=>{n++;return true}),false);assert.equal(n,1);});
test('new run, new offer and terminal invalidate UI state',()=>{const s=createMutationTrayState(),r={},c={id:'speed'},o={choices:[c]};s.sync(r,o);s.toggle(r,o);s.sync(r,{...o});assert.equal(s.collapsed,false);s.sync(r,o);s.request(r,o,c,null,null,'Confirm');s.sync({},o);assert.equal(s.pending,null);assert.equal(s.confirm(r,o,s.pending,()=>true),false);s.sync(r,o);s.request(r,o,c,null,null,'Confirm');s.sync(r,null);assert.equal(s.pending,null);assert.equal(s.toggle(r,o),false);});

test('superseded confirmation cannot commit or cancel a newer selection in the same offer',()=>{
 const s=createMutationTrayState(),r={},a={id:'fusion'},b={id:'tendril'},o={choices:[a,b]};let applied=0;s.sync(r,o);
 s.request(r,o,a,'shock',undefined,'first');const old=s.pending;
 assert.equal(s.cancel(old),true);s.request(r,o,b,undefined,'forked-tendril','second');const current=s.pending;
 assert.equal(s.confirm(r,o,old,()=>{applied++;return true}),false);assert.equal(s.cancel(old),false);assert.equal(s.pending,current);assert.equal(applied,0);
 assert.equal(s.confirm(r,o,current,p=>{assert.equal(p.choice,b);applied++;return true}),true);assert.equal(applied,1);assert.equal(s.pending,null);
});
