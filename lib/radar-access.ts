import {scopeCareerWorkspace} from './career-policy.ts';
import {publicTranslations} from './opportunity-i18n.ts';
// These headers are authenticated and injected by Sites dispatch.
// The request ID is Site-scoped, not the access-policy account-user ID.
export function isOwnerHeaders(headers: Headers, allowedEmails: readonly string[] = []) {
  const managers = new Set(allowedEmails.map(email=>email.trim().toLowerCase()).filter(Boolean));
  return !!headers.get("oai-authenticated-user-id") &&
    managers.has(headers.get("oai-authenticated-user-email")?.trim().toLowerCase() || "");
}
export function ownerRequired() {
  return Response.json({error:"소유자 로그인이 필요합니다."},{status:403,headers:{"Cache-Control":"no-store"}});
}

const opportunityFields=["id","title","sponsor","country","category","official_url","source_id","status","status_note","deadline","deadline_timezone","deadline_precision","deadline_note","institution_deadline","summary","topics","amount","eligibility","requirements","eligibility_status","evidence","government_funding","private_contribution","consortium","pi_restrictions","family_id","call_code","opening_date","duration","relevance_score","first_seen","last_seen","opportunity_type","support_kind","location","work_country_codes","career_level","degree_requirements","work_authorization","official_application_url","curation"];
const sourceFields=["id","name","url","country","category","method","status","last_checked","last_attempt"];
const pick=(value:any,fields:string[])=>Object.fromEntries(fields.filter(k=>value[k]!==undefined).map(k=>[k,value[k]]));
const strings=(row:any,fields:string[])=>Object.fromEntries(fields.filter(k=>typeof row?.[k]==='string').map(k=>[k,row[k]]));
const stringList=(value:any)=>Array.isArray(value)?value.filter(item=>typeof item==='string'):[];
const publicPaper=(p:any)=>({...strings(p,["id","title","venue","url","paper_url","match_reason","match_reason_en"]),...(typeof p.year==='number'||typeof p.year==='string'?{year:p.year}:{}),authors:stringList(p.authors),topics:stringList(p.topics)});
function publicStudent(s:any,papers:any[]){
 const translations:any={};for(const lang of ['ko','en']){const row=s.translations?.[lang];if(row)translations[lang]={...strings(row,['research_summary']),research_topics:stringList(row.research_topics)};}
 return {...strings(s,['id','name','name_ko','program','role','status','url','profile_url','research_summary','profile_checked_at']),research_topics:stringList(s.research_topics),translations,
  profile_sources:(s.profile_sources||[]).map((source:any)=>strings(source,['kind','url','scope','status'])),
  papers:papers.filter(p=>(p.student_ids||[]).includes(s.id)||(s.paper_ids||[]).includes(p.id)).map(publicPaper)};
}
function publicAssignment(o:any){
 // Research preparation roles are visible to the lab. Personal career recommendations stay private.
 if(!['grant','gpu_compute'].includes(o.opportunity_type)||!o.assignment)return undefined;
 const a=o.assignment;return {...pick(a,['id','opportunity_id','mode']),students:(a.students||[]).map((s:any)=>strings(s,['id','name','program'])),student_ids:(a.student_ids||[]).filter((id:any)=>typeof id==='string')};
}
export function publicState(s:any) {
  s=scopeCareerWorkspace(s);
  const topics=(s.profile?.topics||[]).map((t:any)=>({id:t.id,label:t.label}));
  return {
    access:{is_owner:false,mode:"public"},
    opportunities:s.opportunities.filter((o:any)=>o.visibility!=='private'&&o.origin!=='mail'&&(!o.curation||o.curation.visibility==='main')).map((o:any)=>({...pick(o,opportunityFields),
      evidence:(o.evidence||[]).map((e:any)=>pick(e,["url","label","checked_at"])),
      related_papers:(o.related_papers||[]).map((p:any)=>pick(p,["id","title","authors","year","venue","url","paper_url","topics","match_reason","match_reason_en"])),
      translations:Object.fromEntries(Object.entries(publicTranslations(o.translations)).map(([lang,row]:[string,any])=>[lang,{...row,next_action:lang==='en'?'Check applicant eligibility, required documents, and the institution’s internal deadline in the official notice.':'공식 공고에서 신청자격·필수서류·기관 내부 마감을 확인하세요.'}])),
      public_assignment:publicAssignment(o),
      match_reasons:o.public_match_reasons||(o.matched_topics||[]).map((id:string)=>topics.find((t:any)=>t.id===id)?.label).filter(Boolean).map((label:string)=>`공개 연구방향과의 접점: ${label}`),
      next_action:"공식 공고에서 신청자격·필수서류·기관 내부 마감을 확인하세요."})),
    sources:s.sources.map((source:any)=>pick(source,sourceFields)),
    profile:{name:s.profile.name,institution:s.profile.institution,country:s.profile.country,principal_investigator:s.profile.principal_investigator,topics,evidence:s.profile.evidence},
    proposals:[],runs:[],deliveries:[],students:(s.students||[]).filter((student:any)=>student.status==='current').map((student:any)=>publicStudent(student,s.papers||[])),papers:(s.papers||[]).map(publicPaper),preparations:[],assignments:[],mail_items:[],
    public_assignments:s.opportunities.filter((o:any)=>o.visibility!=='private'&&o.origin!=='mail'&&o.curation?.visibility==='main').map(publicAssignment).filter(Boolean),
    corporate_coverage:(s.corporate_coverage||[]).map((c:any)=>pick(c,["id","name","company","region","sector","url","program_type","coverage_status","last_checked","last_attempt"])),
    settings:pick(s.settings,["schedule_time","timezone","schedule_status"]),
    server_time:s.server_time
  };
}
export function visibleState(s:any,isOwner:boolean) { const scoped=scopeCareerWorkspace(s);return isOwner?{...scoped,access:{is_owner:true,mode:"owner"}}:publicState(scoped); }
import {publicTranslations} from './opportunity-i18n.ts';
// These headers are authenticated and injected by Sites dispatch.
// The request ID is Site-scoped, not the access-policy account-user ID.
export function isOwnerHeaders(headers: Headers, allowedEmails: readonly string[] = []) {
  const managers = new Set(allowedEmails.map(email=>email.trim().toLowerCase()).filter(Boolean));
  return !!headers.get("oai-authenticated-user-id") &&
    managers.has(headers.get("oai-authenticated-user-email")?.trim().toLowerCase() || "");
}
export function ownerRequired() {
  return Response.json({error:"소유자 로그인이 필요합니다."},{status:403,headers:{"Cache-Control":"no-store"}});
}

const opportunityFields=["id","title","sponsor","country","category","official_url","source_id","status","status_note","deadline","deadline_timezone","deadline_precision","deadline_note","institution_deadline","summary","topics","amount","eligibility","requirements","eligibility_status","evidence","government_funding","private_contribution","consortium","pi_restrictions","family_id","call_code","opening_date","duration","relevance_score","first_seen","last_seen","opportunity_type","support_kind","location","career_level","degree_requirements","work_authorization","official_application_url","curation"];
const sourceFields=["id","name","url","country","category","method","status","last_checked","last_attempt"];
const pick=(value:any,fields:string[])=>Object.fromEntries(fields.filter(k=>value[k]!==undefined).map(k=>[k,value[k]]));
const strings=(row:any,fields:string[])=>Object.fromEntries(fields.filter(k=>typeof row?.[k]==='string').map(k=>[k,row[k]]));
const stringList=(value:any)=>Array.isArray(value)?value.filter(item=>typeof item==='string'):[];
const publicPaper=(p:any)=>({...strings(p,["id","title","venue","url","paper_url","match_reason","match_reason_en"]),...(typeof p.year==='number'||typeof p.year==='string'?{year:p.year}:{}),authors:stringList(p.authors),topics:stringList(p.topics)});
function publicStudent(s:any,papers:any[]){
 const translations:any={};for(const lang of ['ko','en']){const row=s.translations?.[lang];if(row)translations[lang]={...strings(row,['research_summary']),research_topics:stringList(row.research_topics)};}
 return {...strings(s,['id','name','name_ko','program','role','status','url','profile_url','research_summary','profile_checked_at']),research_topics:stringList(s.research_topics),translations,
  profile_sources:(s.profile_sources||[]).map((source:any)=>strings(source,['kind','url','scope','status'])),
  papers:papers.filter(p=>(p.student_ids||[]).includes(s.id)||(s.paper_ids||[]).includes(p.id)).map(publicPaper)};
}
function publicAssignment(o:any){
 // Research preparation roles are visible to the lab. Personal career recommendations stay private.
 if(!['grant','gpu_compute'].includes(o.opportunity_type)||!o.assignment)return undefined;
 const a=o.assignment;return {...pick(a,['id','opportunity_id','mode']),students:(a.students||[]).map((s:any)=>strings(s,['id','name','program'])),student_ids:(a.student_ids||[]).filter((id:any)=>typeof id==='string')};
}
export function publicState(s:any) {
  const topics=(s.profile?.topics||[]).map((t:any)=>({id:t.id,label:t.label}));
  return {
    access:{is_owner:false,mode:"public"},
    opportunities:s.opportunities.filter((o:any)=>o.visibility!=='private'&&o.origin!=='mail'&&(!o.curation||o.curation.visibility==='main')).map((o:any)=>({...pick(o,opportunityFields),
      evidence:(o.evidence||[]).map((e:any)=>pick(e,["url","label","checked_at"])),
      related_papers:(o.related_papers||[]).map((p:any)=>pick(p,["id","title","authors","year","venue","url","paper_url","topics","match_reason","match_reason_en"])),
      translations:Object.fromEntries(Object.entries(publicTranslations(o.translations)).map(([lang,row]:[string,any])=>[lang,{...row,next_action:lang==='en'?'Check applicant eligibility, required documents, and the institution’s internal deadline in the official notice.':'공식 공고에서 신청자격·필수서류·기관 내부 마감을 확인하세요.'}])),
      public_assignment:publicAssignment(o),
      match_reasons:o.public_match_reasons||(o.matched_topics||[]).map((id:string)=>topics.find((t:any)=>t.id===id)?.label).filter(Boolean).map((label:string)=>`공개 연구방향과의 접점: ${label}`),
      next_action:"공식 공고에서 신청자격·필수서류·기관 내부 마감을 확인하세요."})),
    sources:s.sources.map((source:any)=>pick(source,sourceFields)),
    profile:{name:s.profile.name,institution:s.profile.institution,country:s.profile.country,principal_investigator:s.profile.principal_investigator,topics,evidence:s.profile.evidence},
    proposals:[],runs:[],deliveries:[],students:(s.students||[]).filter((student:any)=>student.status==='current').map((student:any)=>publicStudent(student,s.papers||[])),papers:(s.papers||[]).map(publicPaper),preparations:[],assignments:[],mail_items:[],
    public_assignments:s.opportunities.filter((o:any)=>o.visibility!=='private'&&o.origin!=='mail'&&o.curation?.visibility==='main').map(publicAssignment).filter(Boolean),
    corporate_coverage:(s.corporate_coverage||[]).map((c:any)=>pick(c,["id","name","company","region","sector","url","program_type","coverage_status","last_checked","last_attempt"])),
    settings:pick(s.settings,["schedule_time","timezone","schedule_status"]),
    server_time:s.server_time
  };
}
export function visibleState(s:any,isOwner:boolean) { return isOwner?{...s,access:{is_owner:true,mode:"owner"}}:publicState(s); }
