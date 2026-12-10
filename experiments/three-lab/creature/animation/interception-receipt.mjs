// A3.5 receipt metadata: no projectile creation, damage or VFX authority.
export function validInterception(v){
 return !!v&&typeof v==='object'&&!Array.isArray(v)&&Number.isSafeInteger(v.projectileId)&&v.projectileId>=0&&Number.isFinite(v.x)&&Number.isFinite(v.y);
}
export function copyInterception(v){
 return Object.freeze({projectileId:v.projectileId,x:v.x,y:v.y});
}
