import type {BridgeboundRun, BridgeboundInput, BridgeboundSkillId, BridgeboundElementId} from './bridgebound.ts';

type Snapshot=ReturnType<BridgeboundRun['snapshot']>;
export type BridgeboundInvestmentPolicy=Readonly<{
  runId:string;
  plan:'technique'|'mastery';
  // Null deliberately leaves elemental selection to the player.
  element:BridgeboundElementId|null;
}>;

const ORDERS=Object.freeze({
  technique:Object.freeze(['doubleStrike','ironGuard','resonantImpact'] as const),
  mastery:Object.freeze(['ironGuard','resonantImpact'] as const)
});

// Pure opt-in planner: the host must explicitly provide a run-scoped policy.
// The core remains the only authority for purchase/attunement and receipts.
// No implicit choice, saved preference, timer, XP grant, or mutation.
export function planBridgeboundInvestment(
  snapshot:Snapshot,
  policy:BridgeboundInvestmentPolicy|null,
  manual:BridgeboundInput={}
):BridgeboundInput {
  if(!policy||snapshot.status!=='running'||snapshot.paused||policy.runId!==snapshot.runId)return manual;
  if(policy.plan!=='technique'&&policy.plan!=='mastery')return manual;
  if(policy.element!==null&&policy.element!=='fire'&&policy.element!=='earth')return manual;
  // A real manual command always has priority, including stale commands that
  // the core will reject. Do not replace it with an automatic action.
  if(manual.purchase!==undefined||manual.attune!==undefined)return manual;
  // A different element chosen manually wins; require fresh explicit policy.
  if(snapshot.element!==null&&policy.element!==null&&snapshot.element!==policy.element)return manual;
  const order:readonly BridgeboundSkillId[]=ORDERS[policy.plan];
  const next=order.find(id=>!snapshot.skills.some(skill=>skill.id===id&&skill.owned));
  const skill=snapshot.skills.find(item=>item.id===next);
  // At most one automatic intent per tick, with no skipping a chosen priority.
  // An explicit element can be selected while waiting for Resonant Impact.
  if(skill?.available&&snapshot.availableSkillPoints>=skill.cost){
    return {...manual,purchase:{runId:snapshot.runId,skillId:skill.id}};
  }
  if(policy.element!==null&&snapshot.element===null&&snapshot.attunementAvailable&&
     snapshot.elements.some(item=>item.id===policy.element&&item.available)){
    return {...manual,attune:{runId:snapshot.runId,element:policy.element}};
  }
  return manual;
}
