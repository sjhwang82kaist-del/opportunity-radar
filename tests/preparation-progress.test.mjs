import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreparationProgress,advancePreparationProgress,assertPreparationLease,assertPreparationCompletionAuthority,preparationLeaseActive,preparationQueueEligible,preparationAttempts,MAX_PREPARATION_ATTEMPTS,externalPreparationInFlight} from '../lib/preparation-progress.ts';

const at='2026-12-02T00:00:00.000Z';
const clock=Date.parse(at);
const credentials={worker_id:'worker',job_request_id:'request',lease_token:'token'};
const leased={...credentials,worker_lease_expires_at:'2026-12-02T00:10:00.000Z'};

test('progress counts observed milestones and keeps blocked work incomplete',()=>{
 const initial=createPreparationProgress(at);const snapshot=structuredClone(initial);
 let progress=advancePreparationProgress(initial,'materials','running','수집 중','Collecting',at);
 assert.equal(progress.percent,5);assert.deepEqual(initial,snapshot);
 progress=advancePreparationProgress(progress,'materials','completed','수집 완료','Collected',at);
 assert.equal(progress.percent,30);
 progress=advancePreparationProgress(progress,'format','blocked','접근 권한 필요','Access required',at);
 assert.equal(progress.percent,30);assert.equal(progress.worker_status,'awaiting_input');
 assert.equal(progress.steps.find(step=>step.id==='format').completed_at,undefined);
 for(const phase of ['format','matching','draft','review'])progress=advancePreparationProgress(progress,phase,'completed','완료','Complete',at,phase==='review'?'completed':undefined);
 assert.equal(progress.percent,100);assert.equal(progress.worker_status,'completed');
 assert.throws(()=>advancePreparationProgress(progress,'unknown','completed','','',at),/Invalid preparation phase/);
});

test('lease rejects a different worker, superseded request, stale token, missing credentials, and expiry',()=>{
 assertPreparationLease(leased,credentials,clock);
 for(const changed of [{...credentials,worker_id:'other'},{...credentials,job_request_id:'old'},{...credentials,lease_token:'old'},{worker_id:'worker'}])assert.throws(()=>assertPreparationLease(leased,changed,clock));
 const expires=Date.parse(leased.worker_lease_expires_at);
 assert.equal(preparationLeaseActive(leased,expires-1),true);
 assert.equal(preparationLeaseActive(leased,expires),false);
 assert.throws(()=>assertPreparationLease(leased,credentials,expires));
});

test('queue enforces retry backoff and three-attempt ceiling, with a fresh request reset',()=>{
 const queued={agent_queue:true,attempts:0,progress:{worker_status:'queued'}};
 assert.equal(MAX_PREPARATION_ATTEMPTS,3);assert.equal(preparationQueueEligible(queued,clock),true);
 assert.equal(preparationQueueEligible({...queued,...leased},clock),false);
 assert.equal(preparationQueueEligible({...queued,agent_queue:false,progress:{worker_status:'awaiting_input'}},clock),false);
 assert.equal(preparationQueueEligible({...queued,progress:{worker_status:'completed'}},clock),false);
 assert.equal(preparationQueueEligible({...queued,attempts:1,retry_after:'2026-12-02T00:05:00.000Z'},clock),false);
 assert.equal(preparationQueueEligible({...queued,attempts:1,retry_after:at},clock),true);
 assert.equal(preparationQueueEligible({...queued,attempts:2},clock),true);
 assert.equal(preparationQueueEligible({...queued,attempts:3},clock),false);
 assert.equal(preparationQueueEligible({...queued,attempts:99},clock),false);
 assert.equal(preparationQueueEligible({...queued,attempts:0,retry_after:null},clock),true);
 assert.equal(preparationAttempts({attempts:-2}),0);assert.equal(preparationAttempts({attempts:'bad'}),0);
});


test('modern queued jobs cannot bypass completion fencing by omitting credentials',()=>{
 assert.doesNotThrow(()=>assertPreparationCompletionAuthority({id:'legacy'}, {}, clock));
 assertPreparationCompletionAuthority(leased,credentials,clock);
 for(const prep of [{job_request_id:'new-request',agent_queue:true},{...leased,worker_lease_expires_at:at},{...leased,job_request_id:'superseding-request'}])assert.throws(()=>assertPreparationCompletionAuthority(prep,{},clock));
 assert.throws(()=>assertPreparationCompletionAuthority({...leased,job_request_id:'new-request'},credentials,clock));
});

test('an in-flight external generation blocks replacement even after its local lease expires',()=>{
 for(const status of ['submitting','queued','in_progress','ready_to_apply','applying'])assert.equal(externalPreparationInFlight({job_request_id:'r',provider_job:{job_request_id:'r',status}}),true);
 for(const status of ['completed','failed','submission_unknown'])assert.equal(externalPreparationInFlight({job_request_id:'r',provider_job:{job_request_id:'r',status}}),false);
 assert.equal(externalPreparationInFlight({job_request_id:'new',provider_job:{job_request_id:'old',status:'in_progress'}}),false);
});
