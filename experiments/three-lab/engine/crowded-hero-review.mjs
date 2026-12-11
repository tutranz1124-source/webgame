// G14D17: unsaved live-combat visual review, not a benchmark or new difficulty.
export function crowdedHeroReviewEnabled(params,ready){
 return ready===true&&params.get('practice')==='1'&&params.get('profile')==='1'&&params.get('benchmark')!=='1'&&params.get('crowdedHeroReview')==='1';
}
export function heroScreenshotCrop(bounds,canvas,viewport,padding=16){
 if(!bounds||!canvas||!viewport||![bounds.left,bounds.right,bounds.top,bounds.bottom,canvas.x,canvas.y,canvas.width,canvas.height,viewport.width,viewport.height,padding].every(Number.isFinite)||bounds.right<=bounds.left||bounds.bottom<=bounds.top||canvas.width<=0||canvas.height<=0||viewport.width<=0||viewport.height<=0||padding<0)return null;
 const left=Math.max(0,canvas.x,Math.floor(canvas.x+bounds.left-padding)),top=Math.max(0,canvas.y,Math.floor(canvas.y+bounds.top-padding));
 const right=Math.min(viewport.width,canvas.x+canvas.width,Math.ceil(canvas.x+bounds.right+padding)),bottom=Math.min(viewport.height,canvas.y+canvas.height,Math.ceil(canvas.y+bounds.bottom+padding));
 return right-left>=1&&bottom-top>=1?{x:left,y:top,width:right-left,height:bottom-top}:null;
}

const requiredCrowdedGates=Object.freeze(['jointDeformation','head','talons','palette','framing','danger','lighting','tactics']);
export function crowdedHeroReviewStatus(params,gates){
 const requested=params.get('crowdedHeroReview')==='1';
 const missing=requiredCrowdedGates.filter(k=>gates?.[k]!==true);
 if(params.get('practice')!=='1')missing.push('practice');
 if(params.get('profile')!=='1')missing.push('profile');
 if(params.get('benchmark')==='1')missing.push('nonbenchmark');
 return {requested,enabled:crowdedHeroReviewEnabled(params,missing.length===0),missing};
}
