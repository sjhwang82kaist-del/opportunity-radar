import {actualNoticeAllowed} from './notice-policy';
import {isExpired,assertPreparationAvailable,preparationBlocker} from "./radar-model";
import {careerPolicyBlocker} from './career-policy';
import {safeMaterialUrl,cleanText,extractMaterialLinks,materialResponseIssue,prioritizeMaterialLinks} from "./material-model";
import {env} from 'cloudflare:workers';
import intelligenceSeed from './intelligence-seed.json';
import {all,get,put,putStmt,db,initialize,makeBrief,createProposal} from './radar';
import {enrichOpportunity,studentCandidates,relatedPapers} from './intelligence-model';
import {rankOpportunity} from './radar-profile';
import {localizePreparation,localizeAssignment} from './preparation-i18n';
import {createPreparationProgress,advancePreparationProgress,preparationLeaseActive,assertPreparationLease,assertPreparationCompletionAuthority,preparationAttempts,preparationQueueEligible,MAX_PREPARATION_ATTEMPTS,externalPreparationInFlight} from './preparation-progress';
const now=()=>new Date().toISOString();
const evidenceTables=['students','papers','corporate_coverage','mail_items'];
export async function initializeIntelligence(){
 await initialize();if(await get('settings','intelligence-v1')){await initializeStudentTranslations();return;}
 const ops:any[]=[];
 for(const table of evidenceTables)for(const row of (intelligenceSeed as any)[table]||[])ops.push(putStmt(table,row.id,row,true));
 const settings=await get('settings','main');
 ops.push(putStmt('settings','main',{mailbox_email:String((env as any).MAILBOX_EMAIL||''),mailbox_provider:'dooray',mailbox_status:'not_connected',...settings}));
 for(let i=0;i<ops.length;i+=70)await db().batch(ops.slice(i,i+70));
 await put('settings','intelligence-v1',{at:now()});
 await initializeStudentTranslations();
}
async function initializeStudentTranslations(){
 if(await get('settings','student-translations-v1'))return;
 const translated=((intelligenceSeed as any).students||[]).filter((s:any)=>s.translations?.ko?.research_summary&&s.translations?.en?.research_summary);if(!translated.length)return;
 const existing=await all('students');const ops:any[]=[];
 for(const source of translated){const current=existing.find(s=>s.id===source.id);if(current&&!current.translations?.en?.research_summary)ops.push(putStmt('students',current.id,{...current,translations:source.translations}));}
 ops.push(putStmt('settings','student-translations-v1',{at:now(),count:translated.length}));
 for(let i=0;i<ops.length;i+=70)await db().batch(ops.slice(i,i+70));
}
export async function intelligenceState(){await initializeIntelligence();const [students,papers,preparations,assignments,mail_items,corporate_coverage]=await Promise.all(['students','papers','preparations','assignments','mail_items','corporate_coverage'].map(all));const preparation_worker=await get('settings','preparation-worker');return {preparation_worker,students,papers,preparations:preparations.map(localizePreparation),assignments:assignments.map(localizeAssignment),mail_items,corporate_coverage,source_repository:{description:'공고 레이더 애플리케이션 소스 / Opportunity Radar application source'}};}
function httpUrl(url:any){try{const x=new URL(url);return ['http:','https:'].includes(x.protocol)&&!x.username&&!x.password;}catch{return false;}}
export async function ingestIntelligence(batch:any){
 await initializeIntelligence();const key=batch.run_id;if(typeof key!=='string'||!key)throw new Error('run_id 필요');
 if(await get('settings','intelligence-run:'+key))return {ok:true,duplicate:true};
 const ops:any[]=[];const counts:any={};
 for(const table of evidenceTables){const rows=batch[table]||[];if(!Array.isArray(rows)||rows.length>300)throw new Error('자료 배열은 300개 이하');counts[table]=rows.length;for(const row of rows){if(typeof row.id!=='string'||!row.id||row.id.length>160)throw new Error('자료 고유 ID 필요');if(table==='students'&&(!row.name||!Array.isArray(row.research_topics)))throw new Error('학생 이름/연구분야 필요');if(table==='papers'&&(!row.title||!Array.isArray(row.authors)||!Array.isArray(row.student_ids)))throw new Error('논문 제목/저자/검증된 학생 연결 필요');if(table==='mail_items'&&(!row.subject||!row.summary||!httpUrl(row.source_url)))throw new Error('메일 제목/요약/원본 경로 필요');const previous=await get(table,row.id);ops.push(putStmt(table,row.id,{...previous,...row,...(table==='mail_items'?{visibility:'private'}:{}),updated_at:now()}));}}
 for(let i=0;i<ops.length;i+=70)await db().batch(ops.slice(i,i+70));
 if(batch.mail_items?.length){const s=await get('settings','main');await put('settings','main',{...s,mailbox_status:'browser_session_available',mailbox_last_import:now(),mailbox_schedule_time:'08:45',mailbox_schedule_id:'kaist',mailbox_note:'브라우저에서 실제 확인한 메일을 비공개 저장했습니다. 무인 API 연동은 별도 확인이 필요합니다.'});}
 await put('settings','intelligence-run:'+key,{at:now(),counts});return {ok:true,counts};
}
export async function assignStudents(body:any){
 await initializeIntelligence();const o=await get('opportunities',body.opportunity_id);if(!o)throw new Error('공고 없음');
 const locationBlocker=careerPolicyBlocker(o);if(locationBlocker)throw new Error(locationBlocker.ko+' / '+locationBlocker.en);assertPreparationAvailable(o);
 if(!Array.isArray(body.student_ids)||body.student_ids.length>4)throw new Error('학생은 최대 4명');const students:any[]=[];
 for(const id of body.student_ids){const s=await get('students',id);if(!s||s.status!=='current'||s.assignment_eligible!==true)throw new Error('현재 학생이며 신원·연구 근거가 확인된 후보만 배정할 수 있습니다.');students.push({id:s.id,name:s.name,program:s.program});}
 if(!['assigned','suggested'].includes(body.mode))throw new Error('배정 상태 확인 필요');
 const existing=await get('assignments',body.opportunity_id);const assignment={id:body.opportunity_id,opportunity_id:body.opportunity_id,student_ids:body.student_ids,students,mode:body.mode,assigned_by:body.assigned_by||'manager',note:String(body.note||'연구 관련성에 따른 초기 배정입니다. 실제 가용시간·참여의사 확인이 필요합니다.').slice(0,2000),created_at:existing?.created_at||now(),updated_at:now()};
 await put('assignments',assignment.id,assignment);return {assignment};
}
export async function autoAssign(){
 const data=await intelligenceState();const opps=(await all('opportunities')).filter(o=>actualNoticeAllowed(o)).map(o=>enrichOpportunity(rankOpportunity(isExpired(o)?{...o,status:'closed'}:o),data.papers,data.students,data.assignments));const assigned:any[]=[];const load:Record<string,number>={};const currentIds=new Set(opps.map(o=>o.id));for(const a of data.assignments.filter(a=>currentIds.has(a.opportunity_id)))for(const id of a.student_ids||[])load[id]=(load[id]||0)+1;
 for(const o of opps.filter(o=>o.curation.visibility==='main').sort((a,b)=>b.curation.priority_score-a.curation.priority_score)){
  if(data.assignments.some(a=>a.opportunity_id===o.id))continue;
  const candidates=o.student_candidates.filter((c:any)=>c.score>=(['internship','job'].includes(o.opportunity_type)?28:34)&&c.paper_ids.length>0&&data.students.some((s:any)=>s.id===c.student_id&&s.auto_task_assignment_candidate===true&&/^(PhD|MS)$/.test(s.program))).sort((a:any,b:any)=>(a.score-(load[a.student_id]||0)*13)-(b.score-(load[b.student_id]||0)*13)).reverse();const best=candidates.find((c:any)=>(load[c.student_id]||0)<3);if(!best)continue;
  const result=await assignStudents({opportunity_id:o.id,student_ids:[best.student_id],mode:['internship','job'].includes(o.opportunity_type)?'suggested':'assigned',assigned_by:'research_match_agent',note:`연구 근거에 따른 자동 초기 배정. ${best.reasons.join(' / ')}. 가용시간·참여의사·지원자격은 확인 필요.`});assigned.push(result.assignment);load[best.student_id]=(load[best.student_id]||0)+1;
 }
 return {ok:true,assigned_count:assigned.length,assignments:assigned};
}
async function fetchMaterial(url:string,title:string,kind:string,prepId:string){
 if(!safeMaterialUrl(url))return {title,url,kind,status:'blocked',summary:'허용되지 않는 자료 주소'};
 let target=url;
 for(let redirects=0;redirects<3;redirects++){
  const response=await fetch(target,{redirect:'manual',headers:{'User-Agent':'LabRadar/1.0 official-research-materials'},signal:AbortSignal.timeout(8000)});
  if(response.status>=300&&response.status<400){const next=new URL(response.headers.get('Location')||'',target).toString();if(!safeMaterialUrl(next))throw new Error('자료 리다이렉트 거부');target=next;continue;}
  if(!response.ok)return {title,url:target,kind,status:'fetch_failed',summary:`공식 서버 응답 ${response.status}`};
  const length=Number(response.headers.get('Content-Length')||0);if(length>4*1024*1024)return {title,url:target,kind,status:'link_only',summary:'4MB 초과 자료: 공식 링크에서 다운로드'};
  const reader=response.body?.getReader();const chunks:Uint8Array[]=[];let bytes=0;if(reader){while(true){const item=await reader.read();if(item.done)break;bytes+=item.value.length;if(bytes>4*1024*1024){await reader.cancel();return {title,url:target,kind,status:'link_only',summary:'4MB 초과 자료: 공식 링크에서 다운로드'};}chunks.push(item.value);}}
  const buffer=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){buffer.set(chunk,offset);offset+=chunk.length;}
  const mime=response.headers.get('Content-Type')||'application/octet-stream';const issue=materialResponseIssue(url,target,mime,buffer);if(issue)return {title,url:target,kind,status:'fetch_failed',content_type:mime,bytes,summary:issue,checked_at:now()};
  const html=/html/i.test(mime)?new TextDecoder().decode(buffer):'';const text=/text|json/i.test(mime)?cleanText(new TextDecoder().decode(buffer)).slice(0,15000):'';let storage_key;
  if(env.BUCKET){storage_key=`preparations/${prepId}/${crypto.randomUUID()}`;await env.BUCKET.put(storage_key,buffer,{httpMetadata:{contentType:mime}});}
  const links=html?extractMaterialLinks(html,target):[];
  return {title,url:target,kind,status:'collected',content_type:mime,bytes,storage_key,download_url:storage_key?`/api/material?key=${encodeURIComponent(storage_key)}`:undefined,summary:text.slice(0,1200)||'공식 원문 파일을 수집했습니다. 텍스트·서식 검토가 필요합니다.',text_excerpt:text,discovered_links:links,checked_at:now()};
 }
 throw new Error('자료 리다이렉트가 너무 많습니다.');
}
// Compare the complete JSON row so an expired worker cannot overwrite a newer request.
async function savePreparation(expected:any,next:any){
 const at=now();const result=expected
  ?await db().prepare('UPDATE preparations SET data=?,updated_at=? WHERE id=? AND data=?').bind(JSON.stringify(next),at,next.id,JSON.stringify(expected)).run()
  :await db().prepare('INSERT OR IGNORE INTO preparations (id,data,updated_at) VALUES (?,?,?)').bind(next.id,JSON.stringify(next),at).run();
 if(!result.meta?.changes)throw new Error('준비 작업이 변경되었습니다. 새 상태로 다시 시도하세요. / Preparation changed; reload and retry.');
 return next;
}
export async function requestPreparation(id:string,force=false){
 await initializeIntelligence();const o=await get('opportunities',id);if(!o)throw new Error('공고 없음');assertPreparationAvailable(o);
 for(let attempt=0;attempt<3;attempt++){
  const previous=await get('preparations',id);
  if(externalPreparationInFlight(previous))return {preparation:localizePreparation(previous),already_running:true};
  if(preparationLeaseActive(previous))return {preparation:localizePreparation(previous),already_running:true};
  if(!force&&previous&&(previous.agent_queue&&previous.job_request_id||previous.status==='draft_ready'))return {preparation:localizePreparation(previous),already_queued:!!previous.agent_queue};
  const at=now();const prep={...previous,id,opportunity_id:id,title:o.title,status:'queued',materials:previous?.materials||[],format:previous?.format||{status:'not_found',source_url:o.official_url,sections:[],notes:'공식 제안서 양식과 문항 확인 대기'},related_papers:previous?.related_papers||[],student_candidates:previous?.student_candidates||[],created_at:previous?.created_at||at,updated_at:at,requested_at:at,job_request_id:crypto.randomUUID(),provider_job:null,paused_at:null,pause_reason:null,pause_reason_en:null,attempts:0,retry_after:null,worker_id:null,lease_token:null,worker_lease_expires_at:null,agent_queue:true,summary:'준비 요청을 저장했습니다. 에이전트 실행을 기다립니다.',summary_en:'Preparation request saved; waiting for an agent.',progress:createPreparationProgress(at)};
  try{await savePreparation(previous,prep);return {preparation:localizePreparation(prep),queued:true};}catch(error){if(attempt===2)throw error;}
 }
 throw new Error('준비 요청 저장 실패');
}
// Owner pause revokes pending work without claiming an execution lease or starting a worker.
export async function pausePreparation(body:any){
 await initializeIntelligence();const prep=await get('preparations',body.opportunity_id);if(!prep)throw new Error('준비 요청 없음');
 if(externalPreparationInFlight(prep))throw new Error('이미 접수된 외부 작업은 제공자에서 먼저 확인하세요. 이 작업을 취소했다고 표시하지 않습니다. / Check the already-submitted external job with the provider first.');
 const reason=String(body.reason_ko||'관리자가 준비 작업을 중지했습니다.').slice(0,2000),reason_en=String(body.reason_en||'The owner paused preparation.').slice(0,2000);const at=now();
 const next={...prep,status:'awaiting_input',agent_queue:false,retry_after:null,paused_at:at,pause_reason:reason,pause_reason_en:reason_en,review_required:true,worker_id:null,lease_token:null,worker_lease_expires_at:null,summary:reason,summary_en:reason_en,format:{...prep.format,status:'needs_review',notes:reason},progress:advancePreparationProgress(prep.progress||createPreparationProgress(at),'format','blocked',reason,reason_en,at,'awaiting_input'),updated_at:at};
 await savePreparation(prep,next);return {preparation:localizePreparation(next),paused:true};
}
export async function getPreparationQueue(){
 await initializeIntelligence();const [preparations,opportunities]=await Promise.all([all('preparations'),all('opportunities')]);const availableIds=new Set(opportunities.filter(o=>!preparationBlocker(o)).map(o=>o.id));
 return {jobs:preparations.filter((p:any)=>availableIds.has(p.opportunity_id)&&preparationQueueEligible(p)).sort((a:any,b:any)=>String(a.requested_at||a.created_at).localeCompare(String(b.requested_at||b.created_at))).map((p:any)=>({id:p.id,opportunity_id:p.opportunity_id,title:p.title,job_request_id:p.job_request_id,progress:p.progress,requested_at:p.requested_at,created_at:p.created_at,updated_at:p.updated_at,worker_lease_expires_at:p.worker_lease_expires_at,attempts:preparationAttempts(p),retry_after:p.retry_after}))};
}
export async function claimPreparation(body:any){
 await initializeIntelligence();if(typeof body.worker_id!=='string'||!body.worker_id.trim()||body.worker_id.length>160)throw new Error('worker_id 필요');
 assertPreparationAvailable(await get('opportunities',body.opportunity_id));
 let prep=await get('preparations',body.opportunity_id);if(!prep)throw new Error('준비 요청 없음');
 if(body.job_request_id&&body.job_request_id!==prep.job_request_id)throw new Error('대체된 준비 요청 / Superseded preparation request');
 if(preparationLeaseActive(prep)){
  if(prep.worker_id!==body.worker_id||!body.lease_token||prep.lease_token!==body.lease_token)throw new Error('다른 실행 중인 작업 / Preparation already claimed');
 }else if(!preparationQueueEligible(prep))throw new Error(preparationAttempts(prep)>=MAX_PREPARATION_ATTEMPTS?'자동 재시도 3회 종료. 공식 자료 다시 확인으로 재개하세요. / Retry limit reached; request a fresh preparation to resume.':'대기 중인 준비 요청이 없거나 재시도 대기 중입니다. / No pending request or retry backoff is active.');
 const at=now();const next={...prep,attempts:preparationAttempts(prep)+(preparationLeaseActive(prep)?0:1),retry_after:null,job_request_id:prep.job_request_id||crypto.randomUUID(),worker_id:body.worker_id,lease_token:preparationLeaseActive(prep)?prep.lease_token:crypto.randomUUID(),worker_lease_expires_at:new Date(Date.now()+10*60*1000).toISOString(),updated_at:at,progress:advancePreparationProgress(prep.progress,'queued','completed','에이전트가 작업 실행권을 확보했습니다.','An agent claimed this preparation request.',at,'running')};
 await savePreparation(prep,next);return {preparation:localizePreparation(next),worker_id:next.worker_id,job_request_id:next.job_request_id,lease_token:next.lease_token,lease_expires_at:next.worker_lease_expires_at};
}
export async function updatePreparationProgress(body:any){
 await initializeIntelligence();const prep=await get('preparations',body.opportunity_id);if(!prep)throw new Error('준비 요청 없음');assertPreparationLease(prep,body);
 const at=now();const message_ko=String(body.message_ko||'').slice(0,2000),message_en=String(body.message_en||'').slice(0,2000);if(!message_ko||!message_en)throw new Error('한영 진행 설명 필요');
 const progress=advancePreparationProgress(prep.progress,body.phase,body.status||'running',message_ko,message_en,at);
 const next={...prep,progress,updated_at:at,worker_lease_expires_at:new Date(Date.now()+10*60*1000).toISOString()};await savePreparation(prep,next);return {preparation:localizePreparation(next)};
}
export async function prepareOpportunity(id:string,force=false,worker?:any){
 await initializeIntelligence();const o=await get('opportunities',id);if(!o)throw new Error('공고 없음');assertPreparationAvailable(o);
 let prep=await get('preparations',id);
 if(!force&&!worker?.worker_id&&prep?.status==='draft_ready'&&!prep.agent_queue)return {preparation:localizePreparation(prep)};
 if(!prep||force){const requested=await requestPreparation(id,force);prep=requested.preparation;if(requested.already_running)return {preparation:localizePreparation(prep)};}
 // Legacy direct MCP calls still collect, but acquire their own fenced lease first.
 let credentials=worker;
 if(!credentials?.worker_id){const claimed=await claimPreparation({opportunity_id:id,worker_id:'collector-'+crypto.randomUUID(),job_request_id:prep.job_request_id});credentials=claimed;prep=await get('preparations',id);}
 else{assertPreparationLease(prep,credentials);}
 const persist=async(patch:any,phase:any,status:any,ko:string,en:string,workerStatus?:string)=>{
  const latest=await get('preparations',id);assertPreparationLease(latest,credentials);const at=now();
  prep={...latest,...patch,updated_at:at,worker_lease_expires_at:new Date(Date.now()+10*60*1000).toISOString(),progress:advancePreparationProgress(latest.progress,phase,status,ko,en,at,workerStatus)};await savePreparation(latest,prep);
 };
 try{
  await persist({status:'collecting',summary_en:undefined},'materials','running','공식 공고와 첨부 자료를 수집합니다.','Collecting the official notice and linked materials.');
  const candidateFormat=o.proposal_format?.status==='verified'?o.proposal_format:prep.format;
  const formatReferences=candidateFormat?.status==='verified'?[{url:candidateFormat.source_url,title:'검증된 공식 신청 양식',kind:'official_form'},...(candidateFormat.evidence||[]).map((e:any)=>({url:e.url,title:e.label||'공식 양식 근거',kind:'official_reference'}))]:[];const preferredUrls=formatReferences.map((r:any)=>r.url).filter(Boolean);
  const candidates=[{url:o.official_url,title:'공식 공고 원문',kind:'official_notice'},...prioritizeMaterialLinks([...(o.materials||[]),...formatReferences,...(o.evidence||[]).map((e:any)=>({url:e.url,title:e.label||'공식 근거',kind:'official_reference'}))],preferredUrls)];
  const unique=candidates.filter((c:any,i:number,a:any[])=>a.findIndex(x=>x.url===c.url)===i).slice(0,3);
  const results=await Promise.allSettled(unique.map((c:any)=>fetchMaterial(c.url,c.title||'공식 자료',c.kind||'official_attachment',id)));
  const materials=results.map((r,i)=>r.status==='fulfilled'?r.value:{...unique[i],status:'fetch_failed',summary:'원문 수집 실패 · 로그인/차단/응답 지연 확인 필요'});
  const discovered=prioritizeMaterialLinks(materials.flatMap((m:any)=>m.discovered_links||[]).filter((x:any)=>!materials.some((m:any)=>m.url===x.url)),preferredUrls);
  const attachmentResults=await Promise.allSettled(discovered.slice(0,2).map((c:any)=>fetchMaterial(c.url,c.title,c.kind,id)));
  materials.push(...attachmentResults.map((r:any,i:number)=>r.status==='fulfilled'?r.value:{...discovered[i],status:'fetch_failed',summary:'첨부 다운로드 확인 필요'}),...discovered.slice(2));
  const collected=materials.filter((m:any)=>m.status==='collected').length;
  await persist({materials},'materials',collected?'completed':'blocked',`공식 자료 ${collected}개 수집; ${materials.filter((m:any)=>m.status==='fetch_failed').length}개 수집 실패.`,`Collected ${collected} official materials; ${materials.filter((m:any)=>m.status==='fetch_failed').length} collection failures.`);
  await persist({},'format','running','공식 양식 출처·문항·분량을 확인합니다.','Checking the official form source, questions, and limits.');
  const verified=!!(candidateFormat?.status==='verified'&&Array.isArray(candidateFormat.sections)&&candidateFormat.sections.length&&httpUrl(candidateFormat.source_url));
  const format=verified?candidateFormat:{status:materials.some((m:any)=>m.kind==='official_form')?'needs_review':'not_found',source_url:materials.find((m:any)=>m.kind==='official_form')?.url||o.official_url,sections:[],page_limit:o.proposal_format?.page_limit||null,notes:'공식 양식의 문항·페이지·첨부 요건을 에이전트가 확인해야 합니다. 일반 기획서를 제출 양식 완료로 간주하지 않습니다.'};
  await persist({format},'format',verified?'completed':'blocked',verified?'공식 양식 문항과 출처를 확인했습니다.':'공식 양식의 추가 검증 또는 접근 권한이 필요합니다.',verified?'Official form questions and source verified.':'The official form needs further verification or access.');
  await persist({},'matching','running','검증된 논문 저자와 연구분야를 대조합니다.','Matching verified paper authors and research areas.');
  const data=await intelligenceState();const enriched=enrichOpportunity(rankOpportunity(isExpired(o)?{...o,status:'closed'}:o),data.papers,data.students,data.assignments);
  await persist({related_papers:enriched.related_papers,student_candidates:enriched.student_candidates},'matching','completed',`관련 논문 ${enriched.related_papers.length}편 · 학생 후보 ${enriched.student_candidates.length}명.`,`Matched ${enriched.related_papers.length} lab papers and ${enriched.student_candidates.length} student candidates.`);
  const paperSection='\n\n## 연결된 연구실 논문\n'+enriched.related_papers.map((p:any)=>`- [${p.title}](${p.paper_url||p.url}) (${p.year}, ${p.venue}) — ${p.match_reason}`).join('\n');
  const materialSection='\n\n## 수집 자료\n'+materials.map((m:any)=>`- [${m.title}](${m.url}) — ${m.status}`).join('\n');
  const formatSection=verified?'\n\n## 공식 양식 문항별 작성 작업\n'+format.sections.map((section:any)=>`### ${typeof section==='string'?section:section.title}\n${typeof section==='object'&&(section.requirements||section.requirement)?(section.requirements||section.requirement):'공식 문항에 맞춘 구체 초안·근거·실험 계획 확인 필요'}${typeof section==='object'&&section.limit?' · 분량 제한: '+JSON.stringify(section.limit):''}\n`).join('\n'):'\n\n## 공식 양식 확인 대기\n공식 문항·분량을 확인한 후 해당 순서로 재작성합니다.';
  const latest=await get('preparations',id);assertPreparationLease(latest,credentials);
  const proposal=await createProposal(id,makeBrief(o)+paperSection+materialSection+formatSection);
  await persist({status:verified?'materials_ready':'needs_format',planning_brief_id:proposal.proposal.id,...(!prep.proposal_id?{proposal_id:proposal.proposal.id}:{}),summary:`공식 자료 ${collected}개 수집 · 관련 논문 ${enriched.related_papers.length}편 · 학생 후보 ${enriched.student_candidates.length}명. 문항별 심화 초안은 에이전트 검토 대기.`,summary_en:undefined,agent_queue:true},verified?'draft':'format',verified?'pending':'blocked',verified?'기획서와 근거를 저장했습니다. 문항별 심화 초안을 작성해야 합니다.':'기획서를 저장했으며 공식 양식 검증을 기다립니다.',verified?'Planning brief and evidence saved; a detailed section-by-section draft is still required.':'Planning brief saved; official format verification is pending.',verified?(worker?.worker_id?'running':'queued'):'awaiting_input');
  // Release the collector lease so the drafting agent can claim the durable request.
  if(!worker?.worker_id){const release=await get('preparations',id);assertPreparationLease(release,credentials);prep={...release,worker_id:null,lease_token:null,worker_lease_expires_at:null};await savePreparation(release,prep);}
 }catch(error:any){
  const latest=await get('preparations',id);assertPreparationLease(latest,credentials);const at=now();const exhausted=preparationAttempts(latest)>=MAX_PREPARATION_ATTEMPTS;prep={...latest,status:'failed',summary:error.message,summary_en:'Preparation failed; review the original error details.',agent_queue:!exhausted,retry_after:exhausted?null:new Date(Date.now()+preparationAttempts(latest)*5*60*1000).toISOString(),worker_id:null,lease_token:null,worker_lease_expires_at:null,updated_at:at,progress:advancePreparationProgress(latest.progress,(latest.progress?.phase||'materials') as any,'failed',String(error.message)+(exhausted?' 자동 재시도 3회 종료. 공식 자료 다시 확인으로 재개하세요.':''),'Preparation failed; check the original error details.'+(exhausted?' Retry limit reached; request a fresh preparation to resume.':''),at,exhausted?'awaiting_input':'failed')};await savePreparation(latest,prep);
 }
 return {preparation:localizePreparation(prep)};
}
export async function completePreparation(body:any){
 await initializeIntelligence();let prep=await get('preparations',body.opportunity_id);if(!prep)throw new Error('준비 요청 없음');
 const hasCredentials=!!(body.worker_id||body.job_request_id||body.lease_token);
 assertPreparationCompletionAuthority(prep,body);
 if(body.format?.status==='verified'&&(!httpUrl(body.format.source_url)||!Array.isArray(body.format.sections)||!body.format.sections.length))throw new Error('확인된 공식 서식 출처와 문항 필요');
 const format=body.format||prep.format;const done=!!body.markdown&&format?.status==='verified';
 let proposal_id=prep.proposal_id;if(body.markdown){const p=await createProposal(body.opportunity_id,body.markdown);proposal_id=p.proposal.id;}
 const latest=await get('preparations',body.opportunity_id);if(JSON.stringify(latest)!==JSON.stringify(prep))throw new Error('준비 요청이 변경되었습니다. 다시 확인하세요.');if(hasCredentials)assertPreparationLease(latest,body);
 const at=now();let progress=prep.progress||createPreparationProgress(at);
 if(done){
  for(const phase of ['format','draft','review'] as const)progress=advancePreparationProgress(progress,phase,'completed',phase==='review'?'초안이 검토용으로 준비되었습니다. 제출·승인 전입니다.':phase==='format'?'공식 양식과 출처가 확인되었습니다.':'문항별 제안서 초안을 저장했습니다.',phase==='review'?'Draft prepared for human review; not submitted or approved.':phase==='format'?'Official format and source verified.':'Section-by-section proposal draft saved.',at,phase==='review'?'completed':'running');
 }else progress=advancePreparationProgress(progress,'format','blocked','공식 양식 검증과 문항별 초안 작성이 필요합니다.','Official format verification and a section-by-section draft are still required.',at,'awaiting_input');
 const result={...prep,format,materials:body.materials||prep.materials,proposal_id,status:done?'draft_ready':'needs_format',review_required:true,agent_queue:false,retry_after:null,summary:body.summary||prep.summary,summary_en:body.summary_en,updated_at:at,progress,worker_id:null,lease_token:null,worker_lease_expires_at:null};await savePreparation(prep,result);return {preparation:localizePreparation(result)};
}

export async function configurePreparationWorker(body:any){
 await initializeIntelligence();if(!['active','connection_required','failed'].includes(body.status)||!['cloud_schedule','local_worker'].includes(body.mode))throw new Error('준비 worker 상태/모드 확인 필요');
 if(body.cadence_minutes!==undefined&&(!Number.isInteger(body.cadence_minutes)||body.cadence_minutes<1||body.cadence_minutes>1440))throw new Error('실행 간격 확인 필요');
 const previous=await get('settings','preparation-worker');const result={...previous,status:body.status,mode:body.mode,...(typeof body.schedule_id==='string'?{schedule_id:body.schedule_id.slice(0,200)}:{}),...(body.cadence_minutes!==undefined?{cadence_minutes:body.cadence_minutes}:{}),updated_at:now()};await put('settings','preparation-worker',result);return {preparation_worker:result};
}
