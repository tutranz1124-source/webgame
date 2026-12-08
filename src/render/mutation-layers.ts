// Full-canvas transparent attachments share Nib's 144x144 art coordinate system.
export type Ranks = Readonly<{spit:number;speed:number;health:number;slappy?:number;attack?:number}>;
export type LayerKey = 'legs' | 'nib' | 'skin' | 'gland' | 'arm' | 'nerves';
export type Layer = Readonly<{key:LayerKey;scale:number;y:number}>;
export function mutationLayers(ranks:Ranks):Layer[] {
  const layers:Layer[]=[];
  if(ranks.speed>0)layers.push({key:'legs',scale:1+(ranks.speed-1)*.06,y:.09});
  layers.push({key:'nib',scale:1,y:0});
  if(ranks.health>0)layers.push({key:'skin',scale:1+(ranks.health-1)*.05,y:0});
  if(ranks.spit>1)layers.push({key:'gland',scale:1+(ranks.spit-2)*.035,y:0});
  if((ranks.slappy??0)>0)layers.push({key:'arm',scale:1+((ranks.slappy??1)-1)*.04,y:0});
  if((ranks.attack??0)>0)layers.push({key:'nerves',scale:1+((ranks.attack??1)-1)*.04,y:0});
  return layers;
}
export function previewRanks(ranks:Ranks,id:string):Ranks {
  return {spit:ranks.spit+(id==='spit'?1:0),speed:ranks.speed+(id==='speed'?1:0),health:ranks.health+(id==='health'?1:0),...(ranks.slappy!==undefined||id==='slappy'?{slappy:(ranks.slappy??0)+(id==='slappy'?1:0)}:{}),...(ranks.attack!==undefined||id==='attack'?{attack:(ranks.attack??0)+(id==='attack'?1:0)}:{})};
}
