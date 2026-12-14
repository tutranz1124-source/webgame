// D: optional pinned local OGG sample bank, no runtime external requests.
// A reviewed manifest supplies exact file names, lengths, hashes and cue mapping.
const ALLOWED=new Set(['punch','followup','bite','guard','ward','guardWard','infernoFist','seismicFist','defeat','bladeSlash','clawRake','clawFollowup','heavyThud']);
const MAX_PENDING_SAMPLES=2;
export function createLocalImpactBank({baseUrl,manifest,fetcher=globalThis.fetch.bind(globalThis),origin=globalThis.location?.origin}){
 const base=new URL(baseUrl);if(base.origin!==origin||!['http:','https:'].includes(base.protocol)||!base.pathname.endsWith('/')||base.search||base.hash||base.username||base.password)throw Error('Invalid local audio directory');
 if(!Array.isArray(manifest)||manifest.length>ALLOWED.size)throw Error('Invalid audio manifest');
 const rows=new Map();let total=0;
 for(const row of manifest){
  const {kind,file,bytes,sha256}=row;
  if(!ALLOWED.has(kind)||rows.has(kind)||!/^[-a-zA-Z0-9_]+\.ogg$/.test(file)||!Number.isSafeInteger(bytes)||bytes<4||bytes>256*1024||!/^[0-9a-f]{64}$/.test(sha256))throw Error('Invalid pinned sample');
  total+=bytes;if(total>1024*1024)throw Error('Audio size budget exceeded');rows.set(kind,{file,bytes,sha256});
 }
 const abort=new AbortController(),buffers=new Map(),errors=new Map();let pending=null,closed=false;
 async function one(context,kind,row){
  try{
   const r=await fetcher(new URL(row.file,base).href,{signal:abort.signal,redirect:'error',credentials:'same-origin'});
   if(!r.ok)throw Error('HTTP '+r.status);
   const reader=r.body?.getReader();if(!reader)throw Error('No sample body');const bytes=new Uint8Array(row.bytes);let n=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>bytes.length)throw Error('Sample size exceeded');bytes.set(value,n);n+=value.length;}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
   if(n!==bytes.length||new TextDecoder().decode(bytes.subarray(0,4))!=='OggS')throw Error('Sample header/length mismatch');
   if(closed)return;
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   if(hash!==row.sha256)throw Error('Sample hash mismatch');
   if(closed)return;
   const decoded=await context.decodeAudioData(bytes.buffer);
   if(closed)return;
   if(!Number.isFinite(decoded.duration)||decoded.duration<=0||decoded.duration>2||decoded.numberOfChannels<1||decoded.numberOfChannels>2||decoded.length>384000)throw Error('Decoded sample budget exceeded');
   let peak=0;
   for(let c=0;c<decoded.numberOfChannels;c++){const pcm=decoded.getChannelData(c);for(const x of pcm){if(!Number.isFinite(x))throw Error('Invalid audio PCM');peak=Math.max(peak,Math.abs(x));}}
   if(peak<.005)throw Error('Silent sample');
   const gain=Math.min(1,.5/peak);
   for(let c=0;c<decoded.numberOfChannels;c++){const pcm=decoded.getChannelData(c);for(let i=0;i<pcm.length;i++)pcm[i]*=gain;}
   if(!closed)buffers.set(kind,decoded);
  }catch(e){if(!closed)errors.set(kind,String(e?.message??e));}
 }
 function load(context){
  if(closed)return Promise.resolve();
  if(!pending){
   const entries=[...rows];
   let index=0;
   async function worker(){
    while(!closed&&index<entries.length){
     const [kind,row]=entries[index++];
     await one(context,kind,row);
    }
   }
   pending=Promise.all(Array.from({length:Math.min(MAX_PENDING_SAMPLES,entries.length)},worker));
  }
  return pending;
 }
 return {load,get:kind=>closed?null:buffers.get(kind)??null,dispose(){if(closed)return;closed=true;abort.abort();buffers.clear();errors.clear();},diagnostics:()=>({closed,ready:[...buffers.keys()],errors:Object.fromEntries(errors)})};
}
