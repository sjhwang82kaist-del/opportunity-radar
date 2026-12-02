// Funding remains international; employment and internships require a US option.
export const careerPolicy = {allowed_work_countries:['US'],unknown_location:'exclude'} as const;
export function isCareerOpportunity(o:any):boolean {
 if(['grant','gpu_compute','industry_research','research_grant','government_grant'].includes(o?.opportunity_type))return false;
 if(['internship','job','career'].includes(o?.opportunity_type))return true;
 return /intern|인턴|채용|취업|new.grad/i.test([o?.title,o?.category].filter(Boolean).join(' '));
}
export function careerLocationAllowed(o:any):boolean {
 if(!isCareerOpportunity(o))return true;
 const codes=Array.isArray(o.work_country_codes)?o.work_country_codes.map((c:any)=>String(c).toUpperCase().trim()):[];
 if(codes.length)return codes.includes('US')||codes.includes('USA');
 const location=[o.location,o.translations?.ko?.location,o.translations?.en?.location].flat().filter(v=>typeof v==='string').join(' ');
 if(/미국|\bUnited States(?: of America)?\b|\bU\.?S\.?A?\.?\b/i.test(location))return true;
 if(location.trim())return false;
 return /^(US|USA|United States(?: of America)?|미국)$/i.test(String(o.country||'').trim());
}
export function careerPolicyBlocker(o:any):{ko:string;en:string}|null {
 return careerLocationAllowed(o)?null:{ko:'연구실 인턴·취업 목록은 미국 근무 포지션만 대상으로 합니다. 미국 근무지가 확인되지 않은 기회는 준비·배정에서 제외합니다.',en:'The lab tracks US employment and internship positions only. Opportunities without a verified US work location are excluded from preparation and allocation.'};
}
export function scopeCareerWorkspace<T extends Record<string,any>>(workspace:T):T {
 const opportunities=(workspace.opportunities||[]).filter(careerLocationAllowed),ids=new Set(opportunities.map((o:any)=>o.id));
 const scoped:any={...workspace,opportunities,career_policy:careerPolicy};
 for(const key of ['assignments','public_assignments','preparations','proposals'])if(Array.isArray(workspace[key]))scoped[key]=workspace[key].filter((row:any)=>!row.opportunity_id||ids.has(row.opportunity_id));
 return scoped;
}
