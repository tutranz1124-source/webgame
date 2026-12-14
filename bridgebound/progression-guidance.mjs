// D-owned, read-only contextual guidance. The core owns eligibility and purchases.
export function progressionGuidance(s,{pendingSkill=null,pendingElement=null,investment=null}={}){
 const row=(stage,title,detail,action=null,skillId=null)=>({stage,title,detail,action,skillId});
 if(!s)return row('intro','Defend the bridge','Your warrior engages automatically. Earn XP, choose skills and attune an element.');
 if(s.status==='defeat')return row('ended','Review your build','Try a different skill order or element on your next run.');
 if(s.paused)return row('paused','Run paused','Resume to continue combat and make build choices.');
 const skills=new Map(s.skills.map(n=>[n.id,n])),double=skills.get('doubleStrike'),guard=skills.get('ironGuard'),mastery=skills.get('resonantImpact');
 if(pendingSkill||pendingElement)return row('pending','Choice queued','Your selection applies on the next simulation tick.');
 if(investment?.runId===s.runId){
  const order=investment.plan==='mastery'&&s.balanceProfile==='masteryTrial'?['ironGuard','resonantImpact']:['doubleStrike','ironGuard','resonantImpact'];
  const next=order.find(id=>!skills.get(id)?.owned),name=skills.get(next)?.name;
  if(s.attunementAvailable&&investment.element===null)return row('attune','Choose an element','Automatic investment leaves elemental choice to you.','element-options');
  return row('investment','Automatic investment active',next?'Next priority: '+name+'. Only earned points are spent; manual choices take priority.':'Chosen skill path complete. Remaining points are saved.');
 }
 if(s.attunementAvailable)return row('attune','Choose an element',s.balanceProfile==='masteryTrial'?'Fire adds burn damage. Earth single punches retain normal recovery; combos add 11 ticks and ready a ward. Your choice lasts this run.':'Fire adds burn damage. Earth trades slower recovery for a defensive ward. Your choice lasts this run.','element-options');
 if(!double?.owned&&double?.available)return row('double','Suggested: Double Strike','An extra punch gives enemies fewer chances to attack. Iron Guard is also a valid choice.','skill-options','doubleStrike');
 if(!guard?.owned&&guard?.available)return row('guard','Suggested: Iron Guard','After landing a punch, your next stationary melee hit can be reduced. This complements Double Strike.','skill-options','ironGuard');
 if(mastery?.available)return row('mastery','Unlock your signature','Resonant Impact opens your elemental signature. It costs '+mastery.cost+' skill points.','skill-options','resonantImpact');
 if(!double?.owned||!guard?.owned)return row('earn','Earn your next skill point','Defeat creatures to gain XP. Spending early points can reduce incoming pressure; saving every point is risky.');
 if(!s.element)return row('approach','Elemental awakening','Reach level '+s.attunementLevel+' to choose Fire or Earth.');
 if(!mastery?.owned)return row('save','Build toward Resonant Impact','Reach level '+mastery.requiredLevel+' and save '+mastery.cost+' points to unlock your signature.');
 const sig=s.signature;
 if(sig?.unlocked&&sig.charge===sig.chargeRequired)return row('ready',sig.name+' ready','Your next eligible landed attack releases the signature automatically.');
 if(sig?.unlocked)return row('charge',sig.name+' charging',sig.description);
 return row('fight','Hold the bridge','Your build is active. Keep fighting and review your results.');
}
