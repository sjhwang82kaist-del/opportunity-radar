import {env} from 'cloudflare:workers';
import {preparationBlocker} from './radar-model';
import {all,get,put,db} from './radar';
import {initializeIntelligence,claimPreparation,prepareOpportunity,completePreparation} from './intelligence';
import {localizePreparation} from './preparation-i18n';
import {advancePreparationProgress,assertPreparationLease} from './preparation-progress';
import {DEFAULT_EXTERNAL_MODEL,encryptProviderKey,decryptProviderKey,validateProviderKey,validateExternalModel,providerPublicStatus,preparationResponsePayload,parsePreparationResponse} from './external-ai-model';
const SETTINGS_ID='external-ai-provider';
const now=()=>new Date().toISOString();
function encryptionSecret(){return String((env as any).INTEGRATION_ENCRYPTION_KEY||'');}
function encryptionReady(){try{return atob(encryptionSecret()).length===32;}catch{return false;}}
export class ExternalAIError extends Error {constructor(message:string,public code='provider_error',public status=400){super(message);}}
export async function externalAIStatus(){await initializeIntelligence();return providerPublicStatus(await get('settings',SETTINGS_ID),encryptionReady());}
async function openai(key:string,path:string,method='GET',body?:any){
 if(!path.startsWith('/models/')&&!path.startsWith('/responses'))throw new ExternalAIError('Unsupported provider endpoint.');
 let response:Response;try{response=await fetch('https://api.openai.com/v1'+path,{method,redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});}catch{throw new ExternalAIError('The OpenAI request could not be confirmed. Check the connection before retrying.','provider_request_unknown',502);}
 if(!response.ok)throw new ExternalAIError(`OpenAI request failed (HTTP ${response.status}). Check the API key, model access, permissions, billing, and usage limits.`, 'provider_http_'+response.status,response.status===401||response.status===403?400:502);
 try{return await response.json();}catch{throw new ExternalAIError('OpenAI returned an unreadable response.','provider_response_invalid',502);}
}
export async function configureExternalAI(body:any){
 await initializeIntelligence();if(body.provider&&body.provider!=='openai')throw new ExternalAIError('Only the OpenAI provider is supported.');
 const previous=await get('settings',SETTINGS_ID);const at=now();
 if(body.action==='disconnect'){await put('settings',SETTINGS_ID,{provider:'openai',status:'not_configured',model:previous?.model||DEFAULT_EXTERNAL_MODEL,updated_at:at});return externalAIStatus();}
 if(body.action==='save'){
  if(!encryptionReady())throw new ExternalAIError('Server-side encryption is not configured. Contact the site owner.','encryption_not_ready',503);
  const api_key=validateProviderKey(body.api_key);const model=validateExternalModel(body.model||previous?.model);
  await put('settings',SETTINGS_ID,{provider:'openai',status:'configured',model,encrypted_key:await encryptProviderKey(api_key,encryptionSecret()),key_suffix:api_key.slice(-4),created_at:previous?.created_at||at,updated_at:at,last_test_at:null,last_error:null});return externalAIStatus();
 }
 if(body.action==='test'){
  if(!previous?.encrypted_key)throw new ExternalAIError('Save an API key before testing the connection.','provider_not_configured',409);
  const model=validateExternalModel(body.model||previous.model);const key=await decryptProviderKey(previous.encrypted_key,encryptionSecret());
  try{await openai(key,'/models/'+encodeURIComponent(model));await db().prepare('UPDATE settings SET data=?,updated_at=? WHERE id=? AND data=?').bind(JSON.stringify({...previous,model,status:'connected',last_test_at:at,last_error:null,updated_at:at}),at,SETTINGS_ID,JSON.stringify(previous)).run();}
  catch(error:any){await db().prepare('UPDATE settings SET data=?,updated_at=? WHERE id=? AND data=?').bind(JSON.stringify({...previous,status:'test_failed',last_test_at:at,last_error:error instanceof ExternalAIError?error.message:'The stored API key could not be tested. Reconnect the provider.',updated_at:at}),at,SETTINGS_ID,JSON.stringify(previous)).run();}
  return externalAIStatus();
 }
 throw new ExternalAIError('Unsupported connection action.');
}
async function configuredProvider(){const record=await get('settings',SETTINGS_ID);if(!record?.encrypted_key)throw new ExternalAIError('외부 API를 먼저 연결하세요. / Connect the external API first.','provider_not_configured',409);return {record,key:await decryptProviderKey(record.encrypted_key,encryptionSecret())};}
async function casPreparation(expected:any,next:any){const result=await db().prepare('UPDATE preparations SET data=?,updated_at=? WHERE id=? AND data=?').bind(JSON.stringify(next),now(),expected.id,JSON.stringify(expected)).run();if(!result.meta?.changes)throw new ExternalAIError('Preparation changed; reload the latest state.','preparation_conflict',409);return next;}
async function patchOwned(id:string,credentials:any,patch:any){const current=await get('preparations',id);assertPreparationLease(current,credentials);return casPreparation(current,{...current,...patch,updated_at:now()});}
async function failProvider(id:string,jobId:string,message:string,providerStatus:string){const prep=await get('preparations',id);if(!prep||prep.job_request_id!==jobId)return prep;const at=now();return casPreparation(prep,{...prep,status:'needs_format',agent_queue:false,worker_id:null,lease_token:null,worker_lease_expires_at:null,summary:'외부 API 실행을 확인해야 합니다. 연결과 원문을 확인한 후 다시 요청하세요.',summary_en:message,provider_job:{...prep.provider_job,status:providerStatus,last_error:message,updated_at:at,poll_claim_expires_at:null},progress:advancePreparationProgress(prep.progress,prep.progress?.phase||'draft','blocked','외부 API 실행 확인이 필요합니다. 연결 상태와 원문을 확인해 주세요.',message,at,'awaiting_input'),updated_at:at});}
export async function startExternalPreparation(id:string){
 await initializeIntelligence();const opportunityBefore=await get('opportunities',id);const blockerBefore=preparationBlocker(opportunityBefore);if(blockerBefore)throw new ExternalAIError(blockerBefore.ko+' / '+blockerBefore.en,'opportunity_unavailable',409);const {record,key}=await configuredProvider();let prep=await get('preparations',id);if(!prep)throw new ExternalAIError('Queue a preparation request first.','preparation_missing',404);
 if(prep.provider_job?.job_request_id===prep.job_request_id){return {preparation:localizePreparation(prep),provider_status:prep.provider_job.status};}
 if(!prep.agent_queue)return {preparation:localizePreparation(prep),provider_status:'not_queued'};
 const worker_id='openai-'+crypto.randomUUID();const credentials=await claimPreparation({opportunity_id:id,worker_id,job_request_id:prep.job_request_id});const jobId=credentials.job_request_id;
 try{
  const collected=await prepareOpportunity(id,false,credentials);prep=await get('preparations',id);
  if(collected.preparation.status==='failed')return {preparation:collected.preparation,provider_status:'collection_failed'};
  const opportunity=await get('opportunities',id);const blocker=preparationBlocker(opportunity);if(blocker)throw new ExternalAIError(blocker.ko+' / '+blocker.en,'opportunity_unavailable',409);const at=now();
  // Persist before the paid call. An uncertain submission must never be automatically resubmitted.
  prep=await patchOwned(id,credentials,{agent_queue:false,provider_job:{provider:'openai',model:record.model,job_request_id:jobId,worker_id,status:'submitting',submitted_at:at},progress:advancePreparationProgress(prep.progress,prep.format?.status==='verified'?'draft':'format','running','외부 API 백그라운드 작업을 요청합니다.','Submitting a background preparation request to OpenAI.',at,'running')});
  const payload:any=preparationResponsePayload(record.model,opportunity,prep);payload.metadata={preparation_id:id,job_request_id:jobId};
  const response:any=await openai(key,'/responses','POST',payload);
  if(typeof response.id!=='string'||!/^resp_[A-Za-z0-9_-]+$/.test(response.id))throw new ExternalAIError('The provider response ID could not be confirmed.','provider_request_unknown',502);
  const latest=await get('preparations',id);const status=String(response.status||'queued');
  prep=await patchOwned(id,credentials,{provider_job:{...latest.provider_job,response_id:response.id,status:status==='completed'?'ready_to_apply':status,last_polled_at:now()},progress:advancePreparationProgress(latest.progress,latest.format?.status==='verified'?'draft':'format','running',`OpenAI가 작업을 접수했습니다 (${status}).`,`OpenAI accepted the background request (${status}).`,now(),'running')});
  if(!['queued','in_progress','completed'].includes(status))prep=await failProvider(id,jobId,`OpenAI background processing ended with status: ${status}. Review the connection and retry manually.`,'failed');
  return {preparation:localizePreparation(prep),provider_status:status};
 }catch(error:any){
  const message=error instanceof ExternalAIError?error.message:'The external preparation could not be completed. Check the connection and retry manually.';
  const current=await get('preparations',id);if(current?.job_request_id===jobId&&current?.provider_job?.status==='submitting')prep=await failProvider(id,jobId,message,error?.code==='provider_request_unknown'?'submission_unknown':'failed');
  else if(current?.worker_id===worker_id)prep=await failProvider(id,jobId,message,'failed');
  throw error instanceof ExternalAIError?error:new ExternalAIError(message,'external_preparation_failed',502);
 }
}
export async function pollExternalPreparation(id:string){
 let prep=await get('preparations',id);const job=prep?.provider_job;
 if(!job?.response_id||job.job_request_id!==prep.job_request_id||['completed','failed','submission_unknown','invalid_result'].includes(job.status))return prep;
 if(job.status==='applying'){
  if(prep.status==='draft_ready'||prep.progress?.worker_status==='awaiting_input')return casPreparation(prep,{...prep,provider_job:{...job,status:'completed',applied_at:now()}});
  return prep; // An interrupted apply is never replayed automatically (duplicate draft protection).
 }
 if(Date.parse(job.poll_claim_expires_at||'')>Date.now())return prep;
 if(prep.worker_id!==job.worker_id||!prep.lease_token)return prep;
 const {key}=await configuredProvider();const at=now();
 try{prep=await casPreparation(prep,{...prep,worker_lease_expires_at:new Date(Date.now()+10*60*1000).toISOString(),provider_job:{...job,poll_claim_expires_at:new Date(Date.now()+45000).toISOString()},updated_at:at});}catch(error){if(error instanceof ExternalAIError&&error.status===409)return get('preparations',id);throw error;}
 try{
  const response:any=await openai(key,'/responses/'+encodeURIComponent(job.response_id)+'?include%5B%5D=web_search_call.action.sources');const latest=await get('preparations',id);
  if(latest?.job_request_id!==job.job_request_id||latest?.provider_job?.response_id!==job.response_id)return latest;
  const status=String(response.status||'unknown');
  if(status==='queued'||status==='in_progress'){
   const changed=latest.provider_job.status!==status;
   return casPreparation(latest,{...latest,provider_job:{...latest.provider_job,status,last_polled_at:now(),poll_claim_expires_at:null},...(changed?{progress:advancePreparationProgress(latest.progress,latest.format?.status==='verified'?'draft':'format','running',`OpenAI 백그라운드 상태: ${status}.`,`OpenAI background status: ${status}.`,now(),'running')}:{}),updated_at:now()});
  }
  if(status!=='completed')return failProvider(id,job.job_request_id,`OpenAI background processing ended with status: ${status}. Review the connection and retry manually.`,'failed');
  const opportunity=await get('opportunities',id);const blocker=preparationBlocker(opportunity);if(blocker)return failProvider(id,job.job_request_id,blocker.en,'invalid_result');let result:any;try{result=parsePreparationResponse(response,opportunity,latest);}catch{return failProvider(id,job.job_request_id,'The provider result could not be validated. Review the official form and request a fresh preparation.','invalid_result');}
  const applying=await casPreparation(latest,{...latest,provider_job:{...latest.provider_job,status:'applying',applying_at:now(),last_polled_at:now(),poll_claim_expires_at:null},updated_at:now()});
  const credentials={worker_id:applying.worker_id,job_request_id:applying.job_request_id,lease_token:applying.lease_token};
  const markdown=result.markdown+(result.blockers.length?'\n\n## 확인 필요 / Items requiring confirmation\n'+result.blockers.map((b:string)=>'- '+b).join('\n'):'');
  await completePreparation({opportunity_id:id,...credentials,format:result.format,markdown,summary:result.summary,summary_en:result.summary_en});
  const completed=await get('preparations',id);if(completed.job_request_id!==job.job_request_id)return completed;
  return casPreparation(completed,{...completed,provider_job:{...completed.provider_job,status:'completed',applied_at:now(),sources:result.sources,blockers:result.blockers},updated_at:now()});
 }catch(error:any){
  const latest=await get('preparations',id);if(latest?.job_request_id===job.job_request_id&&latest.provider_job?.status!=='applying'){
   try{return await casPreparation(latest,{...latest,provider_job:{...latest.provider_job,poll_claim_expires_at:null,last_poll_error:error instanceof ExternalAIError?error.message:'Provider status could not be retrieved.',last_polled_at:now()},updated_at:now()});}catch{return get('preparations',id);}
  }
  return latest;
 }
}
export async function processExternalPreparations(opportunity_id?:string){
 await initializeIntelligence();const provider=await externalAIStatus();
 let allPreps=await all('preparations');
 for(const prep of allPreps.filter((p:any)=>(!opportunity_id||p.id===opportunity_id)&&p.provider_job?.status==='submitting'&&!p.provider_job.response_id&&Date.now()-Date.parse(p.provider_job.submitted_at||'')>60000)){try{await failProvider(prep.id,prep.job_request_id,'The submission result is unknown. It may have been accepted; check OpenAI activity before starting another paid request. Automatic resubmission is disabled.','submission_unknown');}catch{}}
 allPreps=await all('preparations');const targets=allPreps.filter((p:any)=>(!opportunity_id||p.id===opportunity_id)&&p.provider_job?.response_id&&p.provider_job?.job_request_id===p.job_request_id&&!['completed','failed','submission_unknown','invalid_result'].includes(p.provider_job.status)).slice(0,5);
 if(provider.configured)await Promise.allSettled(targets.map((p:any)=>pollExternalPreparation(p.id)));
 return {preparations:(opportunity_id?[await get('preparations',opportunity_id)]:await all('preparations')).filter(Boolean).map(localizePreparation),provider};
}
