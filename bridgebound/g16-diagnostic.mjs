// Isolated diagnostic only. A approved core, B native-tested candidate.
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from './g16-pins/a/src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {sampleBridgeboundCrawler} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {createGrandCrossingSession} from './renaissance-session.mjs';
export {R};
export function createG16Run({runId,seed=0,policy='balanced'}){return new BridgeboundRun(runId,seed,'breach','riposte','viabilityTrial','momentumTrial','none','warGauntlets','none','baseline','none','grandCrossing',policy);}
export function createG16Diagnostic(THREE,scene,options){return createGrandCrossingSession(THREE,scene,{...options,createRun:createG16Run,rules:R,warriorSampler:sampleBridgeboundGauntletFrame,crawlerSampler:sampleBridgeboundCrawler});}
