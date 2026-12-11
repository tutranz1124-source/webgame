import test from 'node:test';
import assert from 'node:assert/strict';
import {attachmentAcceptance,inheritedBrowserRef} from './humanoid-attachment-acceptance.mjs';
const fixture=()=>({status:'clear',source:'settled-zero-weight',progress:1,attachment:{glandPosition:[14.995384579250983,17.22925973284139,.507617199245924],tethers:{gland:{points:[[0,1,0],[1,2,0],[14.995384579250983,17.22925973284139,.507617199245924]]}}},evidence:{handSocket:[14.995384579250983,17.22925973284139,.5076171992459239],glandBottom:4,handBottoms:[3,2],tetherCenterlineBottom:1}});
test('observed D12 one-ULP rounding is accepted, genuine socket/tether/floor errors rejected',()=>{
 const a=fixture(),q=attachmentAcceptance(a);assert.equal(q.valid,true);assert.ok(q.distance>0&&q.distance<1e-14);assert.equal(q.exactTether,true);
 a.evidence.handSocket[2]+=.001;assert.equal(attachmentAcceptance(a).valid,false);
 const b=fixture();b.attachment.tethers.gland.points[2][0]+=1e-10;assert.equal(attachmentAcceptance(b).valid,false);
 const c=fixture();c.evidence.handBottoms[0]=-.001;assert.equal(attachmentAcceptance(c).valid,false);
 c.evidence.handBottoms=[1,NaN];assert.equal(attachmentAcceptance(c).valid,false);
 assert.equal(attachmentAcceptance({status:'blocked'}).valid,false);
});
test('D14-D16 explicitly inherit D13 acceptance; other refs remain unchanged',()=>{
 for(const ref of ['dev/g08-g14d14-posed-clearance-review','dev/g08-g14d15-clearance-evidence-review','dev/g08-g14d16-attachment-acceptance-review','dev/g08-g14d17-crowded-hero-review','dev/g08-g14d18-crowded-init-review','dev/g08-g14d19-piston-live-review','dev/g08-g14d20-duel-camera-review','dev/g08-g14d21-spine-live-review','dev/g08-g14d23-bridge-live-review','dev/g08-g14d24-spine-yaw-review'])assert.equal(inheritedBrowserRef('refs/heads/'+ref),'refs/heads/dev/g08-g14d13-joint-deformation-review');
 for(const ref of ['refs/heads/main','refs/heads/dev/g08-g14d17-unknown','refs/heads/dev/g08-g14d12-palette-review',undefined])assert.equal(inheritedBrowserRef(ref),ref);
});
