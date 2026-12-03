import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isExpired, sameContent, validateOpportunity} from '../lib/radar-model.ts';
import fs from 'node:fs';
const seed=JSON.parse(fs.readFileSync(new URL('../lib/seed.json',import.meta.url),'utf8'));
test('date-only Korean deadline remains open throughout the published day',()=>{
 const o={deadline:'2026-12-04',deadline_timezone:'Asia/Seoul'};
 assert.equal(isExpired(o,new Date('2026-12-04T23:59:59+09:00')),false);
 assert.equal(isExpired(o,new Date('2026-12-05T00:00:00+09:00')),true);
});
test('date-only foreign deadline follows its own local calendar',()=>{
 const o={deadline:'2026-12-04',deadline_timezone:'America/Los_Angeles'};
 assert.equal(isExpired(o,new Date('2026-12-05T07:59:59Z')),false);
 assert.equal(isExpired(o,new Date('2026-12-05T08:00:00Z')),true);
});
test('precise researcher deadline respects its UTC offset',()=>{
 const o={deadline:'2026-12-07T18:00:00+09:00'};
 assert.equal(isExpired(o,new Date('2026-12-07T08:59:59Z')),false);
 assert.equal(isExpired(o,new Date('2026-12-07T09:00:01Z')),true);
});
test('rechecking evidence does not create a factual change',()=>{
 const a=seed.opportunities[0];const b=structuredClone(a);b.checked_at='2026-12-03';b.evidence[0].checked_at='2026-12-03';b.last_seen='tomorrow';
 assert.equal(sameContent(a,b),true);b.deadline='2026-12-08T18:00:00+09:00';assert.equal(sameContent(a,b),false);
});
test('all initial researched records meet the ingestion contract',()=>{for(const o of seed.opportunities)assert.doesNotThrow(()=>validateOpportunity(o));});
test('malformed records and unsafe URLs cannot poison the dashboard',()=>{
 for(const patch of [{topics:{}},{title:{}},{sponsor:[]},{requirements:[{}]},{official_url:'javascript:alert(1)'},{deadline:'2026-12-07T18:00:00'}])assert.throws(()=>validateOpportunity({...seed.opportunities[0],...patch}));
});

test('unverified or redirected calls cannot start preparation even when an old form is verified',async()=>{
 const {assertPreparationAvailable}=await import('../lib/radar-model.ts');
 const historical={status:'monitoring',proposal_format:{status:'verified',sections:[{title:'Old application'}]}};
 assert.throws(()=>assertPreparationAvailable(historical,new Date('2026-12-02T01:00:00Z')),/current application route/);
 assert.throws(()=>assertPreparationAvailable({status:'rolling',application_verification:{current_application_verified:false}}),/current application route/);
});

test('closed and restricted calls are blocked while verified active statuses remain available',async()=>{
 const {assertPreparationAvailable}=await import('../lib/radar-model.ts');
 const at=new Date('2026-12-02T01:00:00Z');
 const verifiedCall={status:'open',deadline:'2027-12-31',call_verification:{kind:'dated_call',verified:true,source_url:'https://example.org/call',checked_at:'2026-12-02',application_deadline:'2027-12-31'}};
 for(const patch of [{status:'closed'},{deadline:'2026-12-01',deadline_timezone:'Asia/Seoul'},{eligibility_status:'ineligible'}])assert.throws(()=>assertPreparationAvailable({...verifiedCall,...patch},at));
 for(const status of ['open','upcoming'])assert.doesNotThrow(()=>assertPreparationAvailable({...verifiedCall,status},at));
 const rolling={status:'rolling',call_verification:{kind:'rolling_application',verified:true,source_url:'https://example.org/apply',checked_at:at.toISOString()}};
 assert.doesNotThrow(()=>assertPreparationAvailable(rolling,at));
 for(const status of ['open','rolling','upcoming'])assert.throws(()=>assertPreparationAvailable({status},at),/actual December 2026 \/ 2027 call/);
});
