// Pure host callback for D's createFrame(previous, snapshot, events) injection.
// Invoke on every authoritative tick, BEFORE any mesh/asset/terminal visibility gate.
// The host owns previous and MUST clear it on restart; never reconstruct missing ticks.
import {createReforgedPresentation,advanceReforgedPresentation} from './g18-presentation-contract.mjs';

export function buildReforgedHostFrame(previous,snapshot,events){
 if(!Array.isArray(events))throw new TypeError('Complete authoritative event batch required');
 if(previous===null||previous===undefined){
  if(events.length!==0)throw new RangeError('Initial frame must not contain receipts');
  return createReforgedPresentation(snapshot);
 }
 return advanceReforgedPresentation(previous,snapshot,events);
}
