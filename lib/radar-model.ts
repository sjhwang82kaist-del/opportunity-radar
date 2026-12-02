export function isExpired(o:any, at=new Date()) {
 if(!o.deadline)return false;
 if(/^\d{4}-\d{2}-\d{2}$/.test(o.deadline)){
  // A date-only notice does not disclose an exact closing instant.
  const zone=o.deadline_timezone||"Asia/Seoul";
  let localDate:string;
  try{localDate=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).format(at);}
  catch{return false;}
  return localDate>o.deadline;
 }
 return Number.isFinite(Date.parse(o.deadline))&&Date.parse(o.deadline)<at.getTime();
}
function safeUrl(value:any){try{const u=new URL(value);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
export function validateOpportunity(o:any){
 if(!o||typeof o.id!=="string"||!o.id||o.id.length>160||typeof o.title!=="string"||!o.title||typeof o.sponsor!=="string"||!safeUrl(o.official_url))throw new Error("공고 id/title/sponsor/공식 URL 필요");
 if(typeof o.summary!=="string"||typeof o.category!=="string"||typeof o.country!=="string")throw new Error("공고 summary/category/country 문자열 필요");
 if(!Array.isArray(o.topics)||o.topics.some((x:any)=>typeof x!=="string")||!Array.isArray(o.requirements)||o.requirements.some((x:any)=>typeof x!=="string"))throw new Error("공고 topics/requirements 문자열 목록 필요");
 if(typeof o.eligibility!=="string"||typeof o.amount!=="string"||typeof o.next_action!=="string")throw new Error("지원자격/지원규모/다음 행동은 문자열 필요");
 if(!["open","rolling","upcoming","closed","monitoring"].includes(o.status))throw new Error("공고 상태 오류");
 if(!Array.isArray(o.evidence)||!o.evidence.length||o.evidence.some((e:any)=>!safeUrl(e.url)))throw new Error("검증 출처 필요");
 if(o.deadline&&!Number.isFinite(Date.parse(o.deadline)))throw new Error("일정 형식 오류");
 if(o.deadline&&/^\d{4}-\d{2}-\d{2}T/.test(o.deadline)&&!/(Z|[+-]\d{2}:\d{2})$/.test(o.deadline))throw new Error("시간대가 포함된 마감일 필요");
}
export function sameContent(a:any,b:any){const ignore=new Set(["workflow","first_seen","last_seen","updated_at","checked_at","last_checked","last_attempt","relevance_score","match_reasons","matched_topics"]);const norm=(o:any):any=>Array.isArray(o)?o.map(norm):o&&typeof o==="object"?Object.fromEntries(Object.entries(o).filter(([k])=>!ignore.has(k)).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,norm(v)])):o;return JSON.stringify(norm(a))===JSON.stringify(norm(b));}
