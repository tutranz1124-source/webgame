// Browser host for A's synchronous wallet. No unsafe fallback or automatic reset.
export const PROFILE_LOCK_NAME = 'mutation-mayhem:profile';

/** Acquire a non-waiting exclusive Web Lock before reading persistent storage.
 * The lock is retained until close(); old wallet references cannot write afterwards.
 * Inject browser APIs and A's openProfile to keep this module independently testable.
 */
export async function openProfileHost({locks, getStorage, openProfile, openArchive, key=PROFILE_LOCK_NAME}) {
  if (!locks || typeof locks.request !== 'function') return {ok:false, reason:'lock-unavailable', raw:null};
  let publish, release, held=false, published=false;
  const ready=new Promise(resolve=>{publish=resolve;});
  const hold=new Promise(resolve=>{release=resolve;});
  const report=value=>{if(!published){published=true;publish(value);}};
  let task;
  try {
    task=Promise.resolve(locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
      if (!lock) {report({ok:false,reason:'lock-busy',raw:null});return;}
      held=true;
      try {
        const storage=getStorage();
        const guardedStorage={
          getItem(name){if(!held)throw Error('Profile ownership ended');return storage.getItem(name);},
          setItem(name,value){if(!held)throw Error('Profile ownership ended');storage.setItem(name,value);}
        };
        const opened=openProfile(guardedStorage,key);
        if(!opened.ok){report(opened);return;}
        // Archive and wallet must share this exact guarded storage and lock lifetime.
        // Optional until the authoritative terminal report is wired into the host.
        let archive;
        if(openArchive!==undefined){
          if(typeof openArchive!=='function'){report({ok:false,reason:'archive-unavailable',raw:null});return;}
          archive=openArchive(guardedStorage);
          if(archive?.ok!==true){report({ok:false,reason:'archive-unavailable',raw:null,archive:archive??null});return;}
          if(!held){report({ok:false,reason:'lock-unavailable',raw:null});return;}
        }
        report({ok:true,session:opened.session,migrationPending:opened.migrationPending,
          ...(archive?{archive}:{}),
          get active(){return held;},
          async close(){held=false;release();await task;}});
        await hold;
      } catch {report({ok:false,reason:'unavailable',raw:null});}
      finally {held=false;}
    }));
  } catch {report({ok:false,reason:'lock-unavailable',raw:null});}
  // Consume the rejection even if the browser invalidates the lock request.
  if(task)task.catch(()=>{held=false;report({ok:false,reason:'lock-unavailable',raw:null});});
  const result=await ready;
  // Failure must not retain a lock while the caller shows recovery UI.
  if(!result.ok&&task)await task.catch(()=>{});
  return result;
}
