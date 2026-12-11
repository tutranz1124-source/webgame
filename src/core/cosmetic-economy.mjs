// Offline diagnostics only. No reward, wallet or simulation mutation authority.
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
function row(s){
  if(!s||!finite(s.elapsed)||![s.goldCollected,s.goldSpent,s.autoGoldSpent,s.goldPending,s.wallet,s.kills,s.level].every(nat)||
      s.level<1||s.goldSpent!==0||s.autoGoldSpent!==0||s.wallet!==s.goldCollected||
      !Number.isSafeInteger(s.goldCollected+s.goldPending))throw new TypeError('Invalid cosmetic-only Gold sample');
  return Object.freeze({elapsed:s.elapsed,kills:s.kills,level:s.level,
    collected:s.goldCollected,pending:s.goldPending,wallet:s.wallet,
    generated:s.goldCollected+s.goldPending});
}
/** Accept only real fresh, live-economy probe output. No seeded/purchased builds. */
export function summarizeGoldIncome(scenario){
  if(!scenario||typeof scenario.id!=='string'||scenario.fixture?.fresh!==true||scenario.fixture?.liveEconomy!==true||
    scenario.fixture.gold!==0||scenario.fixture.build!==undefined||
    !['victory','defeat','sample-limit'].includes(scenario.reason)||
    !Array.isArray(scenario.checkpoints)||!scenario.checkpoints.length)throw new TypeError('Ineligible Gold probe');
  const rows=scenario.checkpoints.map(row),first=rows[0],last=row(scenario.final);
  if(first.elapsed!==0||first.collected!==0||first.pending!==0||first.kills!==0||first.level!==1||
    scenario.initial?.build?.spit!==1||scenario.initial?.wallet!==0||scenario.initial?.level!==1||
    Object.entries(scenario.initial.build).some(([id,rank])=>id!=='spit'&&typeof rank==='number'&&rank!==0))throw new TypeError('Not a fresh start');
  for(let i=1;i<rows.length;i++)if(rows[i].elapsed<rows[i-1].elapsed||rows[i].collected<rows[i-1].collected||rows[i].generated<rows[i-1].generated)
    throw new TypeError('Nonmonotonic Gold sample');
  const prev=rows.at(-1);
  if(last.elapsed<prev.elapsed||last.collected<prev.collected||last.generated<prev.generated||
     (scenario.reason==='victory'&&last.pending!==0))throw new TypeError('Invalid final Gold sample');
  return Object.freeze({id:scenario.id,movement:scenario.fixture.idle?'idle':'auto',
    outcome:scenario.reason,terminal:scenario.reason!=='sample-limit',...last,
    collectedPerMinute:last.elapsed>0?last.collected*60/last.elapsed:null,
    collectionFraction:last.generated>0?last.collected/last.generated:null,
    checkpoints:Object.freeze(rows)});
}
