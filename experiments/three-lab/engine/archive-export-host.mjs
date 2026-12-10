import {PROFILE_LOCK_NAME} from './profile-host.mjs';
// Export only. No wallet open, run allocation, storage writes, or restore operation.
export async function readRollbackExport({locks,getStorage,prepare,key}){
 if(typeof prepare!=='function'||typeof key!=='string')return {ok:false,reason:'unsupported-core'};
 if(typeof locks?.request!=='function')return {ok:false,reason:'lock-unavailable'};
 try{
  return await locks.request(PROFILE_LOCK_NAME,{mode:'exclusive',ifAvailable:true},lock=>{
   if(!lock)return {ok:false,reason:'lock-busy'};
   try{
    const storage=getStorage(),raw=storage.getItem(key);
    const result=prepare({getItem:name=>{if(name!==key)throw Error('Unexpected archive key');return raw;}},key);
    if(storage.getItem(key)!==raw)return {ok:false,reason:'archive-changed'};
    if(!result?.ok)return result??{ok:false,reason:'unavailable'};
    if(typeof raw!=='string'||result.originalRaw!==raw||typeof result.legacyRaw!=='string'||!Array.isArray(result.omittedDiscoveries)||!Number.isSafeInteger(result.affectedEntries)||result.affectedEntries<0)return {ok:false,reason:'invalid-export'};
    return {ok:true,originalRaw:raw,legacyRaw:result.legacyRaw,affectedEntries:result.affectedEntries,omittedDiscoveries:[...result.omittedDiscoveries]};
   }catch{return {ok:false,reason:'unavailable'};}
  });
 }catch{return {ok:false,reason:'lock-unavailable'};}
}
