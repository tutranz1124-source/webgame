// Semantic read-only metadata for B/D diagnostics, never collision exemptions.
// Object-local rather than geometry/material metadata (those resources may be shared).
const token=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(v);
const roles=Object.freeze({organ:Object.freeze(['neck','core','detail','fist']),passive:Object.freeze(['surface']),appendage:Object.freeze(['main','fork','instances'])});
export function mutationArtPartIdentity(family,id,role,detail){
 if(!Object.hasOwn(roles,family)||!token(id)||!roles[family].includes(role)||(role==='detail'?!token(detail):detail!==undefined))throw RangeError('Invalid mutation art identity');
 return Object.freeze({family,id,role,...(detail===undefined?{}:{detail}),key:[family,id,role,...(detail===undefined?[]:[detail])].join(':')});
}
export function tagMutationArtPart(mesh,family,id,role,detail){
 if(!mesh||typeof mesh!=='object')throw RangeError('Expected mutation art object');
 const value=mutationArtPartIdentity(family,id,role,detail);
 // Support lightweight test adapters while keeping actual Three mesh metadata local.
 (mesh.userData??={}).mutationArtPart=value;return mesh;
}
export function readMutationArtPart(mesh){
 const p=mesh?.userData?.mutationArtPart;if(!p)return null;
 try{const q=mutationArtPartIdentity(p.family,p.id,p.role,p.detail);return q.key===p.key?q:null;}catch{return null;}
}
