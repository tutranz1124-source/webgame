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
