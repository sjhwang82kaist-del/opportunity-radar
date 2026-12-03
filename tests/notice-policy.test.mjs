import {test} from 'node:test';
import assert from 'node:assert/strict';
import {actualNoticeAllowed, scopeActualNotices} from '../lib/notice-policy.ts';
import {isExpired} from '../lib/opportunity-time.ts';

const now = new Date('2026-12-03T10:00:00+09:00');
const verification = {kind:'dated_call', verified:true, source_url:'https://company.example.edu/research/2027-call', checked_at:'2026-12-03', call_year:2027};
const call = {id:'verified-call', status:'open', deadline:'2026-12-04', deadline_timezone:'Asia/Seoul', call_verification:verification};
const rolling = {...call, id:'rolling', status:'rolling', deadline:null, call_verification:{...verification, kind:'rolling_application'}};

test('verified December 2026 and 2027 rounds pass without relying on a title or relevance score', () => {
 assert.equal(actualNoticeAllowed(call, now), true);
 assert.equal(actualNoticeAllowed({...call, deadline:'2027-05-31', call_verification:{...verification, call_year:undefined}}, now), true);
 assert.equal(actualNoticeAllowed({...call, status:'upcoming', deadline:null}, now), true);
 assert.equal(actualNoticeAllowed({...call, deadline:null, call_verification:{...verification, call_year:undefined, application_deadline:'2027-01-15'}}, now), true);
});

test('legacy deadline, current-route flag, and include override cannot replace verified call metadata', () => {
 for(const patch of [{call_verification:undefined}, {call_verification:{verified:true}}, {call_verification:{...verification, kind:'research_channel'}}, {call_verification:{...verification, verified:false}}]) {
  assert.equal(actualNoticeAllowed({...call, relevance_score:100, curation_override:'include', current_application_verified:true, ...patch}, now), false);
 }
});

test('channels, non-calls, history, monitoring and closed rows stay excluded even with current verification', () => {
 for(const listing_kind of ['research_channel', 'non_call', 'historical']) {
  assert.equal(actualNoticeAllowed({...call, listing_kind, curation_override:'include'}, now), false);
  assert.equal(actualNoticeAllowed({...call, curation:{listing_kind}}, now), false);
 }
 for(const status of ['monitoring', 'closed', 'unknown', undefined]) assert.equal(actualNoticeAllowed({...call, status}, now), false);
});

test('an explicit negative current-application check overrides dated and rolling metadata at every supported level', () => {
 for(const record of [call, rolling]) {
  assert.equal(actualNoticeAllowed({...record, current_application_verified:false}, now), false);
  for(const key of ['verification', 'application_verification', 'call_verification']) {
   assert.equal(actualNoticeAllowed({...record, [key]:{...record[key], current_application_verified:false}}, now), false);
  }
 }
});

test('Korean date-only deadline remains allowed through the whole published day', () => {
 assert.equal(actualNoticeAllowed(call, new Date('2026-12-04T23:59:59.999+09:00')), true);
 assert.equal(actualNoticeAllowed(call, new Date('2026-12-05T00:00:00+09:00')), false);
});

test('date-only deadline follows the disclosed foreign timezone rather than the Korean or UTC date', () => {
 const foreign = {...call, deadline_timezone:'America/Los_Angeles'};
 assert.equal(actualNoticeAllowed(foreign, new Date('2026-12-05T07:59:59.999Z')), true);
 assert.equal(actualNoticeAllowed(foreign, new Date('2026-12-05T08:00:00Z')), false);
});

test('an undisclosed or invalid timezone preserves a verified date-only call until the Korean calendar day ends', () => {
 const lastInstant = new Date('2026-12-04T23:59:59.999+09:00');
 const nextDay = new Date('2026-12-05T00:00:00+09:00');
 for(const deadline_timezone of ['미공개', 'Invalid/Zone', '', undefined]) {
  const record = {...call, deadline_timezone};
  const before = JSON.stringify(record);
  assert.equal(isExpired(record, lastInstant), false);
  assert.equal(actualNoticeAllowed(record, lastInstant), true);
  assert.equal(isExpired(record, nextDay), true);
  assert.equal(actualNoticeAllowed(record, nextDay), false);
  assert.equal(JSON.stringify(record), before, 'fallback must not rewrite the published timezone');
 }
});

test('an undisclosed timezone also expires a date stored only in verified application metadata', () => {
 const record = {...call, deadline:null, deadline_timezone:'미공개', call_verification:{...verification, application_deadline:'2027-01-15'}};
 assert.equal(actualNoticeAllowed(record, new Date('2027-01-15T23:59:59.999+09:00')), true);
 assert.equal(actualNoticeAllowed(record, new Date('2027-01-16T00:00:00+09:00')), false);
 assert.equal(record.deadline_timezone, '미공개');
});

test('an exact closing instant uses the existing isExpired boundary and UTC offset', () => {
 const timed = {...call, deadline:'2026-12-04T18:00:00+09:00'};
 const closing = new Date('2026-12-04T09:00:00Z');
 assert.equal(isExpired(timed, closing), false);
 assert.equal(actualNoticeAllowed(timed, closing), true);
 assert.equal(actualNoticeAllowed(timed, new Date(closing.getTime() + 1)), false);
});

test('a 2027 label cannot revive an old deadline in either factual field', () => {
 assert.equal(actualNoticeAllowed({...call, deadline:'2025-11-24T15:00:00+09:00'}, now), false);
 assert.equal(actualNoticeAllowed({...call, call_verification:{...verification, application_deadline:'2025-11-24T15:00:00+09:00'}}, now), false);
});

test('dated rounds require December 2026/2027 timing and do not infer a new cycle from an unrelated year', () => {
 const earlier = new Date('2026-11-01T00:00:00Z');
 const checked = {...verification, checked_at:'2026-10-31'};
 assert.equal(actualNoticeAllowed({...call, deadline:'2026-11-30', call_verification:checked}, earlier), false);
 assert.equal(actualNoticeAllowed({...call, deadline:'2028-01-01'}, now), false);
 assert.equal(actualNoticeAllowed({...call, call_verification:{...verification, call_year:2025}}, now), false);
 assert.equal(actualNoticeAllowed({...call, deadline:null, call_verification:{...verification, call_year:2026}}, now), false);
});

test('malformed deadlines, unsafe evidence and future or invalid checks cannot establish an actual call', () => {
 for(const deadline of ['2026-02-30', '2027-02-30T18:00:00+09:00', '2026-12-04T18:00:00', '', 'not a date']) assert.equal(actualNoticeAllowed({...call, deadline}, now), false);
 for(const source_url of [undefined, '', 'javascript:alert(1)', 'https://user:password@example.edu/call']) assert.equal(actualNoticeAllowed({...call, call_verification:{...verification, source_url}}, now), false);
 for(const checked_at of [undefined, '', '2026-02-30', '2026-12-03T10:00:00', '2026-12-03T10:00:00.001+09:00']) assert.equal(actualNoticeAllowed({...call, call_verification:{...verification, checked_at}}, now), false);
 assert.equal(actualNoticeAllowed(call, new Date('invalid')), false);
 assert.equal(actualNoticeAllowed(null, now), false);
});

test('rolling intake requires a check within exactly 45 days and refuses a future check', () => {
 const at = new Date('2026-12-03T00:00:00Z');
 const cutoff = at.getTime() - 45 * 24 * 60 * 60 * 1000;
 for(const [checkedAt, expected] of [[cutoff,true], [cutoff - 1,false], [at.getTime() + 1,false]]) {
  assert.equal(actualNoticeAllowed({...rolling, call_verification:{...rolling.call_verification, checked_at:new Date(checkedAt).toISOString()}}, at), expected);
 }
 assert.equal(actualNoticeAllowed({...rolling, deadline:'2026-12-01'}, now), false);
 assert.equal(actualNoticeAllowed({...rolling, call_verification:undefined}, now), false);
});

test('a Korean date-only check is valid at the start of its own day and cannot renew old evidence implicitly', () => {
 assert.equal(actualNoticeAllowed(rolling, new Date('2026-12-03T00:00:00+09:00')), true);
 assert.equal(actualNoticeAllowed(rolling, new Date('2027-01-18T00:00:00+09:00')), false);
 assert.equal(actualNoticeAllowed({...call, call_verification:{...verification, checked_at:'2026-01-01'}}, now), true);
});

test('workspace scoping removes only excluded opportunity links while preserving stored history and channel sources', () => {
 const excluded = {...call, id:'channel', listing_kind:'research_channel'};
 const rows = [{id:'keep', opportunity_id:call.id}, {id:'remove', opportunity_id:excluded.id}, {id:'unlinked'}];
 const input = {opportunities:[call, excluded, rolling], assignments:rows, public_assignments:rows, preparations:rows, proposals:rows, sources:[{id:'channel-source'}], mail_items:[{id:'private-history'}]};
 const before = JSON.stringify(input);
 const scoped = scopeActualNotices(input, now);
 assert.deepEqual(scoped.opportunities.map(row => row.id), [call.id, rolling.id]);
 for(const key of ['assignments', 'public_assignments', 'preparations', 'proposals']) assert.deepEqual(scoped[key].map(row => row.id), ['keep', 'unlinked']);
 assert.equal(scoped.sources, input.sources);
 assert.equal(scoped.mail_items, input.mail_items);
 assert.equal(JSON.stringify(input), before);
 assert.notEqual(scoped.opportunities, input.opportunities);
 assert.deepEqual(scopeActualNotices({sources:[]}, now), {sources:[], opportunities:[]});
});
