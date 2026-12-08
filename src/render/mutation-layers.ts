import { transferFusionRank } from '../core/fusion.ts';
// Full-canvas transparent attachments share Nib's 144x144 art coordinate system.
export type Ranks = Readonly<{spit:number;speed:number;health:number;slappy?:number;attack?:number;bubble?:number;wiring?:number;shock?:number;unstableId?:'absolute_unit'|'badly_overcharged'|null}>;
export type LayerKey = 'legs' | 'nib' | 'skin' | 'gland' | 'arm' | 'nerves' | 'belly' | 'coil' | 'shockbody' | 'unit' | 'overcharge';
export type Layer = Readonly<{key:LayerKey;scale:number;y:number}>;
export function mutationLayers(ranks:Ranks):Layer[] {
  const layers:Layer[]=[];
  if(ranks.speed>0)layers.push({key:'legs',scale:1+(ranks.speed-1)*.06,y:.09});
  layers.push({key:'nib',scale:1,y:0});
  if(ranks.health>0)layers.push({key:'skin',scale:1+(ranks.health-1)*.05,y:0});
  if(ranks.spit>1)layers.push({key:'gland',scale:1+(ranks.spit-2)*.035,y:0});
  if((ranks.slappy??0)>0)layers.push({key:'arm',scale:1+((ranks.slappy??1)-1)*.04,y:0});
  if((ranks.attack??0)>0)layers.push({key:'nerves',scale:1+((ranks.attack??1)-1)*.04,y:0});
  if((ranks.bubble??0)>0)layers.push({key:'belly',scale:1+((ranks.bubble??1)-1)*.04,y:.06});
  if((ranks.wiring??0)>0)layers.push({key:'coil',scale:1+((ranks.wiring??1)-1)*.035,y:0});
  if((ranks.shock??0)>0)layers.push({key:'shockbody',scale:1+((ranks.shock??1)-1)*.035,y:0});
  if(ranks.unstableId==='absolute_unit')layers.push({key:'unit',scale:1.13,y:.06});
  if(ranks.unstableId==='badly_overcharged')layers.push({key:'overcharge',scale:1.08,y:0});
  return layers;
}
export function previewRanks(ranks:Ranks,id:string):Ranks {
  if(id==='fusion'){const a=ranks.bubble??0,b=ranks.wiring??0;return {...ranks,bubble:0,wiring:0,shock:transferFusionRank(a,b)??0,...(ranks.unstableId!==undefined?{unstableId:ranks.unstableId}:{})};}
  if(id==='shock')return {...ranks,shock:(ranks.shock??0)+1,...(ranks.unstableId!==undefined?{unstableId:ranks.unstableId}:{})};
  return {spit:ranks.spit+(id==='spit'?1:0),speed:ranks.speed+(id==='speed'?1:0),health:ranks.health+(id==='health'?1:0),...(ranks.slappy!==undefined||id==='slappy'?{slappy:(ranks.slappy??0)+(id==='slappy'?1:0)}:{}),...(ranks.attack!==undefined||id==='attack'?{attack:(ranks.attack??0)+(id==='attack'?1:0)}:{}),...(ranks.bubble!==undefined||id==='bubble'?{bubble:(ranks.bubble??0)+(id==='bubble'?1:0)}:{}),...(ranks.wiring!==undefined||id==='wiring'?{wiring:(ranks.wiring??0)+(id==='wiring'?1:0)}:{}),...(ranks.shock!==undefined?{shock:ranks.shock}:{}),...(ranks.unstableId!==undefined?{unstableId:ranks.unstableId}:{})};
}
