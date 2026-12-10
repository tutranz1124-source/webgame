// Explicit diagnostic fixtures, not gameplay progression or save state.
// Replay a deterministic sequence of pose snapshots, with no simulation advance.
const max={health:3,speed:3,attack:3};
const arsenal={spit:5,slappy:5,bubble:5,wiring:5,...max};
const shock={spit:5,slappy:5,shock:5,...max};
const slobber={slobber:5,bubble:5,wiring:5,...max};
const dual={slobber:5,shock:5,...max};
const cases={
 base:{progression:{}},spit:{weapon:'spit'},slappy:{weapon:'slappy'},bubble:{weapon:'bubble'},wiring:{weapon:'wiring'},passives:{passive:true}, arsenal:{progression:arsenal},shock:{progression:shock},
 slobber:{progression:slobber},dual:{progression:dual},
 'shock-morph':{initial:arsenal,progression:shock},
 'slobber-morph':{initial:arsenal,progression:slobber},
 'dual-morph':{initial:arsenal,progression:dual},
 defeat:{progression:dual,defeated:true},victory:{progression:dual,victory:true},
 enemy:{kind:'enemy'},biter:{kind:'biter'},intern:{kind:'intern'},reject:{kind:'reject'},
 professor:{kind:'professor',boss:{tier:3,attackTier:3}}
};
export const FIXTURE_NAMES=Object.freeze(Object.keys(cases));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function param(params,key,fallback,min,max){
 const raw=params.get(key);if(raw===null||raw.trim()==='')return fallback;
 const n=Number(raw);return Number.isFinite(n)?clamp(n,min,max):fallback;
}
export function creatureFixture(params){
 const name=params.get('fixture');if(name===null)return null;
 if(!Object.hasOwn(cases,name))throw new RangeError('Unknown fixture: '+name);
 const c=cases[name],time=param(params,'fixtureTime',c.initial?.spit===5 ? .40 : (c.defeated||c.victory ? 1.25 : .8),0,2);
 const rank=Math.round(param(params,'fixtureRank',5,1,5));
 const progression=c.weapon?{[c.weapon]:rank}:c.passive?{health:Math.min(rank,3),speed:Math.min(rank,3),attack:Math.min(rank,3)}:{...c.progression};
 const angle=param(params,'fixtureAngle',30,-180,180)*Math.PI/180;
 const pose=['idle','windup','charge','recovery'].includes(params.get('fixturePose'))?params.get('fixturePose'):'idle';
 return {name,kind:c.kind||'player',initial:c.initial?{...c.initial}:null,progression,defeated:!!c.defeated,victory:!!c.victory,boss:c.boss?{...c.boss}:null,time,angle,pose};
}
export function fixtureFrames(f){
 const steps=Math.ceil(f.time/.05),out=[];
 for(let i=0;i<=steps;i++){
  const time=i===steps?f.time:i*.05,dt=i===0?0:time-out[i-1].time;
  const progression=f.initial&&i===0?f.initial:f.progression;
  const phase=f.pose==='idle'?'approach':f.pose;
  const charge=f.pose==='windup'?1:0,release=f.pose==='charge'?1:0;
  const cues={spitCharge:charge,spitRelease:release,slapCharge:charge,slapReach:release,
   bubbleCharge:charge,bubbleRelease:release,electricCharge:charge,electricRelease:release,slapWorldHeading:.65};
  out.push({time,dt,progression,cues,act:{phase,wind:charge,recovery:f.pose==='recovery'?1:0},
    defeated:f.defeated,victory:f.victory});
 }
 return out;
}
