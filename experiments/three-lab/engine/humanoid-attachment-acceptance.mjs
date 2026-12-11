// G14D16: browser acceptance helpers, no production pose changes.
// Exact equality for shared tether endpoint; numeric tolerance only for
// independently calculated socket coordinates.
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
export const ATTACHMENT_SOCKET_TOLERANCE=1e-7;
export function attachmentAcceptance(review){
 const a=review?.attachment,e=review?.evidence;
 if(review?.status!=='clear'||review.source!=='settled-zero-weight'||review.progress!==1||!vector(a?.glandPosition)||!vector(e?.handSocket)||!vector(a?.tethers?.gland?.points?.[2]))
  return {valid:false,reason:'invalid-settled-candidate'};
 const distance=Math.hypot(...a.glandPosition.map((v,i)=>v-e.handSocket[i]));
 const exactTether=a.glandPosition.every((v,i)=>v===a.tethers.gland.points[2][i]);
 const floors=[e.glandBottom,e.tetherCenterlineBottom,...(Array.isArray(e.handBottoms)&&e.handBottoms.length===2?e.handBottoms:[NaN])];
 const finiteFloors=floors.every(Number.isFinite);
 const minimumFloor=finiteFloors?Math.min(...floors):null;
 return {valid:distance<=ATTACHMENT_SOCKET_TOLERANCE&&exactTether&&finiteFloors&&minimumFloor>=-ATTACHMENT_SOCKET_TOLERANCE,distance,exactTether,minimumFloor};
}
export function inheritedBrowserRef(ref){
 const aliases=['refs/heads/dev/g08-g14d14-posed-clearance-review','refs/heads/dev/g08-g14d15-clearance-evidence-review','refs/heads/dev/g08-g14d16-attachment-acceptance-review','refs/heads/dev/g08-g14d17-crowded-hero-review','refs/heads/dev/g08-g14d18-crowded-init-review','refs/heads/dev/g08-g14d19-piston-live-review','refs/heads/dev/g08-g14d20-duel-camera-review','refs/heads/dev/g08-g14d21-spine-live-review','refs/heads/dev/g08-g14d23-bridge-live-review','refs/heads/dev/g08-g14d24-spine-yaw-review','refs/heads/dev/g08-g14d25-grounded-bridge-review','refs/heads/dev/g08-g14d26-combat-consolidation-review','refs/heads/dev/g08-g14d27-focused-enemy-bridge-review','refs/heads/dev/g08-g14d28-anchored-combat-review','refs/heads/dev/g08-g14d29-paced-combat-review','refs/heads/dev/g08-g14d30-combat-trace-review','refs/heads/dev/g08-g14d31-compact-combat-review','refs/heads/dev/g08-g14d32-contact-trace-host-review'];
 return aliases.includes(ref)?'refs/heads/dev/g08-g14d13-joint-deformation-review':ref;
}
