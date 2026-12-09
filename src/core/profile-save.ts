import { GoldWallet } from './gold-economy.ts';

export const PROFILE_KEY='mutation-mayhem:profile';
export const PROFILE_VERSION=1;
export type Profile=Readonly<{version:1;revision:number;gold:number}>;
export type ProfileStorage=Pick<Storage,'getItem'|'setItem'>;
export type SaveStatus='ready'|'write-failed'|'conflict'|'revision-exhausted';
export type ProfileSession=Readonly<{wallet:GoldWallet;status:SaveStatus;profile:Profile}>;
export type OpenProfile=Readonly<{ok:true;session:ProfileSession;migrationPending:boolean}|{ok:false;reason:'unavailable'|'corrupt'|'unsupported-version';raw:string|null}>;
const natural=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const snapshot=(gold:number,revision:number):Profile=>Object.freeze({version:PROFILE_VERSION,revision,gold});

/** Single-key durable wallet. Caller must ensure one active writer per storage key. */
export function openProfile(storage:ProfileStorage,key=PROFILE_KEY):OpenProfile {
  let expected:string|null;
  try{expected=storage.getItem(key);}catch{return {ok:false,reason:'unavailable',raw:null};}
  let profile=snapshot(0,0),migrationPending=false;
  if(expected!==null){
    let parsed:unknown;
    try{parsed=JSON.parse(expected);}catch{return {ok:false,reason:'corrupt',raw:expected};}
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return {ok:false,reason:'corrupt',raw:expected};
    const data=parsed as Record<string,unknown>;
    if(!natural(data.version))return {ok:false,reason:'corrupt',raw:expected};
    if(data.version!==0&&data.version!==PROFILE_VERSION)return {ok:false,reason:'unsupported-version',raw:expected};
    if(!natural(data.gold))return {ok:false,reason:'corrupt',raw:expected};
    // Only the explicitly defined v0 envelope is accepted; no guessed legacy keys.
    if(data.version===0){profile=snapshot(data.gold,0);migrationPending=true;}
    else {if(!natural(data.revision))return {ok:false,reason:'corrupt',raw:expected};profile=snapshot(data.gold,data.revision);}
  }
  let status:SaveStatus='ready';
  const wallet=new GoldWallet(profile.gold,(previous,next)=>{
    if(status==='conflict'||status==='revision-exhausted')return false;
    if(previous!==profile.gold||!Number.isSafeInteger(profile.revision+1)){status='revision-exhausted';return false;}
    const candidate=snapshot(next,profile.revision+1),raw=JSON.stringify(candidate);
    try{
      if(storage.getItem(key)!==expected){status='conflict';return false;}
      storage.setItem(key,raw);
    }catch{status='write-failed';return false;}
    expected=raw;profile=candidate;status='ready';return true;
  });
  const session:ProfileSession=Object.freeze({wallet,get status(){return status;},get profile(){return profile;}});
  return {ok:true,session,migrationPending};
}
