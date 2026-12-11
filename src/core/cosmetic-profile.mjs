import { GoldWallet } from './gold-economy.ts';
import { PROFILE_KEY } from './profile-save.ts';
import { LEGACY_SKIN_IDS, legacySkinEntitlements } from './cosmetic-catalog.mjs';

// The host must hold the existing exclusive profile Web Lock for this session's
// lifetime and revoke its authority before releasing ownership. This is a trusted
// host lifecycle guard, not a substitute for a cross-tab lock.
const natural = n => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const reserved = new Set(['base', ...LEGACY_SKIN_IDS]);
const paidId = id => typeof id === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(id) && !reserved.has(id);
const v1 = (gold, revision) => Object.freeze({version:1, revision, gold});
const v2 = (gold, revision, ownedCosmetics, equippedCosmetic) =>
  Object.freeze({version:2, revision, gold, ownedCosmetics:Object.freeze([...ownedCosmetics]), equippedCosmetic});

function decodeProfile(expected) {
  let profile=v1(0,0), migrationPending=false;
  const fail = reason => ({ok:false,reason,raw:expected});
  if (expected!==null) {
    let data;
    try { data=JSON.parse(expected); } catch { return fail('corrupt'); }
    if (!data || typeof data!=='object' || Array.isArray(data) || !natural(data.version)) return fail('corrupt');
    if (![0,1,2].includes(data.version)) return fail('unsupported-version');
    if (!natural(data.gold) || (data.version!==0 && !natural(data.revision))) return fail('corrupt');
    if (data.version===0) { profile=v1(data.gold,0); migrationPending=true; }
    else if (data.version===1) profile=v1(data.gold,data.revision);
    else {
      const ids=data.ownedCosmetics;
      if (!Array.isArray(ids) || !ids.every(paidId) || new Set(ids).size!==ids.length ||
          (!reserved.has(data.equippedCosmetic) && !ids.includes(data.equippedCosmetic))) return fail('corrupt');
      profile=v2(data.gold,data.revision,ids,data.equippedCosmetic);
    }
  }
  return {ok:true,profile,migrationPending};
}

/** Read-only downgrade preflight. No storage access, wallet changes or restore.
 * Paid ownership cannot be represented in v1: require a v2-compatible reader.
 * Caller owns the lock, original-byte backup and any explicit restore decision. */
export function prepareLegacyProfileRollback(raw) {
  if(raw===null)return Object.freeze({ok:false,reason:'missing',originalRaw:null});
  if(typeof raw!=='string')return Object.freeze({ok:false,reason:'corrupt',originalRaw:null});
  const decoded=decodeProfile(raw);
  if(!decoded.ok)return Object.freeze({ok:false,reason:decoded.reason,originalRaw:raw});
  const profile=decoded.profile;
  if(profile.version===2&&profile.ownedCosmetics.length)
    return Object.freeze({ok:false,reason:'paid-ownership',originalRaw:raw,
      ownedCosmetics:profile.ownedCosmetics,selectedCosmetic:profile.equippedCosmetic});
  const selection=profile.version===2?profile.equippedCosmetic:'base';
  return Object.freeze({ok:true,originalRaw:raw,
    legacyRaw:profile.version===2?JSON.stringify(v1(profile.gold,profile.revision)):raw,
    omittedSelection:selection==='base'?null:selection});
}

const modes=new Set(['lobby','combat','paused','terminal','practice']);
const authorities=new WeakMap();

/** Single-use authority. Keep the controller in the locked host, not in shop UI. */
export function createCosmeticAuthority(initialMode) {
  if (!modes.has(initialMode)) throw new TypeError('Invalid cosmetic session mode');
  const state={mode:initialMode,epoch:0,revoked:false,claimed:false,legacy:Object.freeze([])};
  const controller=Object.freeze({
    get mode(){return state.mode;},
    get active(){return !state.revoked;},
    setMode(mode){
      if (state.revoked || !modes.has(mode)) return false;
      if (state.mode!==mode){state.mode=mode;state.epoch++;}
      return true;
    },
    updateLegacyEvidence(evidence){
      if(state.revoked||state.mode==='practice')return false;
      const next=legacySkinEntitlements(evidence);
      if(next.join(',')!==state.legacy.join(',')){state.legacy=next;state.epoch++;}
      return true;
    },
    revoke(){state.revoked=true;}
  });
  authorities.set(controller,state);
  return controller;
}

/** Catalog and optional renderer support are immutable session configuration.
 * Existing callers without support options retain their legacy catalog behavior.
 * Explicit renderer support may include owned, retired, or not-for-sale IDs. */
export function openCosmeticProfile(storage, catalog, authority, key=PROFILE_KEY, options) {
  const access=authorities.get(authority);
  if (!access || access.revoked || access.claimed || access.mode==='practice')
    return {ok:false,reason:'unauthorized',raw:null};
  // Reserve before any storage callback; a failed open requires a fresh authority.
  access.claimed=true;
  const prices = new Map();
  for (const item of catalog) {
    if (!item || !paidId(item.id) || !natural(item.price) || item.price===0 || prices.has(item.id))
      throw new TypeError('Invalid paid cosmetic catalog');
    prices.set(item.id,item.price);
  }
  const supplied=options===undefined?['base',...LEGACY_SKIN_IDS,...prices.keys()]:options?.renderableIds;
  if(!Array.isArray(supplied)||!supplied.every(id=>reserved.has(id)||paidId(id)))
    throw new TypeError('Invalid cosmetic renderer support');
  const renderableIds=Object.freeze([...new Set(['base',...supplied])]);
  const supported=new Set(renderableIds);
  let expected;
  try { expected=storage.getItem(key); } catch { return {ok:false,reason:'unavailable',raw:null}; }
  if (access.revoked || access.mode==='practice') return {ok:false,reason:'unauthorized',raw:null};
  const decoded=decodeProfile(expected);
  if(!decoded.ok)return decoded;
  let {profile,migrationPending}=decoded;
  let status='ready', busy=false, pending=null;
  const issued=new WeakMap();
  const owned=()=>profile.version===2 ? profile.ownedCosmetics : [];
  const equipped=()=>profile.version===2 ? profile.equippedCosmetic : 'base';
  const entitled=id=>id==='base'||access.legacy.includes(id)||owned().includes(id);
  const equippable=id=>supported.has(id)&&entitled(id);
  const active=()=>!access.revoked && access.mode!=='practice';
  const ready=()=>active() && status==='ready' && !busy;
  const canShop=()=>ready() && (access.mode==='lobby' || access.mode==='terminal');
  function nextRevision() {
    if (!Number.isSafeInteger(profile.revision+1)) {status='revision-exhausted';return null;}
    return profile.revision+1;
  }
  function write(candidate) {
    if (!ready()) return false;
    const epoch=access.epoch;
    busy=true;
    try {
      const raw=JSON.stringify(candidate);
      if (storage.getItem(key)!==expected) {status='conflict';return false;}
      // Recheck after storage read: a synchronous adapter can change lifecycle.
      if (!active() || access.epoch!==epoch) return false;
      storage.setItem(key,raw);
      expected=raw;profile=candidate;return true;
    } catch {status='write-failed';return false;}
    finally {busy=false;}
  }
  const wallet=new GoldWallet(profile.gold,(previous,next)=>{
    if (!ready() || previous!==profile.gold || (!pending && next<=previous)) return false;
    const revision=nextRevision();
    if (revision===null) return false;
    if (pending) {
      if (!canShop() || pending.epoch!==access.epoch || previous!==pending.previous || next!==pending.next) return false;
      return write(v2(next,revision,[...owned(),pending.id],equipped()));
    }
    return write(profile.version===2 ? v2(next,revision,owned(),equipped()) : v1(next,revision));
  });
  function quote(id) {
    if (!canShop() || !supported.has(id) || !prices.has(id) || owned().includes(id)) return null;
    const result=Object.freeze({id,price:prices.get(id),revision:profile.revision});
    issued.set(result,access.epoch);return result;
  }
  function purchase(q) {
    if (!canShop() || pending || !q || issued.get(q)!==access.epoch || q.revision!==profile.revision ||
        !supported.has(q.id) || prices.get(q.id)!==q.price || owned().includes(q.id) || wallet.balance<q.price) return false;
    pending={id:q.id,previous:wallet.balance,next:wallet.balance-q.price,epoch:access.epoch};
    try {return wallet.spend(q.price);}
    finally {pending=null;}
  }
  function equip(id) {
    if (!canShop() || pending || !equippable(id)) return false;
    if (equipped()===id) return true;
    const revision=nextRevision();
    return revision!==null && write(v2(profile.gold,revision,owned(),id));
  }
  function retryStorage() {
    if (!active() || busy || pending) return false;
    if (status==='ready') return true;
    if (status!=='write-failed') return false;
    const epoch=access.epoch;
    busy=true;
    try {
      if (storage.getItem(key)!==expected) {status='conflict';return false;}
      const raw=expected??JSON.stringify(profile);
      if (!active() || access.epoch!==epoch) return false;
      storage.setItem(key,raw);
      expected=raw;status='ready';return true;
    } catch {return false;}
    finally {busy=false;}
  }
  const session=Object.freeze({wallet,get status(){return access.revoked?'lock-lost':status;},get mode(){return access.mode;},get profile(){return profile;},
    get ownedCosmetics(){return Object.freeze([...owned()]);},
    get legacyEntitlements(){return access.legacy;},
    // Selected ID is durable intent; resolved ID is safe for the active renderer.
    get selectedCosmetic(){return equipped();},
    get renderableCosmetics(){return renderableIds;},
    get equippableCosmetics(){return Object.freeze(renderableIds.filter(equippable));},
    get equippedCosmetic(){const id=equipped();return equippable(id)?id:'base';},
    quote,purchase,equip,retryStorage});
  return {ok:true,session,migrationPending};
}
