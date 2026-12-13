// D-owned presentation helpers. No gameplay or clock mutation.
export function renderPixelRatio(quality,dpr){
  if(quality!=='standard'&&quality!=='light')throw RangeError('Unknown render quality');
  const safe=Number.isFinite(dpr)&&dpr>0?dpr:1;
  return Math.min(quality==='light'?1:1.5,safe);
}
export function setProperty(node,key,value){
  if(node[key]!==value){node[key]=value;return true;}
  return false;
}
export function setText(node,value){return setProperty(node,'textContent',String(value));}
export function setAttributeValue(node,key,value){
  const str=String(value);if(node.getAttribute(key)===str)return false;
  node.setAttribute(key,str);return true;
}
