export const PREPARATION_PHASES = ['queued','materials','format','matching','draft','review'] as const;
export type PreparationPhase = typeof PREPARATION_PHASES[number];
export type PreparationStepStatus = 'pending'|'running'|'completed'|'blocked'|'failed';
const labels: Record<PreparationPhase,[string,string]> = {queued:['작업 접수','Queued'],materials:['공식 자료 수집','Collect official materials'],format:['공식 양식 확인','Verify official format'],matching:['논문·학생 매칭','Match papers and students'],draft:['문항별 초안 작성','Draft proposal sections'],review:['검토 준비','Ready for review']};
const weights: Record<PreparationPhase,number> = {queued:5,materials:25,format:20,matching:15,draft:25,review:10};
export function createPreparationProgress(at:string){return {phase:'queued',percent:5,steps:PREPARATION_PHASES.map(id=>({id,label_ko:labels[id][0],label_en:labels[id][1],status:id==='queued'?'completed':'pending',detail_ko:id==='queued'?'준비 요청을 저장했습니다.':'',detail_en:id==='queued'?'Preparation request saved.':'',...(id==='queued'?{started_at:at,completed_at:at}:{})})),logs:[{at,message_ko:'준비 요청을 저장하고 실행을 기다립니다.',message_en:'Preparation request saved; waiting for a worker.'}],worker_status:'queued',updated_at:at};}
export function advancePreparationProgress(previous:any,phase:PreparationPhase,status:PreparationStepStatus,message_ko:string,message_en:string,at:string,worker_status?:string){
 if(!PREPARATION_PHASES.includes(phase))throw new Error('잘못된 준비 단계 / Invalid preparation phase');
 if(!['pending','running','completed','blocked','failed'].includes(status))throw new Error('잘못된 단계 상태 / Invalid step status');
 const old=previous||createPreparationProgress(at);const steps=PREPARATION_PHASES.map(id=>{const prior=(old.steps||[]).find((s:any)=>s.id===id)||{id,label_ko:labels[id][0],label_en:labels[id][1],status:'pending',detail_ko:'',detail_en:''};if(id!==phase)return {...prior};return {...prior,status,detail_ko:message_ko,detail_en:message_en,...(!prior.started_at&&status!=='pending'?{started_at:at}:{}),...(status==='completed'?{completed_at:at}:{completed_at:undefined})};});
 return {...old,phase,steps,percent:steps.reduce((sum,s)=>sum+(s.status==='completed'?weights[s.id as PreparationPhase]:0),0),logs:[...(old.logs||[]),{at,message_ko,message_en}].slice(-80),worker_status:worker_status||(status==='failed'?'failed':status==='blocked'?'awaiting_input':'running'),updated_at:at};
}
export function preparationLeaseActive(prep:any,at=Date.now()){return !!prep?.worker_id&&Number.isFinite(Date.parse(prep.worker_lease_expires_at||''))&&Date.parse(prep.worker_lease_expires_at)>at;}
export function assertPreparationLease(prep:any,body:any,at=Date.now()){
 if(!body?.worker_id||!body?.job_request_id||!body?.lease_token)throw new Error('worker_id, job_request_id, lease_token 필요 / Worker lease credentials required');
 if(!preparationLeaseActive(prep,at)||prep.worker_id!==body.worker_id||prep.job_request_id!==body.job_request_id||prep.lease_token!==body.lease_token)throw new Error('작업 실행권 만료 또는 불일치 / Worker lease expired or superseded');
}
export function assertPreparationCompletionAuthority(prep:any,body:any,at=Date.now()){
 // Only records created before the durable queue may use the legacy completion path.
 // A queued or superseding request cannot be completed by dropping stale credentials.
 if(prep?.job_request_id||body?.worker_id||body?.job_request_id||body?.lease_token||preparationLeaseActive(prep,at))assertPreparationLease(prep,body,at);
}

export const MAX_PREPARATION_ATTEMPTS = 3;
export function preparationAttempts(prep:any):number {const n=Number(prep?.attempts||0);return Number.isFinite(n)?Math.max(0,Math.floor(n)):0;}
export function preparationQueueEligible(prep:any,at=Date.now()):boolean {
 const retryAt=Date.parse(prep?.retry_after||'');
 return !!prep?.agent_queue&&prep.progress?.worker_status!=='completed'&&!preparationLeaseActive(prep,at)&&preparationAttempts(prep)<MAX_PREPARATION_ATTEMPTS&&(!Number.isFinite(retryAt)||retryAt<=at);
}

export function externalPreparationInFlight(prep:any):boolean {return !!prep?.provider_job&&prep.provider_job.job_request_id===prep.job_request_id&&['submitting','queued','in_progress','ready_to_apply','applying'].includes(prep.provider_job.status);}
