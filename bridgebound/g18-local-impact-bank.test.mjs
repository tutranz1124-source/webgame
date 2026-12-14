import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createLocalImpactBank} from './g18-local-impact-bank.mjs';
const data=new TextEncoder().encode('OggS synthetic fixture, fake decoder only');
const sha256=createHash('sha256').update(data).digest('hex');
const baseUrl='https://local.test/game/audio/',origin='https://local.test';
const manifest=[{kind:'punch',file:'punch.ogg',bytes:data.length,sha256}];
test('local bank validates digest, normalizes peak, caches and closes',async()=>{
 const pcm=new Float32Array([0,1,-.8,0]);let fetches=0,decodes=0;
 const bank=createLocalImpactBank({baseUrl,origin,manifest,fetcher:async url=>{assert.equal(url,baseUrl+'punch.ogg');fetches++;return new Response(data);}});
 const ctx={async decodeAudioData(){decodes++;return {duration:.1,length:4,numberOfChannels:1,getChannelData:()=>pcm};}};
 await Promise.all([bank.load(ctx),bank.load(ctx)]);assert.equal(fetches,1);assert.equal(decodes,1);assert.equal(pcm[1],.5);assert.ok(bank.get('punch'));assert.equal(bank.get('bladeSlash'),null);
 bank.dispose();assert.equal(bank.get('punch'),null);
});
test('tampered or oversized sample falls back without decode',async()=>{
 for(const body of [new Uint8Array(data.length),new Uint8Array(data.length+1)]){
  const bank=createLocalImpactBank({baseUrl,origin,manifest,fetcher:async()=>new Response(body)});
  await bank.load({async decodeAudioData(){throw Error('must not decode');}});assert.equal(bank.get('punch'),null);assert.ok(bank.diagnostics().errors.punch);bank.dispose();
 }
 assert.throws(()=>createLocalImpactBank({baseUrl:'https://elsewhere.test/',origin,manifest}),/local/);
 assert.throws(()=>createLocalImpactBank({baseUrl,origin,manifest:[{...manifest[0],file:'../punch.ogg'}]}),/pinned/);
});

test('sample loading is bounded to two concurrent fetch/decode chains',async()=>{
 const many=['punch','bite','guard','ward','followup'].map(kind=>({...manifest[0],kind,file:kind+'.ogg'}));
 let active=0,max=0,fetches=0;
 const bank=createLocalImpactBank({baseUrl,origin,manifest:many,fetcher:async()=>{active++;max=Math.max(max,active);fetches++;return new Response(data);}});
 try{
  const ctx={async decodeAudioData(){await new Promise(r=>setTimeout(r,5));active--;const pcm=new Float32Array([0,.2,-.3,0]);return {duration:.1,length:4,numberOfChannels:1,getChannelData:()=>pcm};}};
  await Promise.all([bank.load(ctx),bank.load(ctx)]);
  assert.equal(fetches,many.length);assert.equal(max,2);assert.equal(active,0);assert.equal(bank.diagnostics().ready.length,many.length);
 }finally{bank.dispose();}
});
test('disposing a pending bank prevents additional fetches and decodes',async()=>{
 const many=['punch','bite','guard','ward'].map(kind=>({...manifest[0],kind,file:kind+'.ogg'}));
 const pending=[];let decodes=0;
 const bank=createLocalImpactBank({baseUrl,origin,manifest:many,fetcher:()=>new Promise(resolve=>pending.push(resolve))});
 const loading=bank.load({async decodeAudioData(){decodes++;throw Error('must not decode after dispose');}});
 assert.equal(pending.length,2);bank.dispose();
 for(const resolve of pending)resolve(new Response(data));
 await loading;assert.equal(pending.length,2);assert.equal(decodes,0);assert.deepEqual(bank.diagnostics(),{closed:true,ready:[],errors:{}});
});
