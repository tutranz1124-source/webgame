// Bounded diagnostic samples, not hardware FPS certification.
export function createFrameSamples(capacity=240){
 if(!Number.isSafeInteger(capacity)||capacity<1)throw RangeError('Invalid sample capacity');
 const frames=[],submit=[];let framesSeen=0,submitsSeen=0;
 function add(a,value){if(!Number.isFinite(value)||value<0)return;if(a.length===capacity)a.shift();a.push(value);}
 function stats(a){if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),at=p=>b[Math.ceil(p*b.length)-1];return {samples:b.length,p50:at(.5),p95:at(.95),max:b.at(-1)};}
 return {frame(ms){if(Number.isFinite(ms)&&ms>=0){framesSeen++;add(frames,ms);}},submit(ms){if(Number.isFinite(ms)&&ms>=0){submitsSeen++;add(submit,ms);}},reset(){frames.length=submit.length=framesSeen=submitsSeen=0;},read:()=>({rafMs:stats(frames),cpuSubmitMs:stats(submit),framesSeen,submitsSeen,capacity})};
}
export function movementVector(keys,pointerKeys,vectors){
 const directions=new Set([...keys,...pointerKeys].filter(k=>Object.hasOwn(vectors,k)).map(k=>vectors[k].join(',')));
 let x=0,y=0;for(const d of directions){const [a,b]=d.split(',').map(Number);x+=a;y+=b;}return {x,y};
}
