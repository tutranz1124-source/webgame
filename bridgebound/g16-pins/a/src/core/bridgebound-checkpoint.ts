// Explicit versioned progression checkpoint. Never deserialize executable or transient combat state.
export const CHECKPOINT_VERSION=1;
export const ENDLESS_MAX_STAGE=200;
export type SaveRecord=Record<string,unknown>;
export function saveRecord(v:unknown,label='record'):SaveRecord{
 if(!v||typeof v!=='object'||Array.isArray(v))throw new RangeError('Invalid checkpoint '+label);
 return v as SaveRecord;
}
export function saveInt(v:unknown,min:number,max:number,label='integer'):number{
 if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)throw new RangeError('Invalid checkpoint '+label);
 return v;
}
export function saveBool(v:unknown,label='boolean'):boolean{
 if(typeof v!=='boolean')throw new RangeError('Invalid checkpoint '+label);return v;
}
export function saveEnum<T extends string>(v:unknown,ids:readonly T[],label='choice'):T{
 if(typeof v!=='string'||!ids.includes(v as T))throw new RangeError('Invalid checkpoint '+label);return v as T;
}
export function saveRanks<T extends string>(v:unknown,ids:readonly T[],cap:number):Partial<Record<T,number>>{
 const obj=saveRecord(v,'ranks'),result:Partial<Record<T,number>>={};
 for(const [id,value] of Object.entries(obj)){const key=saveEnum(id,ids,'rank id');result[key]=saveInt(value,1,cap,'rank');}return result;
}
export function saveIds<T extends string>(v:unknown,ids:readonly T[]):T[]{
 if(!Array.isArray(v)||v.length>ids.length)throw new RangeError('Invalid checkpoint ids');
 const out=v.map(x=>saveEnum(x,ids));if(new Set(out).size!==out.length)throw new RangeError('Duplicate checkpoint id');return out;
}
