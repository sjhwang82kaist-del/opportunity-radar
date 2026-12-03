import {scopeActualNotices} from './notice-policy';
import {scopeCareerWorkspace,careerPolicyBlocker} from './career-policy';
import {intelligenceState,ingestIntelligence,autoAssign,completePreparation,requestPreparation,pausePreparation,claimPreparation,updatePreparationProgress,configurePreparationWorker,getPreparationQueue} from "./intelligence";
import {enrichOpportunity} from "./intelligence-model";
import {isExpired,validateOpportunity,sameContent,assertPreparationAvailable} from "./radar-model";
import { env } from "cloudflare:workers";
import seed from "./seed.json";
import { profile, rankOpportunity } from "./radar-profile";
import {hasBilingualNotice} from './opportunity-i18n';

const initialSettings = {email_recipients:String((env as any).NOTIFICATION_RECIPIENTS||"").split(/[\s,;]+/).filter(Boolean),timezone:"Asia/Seoul",schedule_time:"09:00",schedule_status:"pending",email_status:"connection_required",email_policy:"새 고관련 공고·중요 변경·D-14/7/3/1 알림",coverage_note:"등록된 공식 소스를 매일 순회하고 새 소스를 확장합니다. 전 세계 모든 공고의 완전 수집은 보장하지 않습니다."};
export function db() { if(!env.DB) throw new Error("DB binding unavailable"); return env.DB; }
const now = ()=>new Date().toISOString();
const tables = new Set(["opportunities","sources","proposals","runs","settings","revisions","deliveries","students","papers","preparations","assignments","mail_items","corporate_coverage"]);
function tableName(t:string){if(!tables.has(t))throw new Error("Unknown table");return t;}
export async function all(t:string){const r=await db().prepare(`SELECT data FROM ${tableName(t)} ORDER BY updated_at DESC`).all();return r.results.map((x:any)=>JSON.parse(x.data));}
export async function get(t:string,id:string){const r:any=await db().prepare(`SELECT data FROM ${tableName(t)} WHERE id=?`).bind(id).first();return r?JSON.parse(r.data):null;}
export function putStmt(t:string,id:string,data:any,ignore=false){return db().prepare(`INSERT INTO ${tableName(t)} (id,data,updated_at) VALUES (?,?,?) ON CONFLICT(id) ${ignore?"DO NOTHING":"DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at"}`).bind(id,JSON.stringify(data),now());}
export async function put(t:string,id:string,data:any){await putStmt(t,id,data).run();}
export async function initialize(){
  const initialized=await get("settings","initialized-v1");if(initialized){await initializeNoticeTranslations();return;}
  const ops:any[]=[putStmt("settings","main",initialSettings,true)];
  for(const o of seed.opportunities as any[])ops.push(putStmt("opportunities",o.id,{...o,workflow:"new",first_seen:o.first_seen||now(),last_seen:o.last_seen||now()},true));
  for(const s of seed.sources as any[])ops.push(putStmt("sources",s.id,s,true));
  for(const p of seed.proposals as any[])ops.push(putStmt("proposals",p.id,p,true));
  for(const r of seed.runs as any[])ops.push(putStmt("runs",r.id,r,true));
  ops.push(putStmt("settings","initialized-v1",{at:now()},true));
  for(let i=0;i<ops.length;i+=70)await db().batch(ops.slice(i,i+70));
  await initializeNoticeTranslations();
}
async function initializeNoticeTranslations(){
 if(await get('settings','notice-translations-v1'))return;
 const translated=(seed.opportunities as any[]).filter(hasBilingualNotice);if(!translated.length)return;
 const existing=await all('opportunities');const ops:any[]=[];
 for(const source of translated){const current=existing.find(o=>o.id===source.id);if(current&&!hasBilingualNotice(current))ops.push(putStmt('opportunities',current.id,{...current,translations:source.translations}));}
 ops.push(putStmt('settings','notice-translations-v1',{at:now(),count:translated.length}));
 for(let i=0;i<ops.length;i+=70)await db().batch(ops.slice(i,i+70));
}
function effective(o:any){
 return rankOpportunity({...o,...(isExpired(o)&&["open","upcoming"].includes(o.status)?{status:"closed",status_note:"제출 기한 경과"}:{})});
}
export async function state(){await initialize();const [opportunities,sources,proposals,runs,settings,deliveries,intelligence]=await Promise.all([all("opportunities"),all("sources"),all("proposals"),all("runs"),get("settings","main"),all("deliveries"),intelligenceState()]);return scopeActualNotices(scopeCareerWorkspace({opportunities:opportunities.map(effective).map(o=>enrichOpportunity(o,intelligence.papers,intelligence.students,intelligence.assignments)).sort((a,b)=>b.curation.priority_score-a.curation.priority_score),sources,proposals,runs:runs.slice(0,40),settings,deliveries:deliveries.slice(0,40),profile,server_time:now(),...intelligence}));}
export async function ingest(batch:any){
 await initialize();if(!batch.run_id||typeof batch.run_id!=="string")throw new Error("run_id 필요");
 const prior=await get("runs",batch.run_id);if(prior)return {ok:true,duplicate:true,run:prior};
 if((batch.opportunities||[]).length>150||(batch.sources||[]).length>100)throw new Error("한 번에 공고 150 / 소스 100개 이하");
 if(!Array.isArray(batch.opportunities)||!Array.isArray(batch.sources)||new Set(batch.opportunities.map((o:any)=>o.id)).size!==batch.opportunities.length)throw new Error("공고/소스 배열 및 공고 고유 ID 필요");
 const originalRows=batch.opportunities;
 const intelligenceRows=originalRows.filter((o:any)=>o.record_type&&['student','paper','mail_item','corporate_coverage'].includes(o.record_type));
 if(intelligenceRows.length){const payload:any={run_id:batch.run_id+':intelligence'};for(const [kind,table] of [['student','students'],['paper','papers'],['mail_item','mail_items'],['corporate_coverage','corporate_coverage']])payload[table]=intelligenceRows.filter((o:any)=>o.record_type===kind).map((o:any)=>{const copy={...o};delete copy.record_type;return copy;});await ingestIntelligence(payload);}
 const prepRows=originalRows.filter((o:any)=>o.record_type==='preparation_result');for(const row of prepRows)await completePreparation(row);
 const preparation_actions:any[]=[];for(const row of originalRows.filter((o:any)=>o.record_type==='preparation_action')){let result:any;switch(row.action){case 'pause':result=await pausePreparation(row);break;case 'queue':result=await requestPreparation(row.opportunity_id,row.force===true);break;case 'claim':result=await claimPreparation(row);break;case 'progress':result=await updatePreparationProgress(row);break;case 'configure_worker':result=await configurePreparationWorker(row);break;case 'get_queue':result=await getPreparationQueue();break;default:throw new Error('Unknown preparation action');}preparation_actions.push({id:row.id,action:row.action,result});}
 batch={...batch,opportunities:originalRows.filter((o:any)=>!o.record_type||o.record_type==='opportunity')};
 for(const o of batch.opportunities||[]){validateOpportunity(o);if(!hasBilingualNotice(o))throw new Error('새 공고는 translations.ko/en의 제목·요약·지원자격·금액·서류·다음 행동을 함께 작성해야 합니다.');}
 const ops:any[]=[];let added=0,changed=0;const added_ids:string[]=[],changed_ids:string[]=[];
 for(const o of batch.opportunities||[]){const old=await get("opportunities",o.id);const t=now();const item={...o,workflow:old?.workflow||"new",first_seen:old?.first_seen||t,last_seen:t};if(!old){added++;added_ids.push(o.id);}else if(!sameContent(old,o)){changed++;changed_ids.push(o.id);ops.push(putStmt("revisions",crypto.randomUUID(),{opportunity_id:o.id,run_id:batch.run_id,at:t,before:old,after:item}));}ops.push(putStmt("opportunities",o.id,item));}
 for(const s of batch.sources||[]){if(typeof s.id!=="string"||typeof s.name!=="string"||typeof s.url!=="string"||!/^https?:\/\//.test(s.url))throw new Error("소스 id/URL 필요");const old=await get("sources",s.id);ops.push(putStmt("sources",s.id,{...old,...s}));}
 const run={id:batch.run_id,started_at:batch.started_at||now(),finished_at:now(),status:batch.status||"completed",summary:batch.summary||"공식 공고 확인 및 연구주제 매칭",stats:{added,changed,checked_sources:(batch.sources||[]).filter((s:any)=>s.last_checked&&["verified","monitoring","stale"].includes(s.status)).length,attempted_sources:batch.sources.length,verified_opportunities:(batch.opportunities||[]).length},added_ids,changed_ids,source_errors:batch.source_errors||[]};
 // Single bounded transaction: retries cannot leave a completed partial batch.
 if(ops.length>290)throw new Error("변경이 너무 많습니다. 실행을 나눠주세요.");
 await db().batch([...ops,putStmt("runs",batch.run_id,run)]);
 const allocation=await autoAssign();return {ok:true,run,student_allocations:allocation.assigned_count,...(preparation_actions.length?{preparation_actions}:{})};
}
export async function updateOpportunity(id:string,body:any){await initialize();const o=await get("opportunities",id);if(!o)throw new Error("공고 없음");if(!["new","saved","review","draft","ignored"].includes(body.workflow))throw new Error("잘못된 작업 상태");await put("opportunities",id,{...o,workflow:body.workflow});return {ok:true};}
export async function updateSettings(body:any,agent=false){await initialize();const old=await get("settings","main");const allowed=agent?["email_recipients","email_status","schedule_status","schedule_id","schedule_time","last_email_error","mailbox_status","mailbox_last_import","mailbox_note"]:["email_recipients"];const patch=Object.fromEntries(Object.entries(body).filter(([k])=>allowed.includes(k)));if(patch.email_recipients&&(!Array.isArray(patch.email_recipients)||patch.email_recipients.length>5||patch.email_recipients.some((s:any)=>typeof s!=="string"||!/^\S+@\S+\.\S+$/.test(s))))throw new Error("이메일 주소 확인 필요");await put("settings","main",{...old,...patch});return {ok:true};}
export function makeBrief(o:any){
 const ranked=effective(o);const topics=profile.topics.filter(t=>ranked.matched_topics.includes(t.id));const theme=topics[0]?.proposal||"공고 RFP에 맞춘 AI 방법론 연구";
 const requirements=(o.requirements||[]).map((r:any)=>`- [ ] ${typeof r==="string"?r:JSON.stringify(r)}`).join("\n");
 return `# ${o.title}: 연구 제안 기획 초안\n\n> 자동 작성된 내부 기획서입니다. 공고별 제출 양식·분량·예산과 미확인 자격을 검토한 뒤 완성합니다.\n\n## 제안 연구\n${theme}\n\n## 공고 요약\n- 지원기관: ${o.sponsor}\n- 연구책임자 제출 마감: ${o.deadline||"공식 일정 확인 필요"} (${o.deadline_timezone||"시간대 확인 필요"})\n- 기관 승인 마감: ${o.institution_deadline||"공식 요강/KAIST 산학협력단 확인 필요"}\n- 지원규모: ${o.amount||"미확인"}\n- 지원자격: ${typeof o.eligibility==="string"?o.eligibility:JSON.stringify(o.eligibility||"미확인")}\n- 자격 검토 상태: ${o.eligibility_status||"verify"}\n\n## 연구실과의 접점\n${ranked.match_reasons.map((r:string)=>`- ${r}`).join("\n")}\n\n## 연구 질문 및 목표\n공고의 목표인 ‘${o.summary}’를 바탕으로 ${theme}의 적용 가능성을 검토합니다. 다음 목표는 제안 단계이며 달성 결과가 아닙니다.\n1. 공고 문제와 데이터·사용환경·평가 프로토콜을 정의합니다.\n2. 연구실 관련 방법을 재현 가능한 기준모델과 비교합니다.\n3. 성능·안전성·계산 비용의 상충관계를 실험으로 검증하고 결과물을 정리합니다.\n\n## 작업 패키지\n|단계|주요 작업|검토 가능한 산출물|\n|---|---|---|\n|WP1 문제 및 요건|세부 RFP·데이터 권리·참여자격 확인, 기준모델 구축|요건 대응표, 재현 실험 계획|\n|WP2 방법 개발|${theme}에 맞는 알고리즘·실행 방법 개발|방법 명세, 소규모 검증, 소거 실험|\n|WP3 검증·이전|실제 수요 환경에서 독립 평가, 파트너와 이전 조건 협의|검증 보고서, 재현 코드, 기술이전 검토안|\n\n## 평가 계획\n정확도/과제 성공률, 일반화 및 실패율, 안전성 지표, 추론 지연·메모리·비용을 문제에 맞게 선택합니다. 구체 목표값·데이터셋·연구기간은 RFP와 기준모델 측정 후 설정합니다. 미검증 하드웨어·서빙 성능이나 미공개 IP는 기존 실적이라고 주장하지 않습니다.\n\n## 제출 역산 일정\n- 즉시: PI·주관기관·컨소시엄·중복참여·보안/IP 조건 확인\n- 제출 14일 전(가능 시): 문제정의, 참여기관 역할, 예산안 확정\n- 제출 7일 전(가능 시): 양식별 초안·연구실적·증빙 준비\n- 제출 3일 전(가능 시): KAIST 내부 검토·기관 승인 절차 시작\n- 남은 기간이 짧으면 위 일정을 압축하고 산학협력단 내부 마감부터 확인\n\n## 자격·제출 점검\n${requirements||"- [ ] 원문 제출서류·분량·양식 확인"}\n- [ ] 연구자 마감과 기관 승인/내부 마감 별도 확인\n- [ ] 정부지원금·민간부담금·간접비·장비·학생인건비 규정 확인\n- [ ] 해외지원/국제협력·컨소시엄·제재·IP·공개 의무 확인\n- [ ] 선행 실적 및 주장에 대한 근거 논문 연결\n\n## 미확인 사항과 다음 행동\n${o.next_action||"공식 공고와 첨부 요강을 확인하고 산학협력단에 지원자격 검토 요청"}\n\n## 근거\n${(o.evidence||[]).map((e:any)=>`- [${e.label||"공식 원문"}](${e.url}) (확인: ${e.checked_at||"미기록"})`).join("\n")}\n`;
}
export async function createProposal(id:string,markdown?:string){await initialize();const o=await get("opportunities",id);if(!o)throw new Error("공고 없음");const careerBlocker=careerPolicyBlocker(o);if(careerBlocker)throw new Error(careerBlocker.ko+" / "+careerBlocker.en);assertPreparationAvailable(o);if(markdown&&markdown.length>100000)throw new Error("초안이 너무 깁니다");const p={id:crypto.randomUUID(),opportunity_id:id,title:o.title,markdown:markdown||makeBrief(o),created_at:now(),kind:markdown?"agent_draft":"planning_brief",review_status:"needs_review"};await db().batch([putStmt("proposals",p.id,p),putStmt("opportunities",id,{...o,workflow:"draft"})]);return {proposal:p};}
export async function digest(){const s=await state();const selected=s.opportunities.filter((o:any)=>o.curation?.visibility==="main"&&o.workflow!=="ignored"&&o.eligibility_status!=="ineligible"&&["open","rolling"].includes(o.status)&&o.relevance_score>=65).slice(0,12);const body=[`공고 레이더 | ${new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"})}`,"",...selected.map((o:any)=>`${o.title}\n적합도 ${o.relevance_score}/100 · ${o.deadline||"일정 미확인/상시"}\n${o.next_action}\n\n${o.translations?.en?.title||o.title}\nResearch fit ${o.relevance_score}/100 · ${o.deadline||"Rolling / date not published"}\n${o.translations?.en?.summary||"English translation pending."}\n${o.translations?.en?.next_action||"Check the official notice for eligibility and submission requirements."}\n${o.official_url}\n`),"지원 가능 여부와 세부 제출조건은 각 공고 원문을 확인하세요. / Check the official notice for eligibility and submission requirements."].join("\n");const body_en=[`Opportunity Radar | ${new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"})}`,"",...selected.map((o:any)=>`${o.translations?.en?.title||o.title}\nResearch fit ${o.relevance_score}/100 · ${o.deadline||"Rolling / date not published"}\n${o.translations?.en?.summary||"English translation pending."}\n${o.translations?.en?.next_action||"Check the official notice for eligibility and submission requirements."}\n${o.official_url}\n`),"Check the official notice for eligibility and submission requirements."].join("\n");return {recipients:s.settings.email_recipients,subject:`[공고 레이더] 공고 업데이트 (${selected.length}건)`,subject_en:`[Opportunity Radar] Research opportunity updates (${selected.length})`,body,body_en,opportunity_ids:selected.map((o:any)=>o.id),email_status:s.settings.email_status};}
async function deliveryKey(event_key:string,recipients:string[]){if(!event_key||!Array.isArray(recipients)||!recipients.length)throw new Error("event_key/recipients 필요");const bytes=new TextEncoder().encode(event_key+"|"+recipients.map(x=>x.toLowerCase()).sort().join(","));return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(x=>x.toString(16).padStart(2,"0")).join("");}
export async function getDelivery(d:any){await initialize();return {delivery:await get("deliveries",await deliveryKey(d.event_key,d.recipients))};}
export async function recordDelivery(d:any){if(!d.provider_message_id||!d.run_id||!d.event_key||!Array.isArray(d.recipients))throw new Error("메일 전송 성공 증빙(run_id/event_key/provider_message_id/recipients) 필요");const id=await deliveryKey(d.event_key,d.recipients);const prior=await get("deliveries",id);if(prior)return {ok:true,duplicate:true,delivery:prior};await putStmt("deliveries",id,{...d,id,sent_at:now()},true).run();return {ok:true,id};}
