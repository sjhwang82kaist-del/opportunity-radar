import {careerLocationAllowed} from './career-policy.ts';
const patterns:Record<string,RegExp>={
 agents:/agent|에이전트|self.evol|자기진화|coding|코딩|memory|기억|reasoning|추론 능력/i,
 foundation:/llm|language model|foundation|multimodal|multi.modal|generative|diffusion|생성|멀티모달|파운데이션|언어모델/i,
 efficient:/efficien|inference|on.device|edge|compress|quantiz|distill|sparse|speculat|moe|gpu|tpu|hpc|distributed|scaling|효율|경량|추론|증류|압축|분산|데이터센터|컴퓨팅/i,
 science:/molecul|material|protein|drug|scientific|biology|biomedical|분자|소재|단백질|신약|바이오|의생명/i,
 safe:/safe|secur|robust|uncertain|align|trustworth|안전|보안|강건|불확실|정렬/i,
 adaptation:/meta.learning|few.shot|transfer|continual|federated|adapt|generaliz|메타|전이|지속학습|연합|적응|일반화/i,
 vision:/vision|visual|video|image|3d|시각|비전|영상|이미지/i,
 timeseries:/time.series|forecast|시계열|예측/i,
 retrieval:/retriev|\brag\b|knowledge|graph|검색|지식|그래프/i
};
export const asText=(value:any):string=>Array.isArray(value)?value.map(asText).join(' '):value==null?'':typeof value==='object'?Object.values(value).map(asText).join(' '):String(value);
export function domains(value:any){const text=asText(value);return Object.entries(patterns).filter(([,r])=>r.test(text)).map(([id])=>id);}
const domainEnglish:Record<string,string>={agents:'AI agents and reasoning',foundation:'foundation and multimodal models',efficient:'efficient training and inference',science:'AI for science',safe:'AI safety and robustness',adaptation:'adaptation and generalization',vision:'computer vision',timeseries:'time series and forecasting',retrieval:'retrieval and knowledge'};
const domainNames=(ids:string[])=>ids.map(k=>domainEnglish[k]||k).join(', ');
const stop=new Set(['research','learning','model','models','with','from','through','towards','neural','deep','based','artificial','intelligence','researcher','student','university','지원','연구','모델','인공지능','공고']);
function tokens(v:any){return new Set(asText(v).toLowerCase().replace(/[^a-z0-9가-힣 ]/g,' ').split(/\s+/).filter(s=>s.length>3&&!stop.has(s)));}
export function opportunityType(o:any){if(['grant','gpu_compute','internship','job'].includes(o.opportunity_type))return o.opportunity_type;if(['industry_research','research_grant','government_grant'].includes(o.opportunity_type))return 'grant';const x=asText([o.title,o.category]);if(/intern|인턴/i.test(x))return 'internship';if(/채용|career|\bjob\b|new grad/i.test(x))return 'job';if(/gpu|tpu|컴퓨팅|compute|크레딧|cloud credit|데이터센터/i.test(x))return 'gpu_compute';return 'grant';}
export function relatedPapers(o:any,papers:any[]){const query=asText([o.title,o.summary,o.topics]);const d=domains(query),t=tokens(query);return papers.map(p=>{const text=asText([p.title,p.topics]);const pd=domains(text);const overlap=d.filter(k=>pd.includes(k));const exact=[...tokens(text)].filter(k=>t.has(k));const score=Math.min(100,overlap.length*20+exact.length*9+(Number(p.year)>=2025?3:0));return {...p,match_score:score,match_topics:overlap,match_reason_en:exact.length?`Shared research terms: ${exact.slice(0,5).join(', ')}`:`Shared research areas: ${domainNames(overlap)}`,match_reason:exact.length?`공고와 논문의 공통 연구어: ${exact.slice(0,5).join(', ')}`:`공통 연구분야 ${overlap.join(', ')}`};}).filter(p=>p.match_score>=23).sort((a,b)=>b.match_score-a.match_score||b.year-a.year).slice(0,6);}
function normalizedProgram(value:any){
 if(typeof value!=='string')return null;
 const key=value.toLowerCase().replace(/[\s._'’\-]/g,'');
 if(['bs','bsc','bachelor','bachelors','undergraduate','bachelorstudent','bachelorsstudent','undergraduatestudent','학사','학사과정','학부','학부생','학부과정'].includes(key))return 'BS';
 if(['ms','msc','master','masters','masterofscience','masterstudent','mastersstudent','석사','석사과정','석사학생'].includes(key))return 'MS';
 if(['phd','doctoral','doctorate','phdstudent','doctoralstudent','phdcandidate','박사','박사과정','박사학생'].includes(key))return 'PhD';
 return null;
}
function programFilter(value:any){
 const entries=Array.isArray(value)?value:typeof value==='string'&&value.trim()?[value]:[];
 const programs=entries.flatMap(item=>typeof item==='string'?item.split(/[,|;/]/):[]).map(normalizedProgram).filter((program):program is 'BS'|'MS'|'PhD'=>program!==null);
 return {specified:entries.length>0,programs:new Set(programs)};
}
export function studentCandidates(o:any,papers:any[],students:any[]){
 if(!careerLocationAllowed(o))return [];
 const d=domains([o.title,o.summary,o.topics]);const related=relatedPapers(o,papers);const candidateThreshold=['internship','job'].includes(opportunityType(o))?28:34;const bsmsOnly=/BS\/MS|BSMS|Bachelor.s.*Master|학사.*석사/i.test(asText([o.title,o.degree_requirements]))&&!/PhD|doctoral|박사/i.test(o.title);const phdOnly=/phd|doctoral|박사/i.test(asText(o.degree_requirements))&&!/bachelor|master|bs\/ms|학사|석사/i.test(asText(o.degree_requirements));
 const allowed=programFilter(o.allowed_student_programs),excluded=programFilter(o.excluded_student_programs);
 return students.filter(s=>{const program=normalizedProgram(s.program);return s.status==='current'&&s.assignment_eligible===true&&(!allowed.specified||(program!==null&&allowed.programs.has(program)))&&!(program!==null&&excluded.programs.has(program))&&(!bsmsOnly||program==='BS'||program==='MS')&&(!phdOnly||program==='PhD');}).map(s=>{
  const authored=related.filter(p=>(p.student_ids||[]).includes(s.id));const overlap=d.filter(k=>domains([s.research_topics,s.primary_areas,s.research_summary]).includes(k));
  const score=Math.min(99,(authored[0]?.match_score||0)*.7+overlap.length*14+(authored.length>1?8:0));
  const reasons=[...authored.slice(0,2).map(p=>`검증된 공저 논문: ${p.title}`),...(overlap.length?[`공고와 일치하는 연구분야: ${overlap.join(', ')}`]:[])];
  return {student_id:s.id,name:s.name,program:s.program,score:Math.round(score),reasons,reasons_en:[...authored.slice(0,2).map(p=>`Verified coauthored paper: ${p.title}`),...(overlap.length?[`Research areas shared with this opportunity: ${domainNames(overlap)}`]:[])],status:'evidence_based_candidate',paper_ids:authored.map(p=>p.id),evidence:s.expertise_evidence||s.evidence||[],availability:'unverified'};
 }).filter(s=>s.score>=candidateThreshold&&s.reasons.length).sort((a,b)=>b.score-a.score).slice(0,5);
}
export function curate(o:any){
 const type=opportunityType(o);let visibility='main';const signals:string[]=[];let score=Number(o.relevance_score)||0;
 if(!careerLocationAllowed(o)){visibility='archive';signals.push('학생 인턴·취업 지역 정책: 미국 근무 포지션만 표시');}
 const text=asText([o.title,o.summary,o.category]);
 if(/개인기초|개인연구.*핵심연구|개인기초연구|핵심연구 유형[ABC]/.test(text)){visibility='archive';signals.push('사용자 제외 정책: 개인기초연구는 추진 대상에서 제외');}
 if(o.eligibility_status==='ineligible'){visibility='archive';signals.push('공식 지원 제한 확인');}
 if(o.status==='closed'){visibility='archive';signals.push('접수 종료');}
 if(o.status==='monitoring'&&visibility==='main'){visibility='review';signals.push('현재 접수 여부가 검증되지 않음');}
 const applicationUnverified=o.current_application_verified===false||o.application_verification?.current_application_verified===false;
 if(applicationUnverified&&visibility==='main'){visibility='review';signals.push('현재 유효한 신청 경로가 확인되지 않음');}
 if(/대구 소재|주관기관.*이전|지역거점 AX/.test(asText([o.title,o.eligibility]))&&visibility==='main'){visibility='review';signals.push('KAIST의 주관기관·지역 요건 확인 필요');}
 if(/기술수요조사|공청회|설문조사|conference sponsorship|travel grant|학회참가비/i.test(text)&&visibility==='main'){visibility='review';signals.push('직접 연구비·핵심 연구기회보다 우선순위 낮음');}
 const amount=String(o.amount||'');const korean=amount.match(/(?:최대|연간|총|상한)?\s*(\d+(?:\.\d+)?)\s*만\s*원/);const usd=amount.match(/(?:US\$|USD\s*|\$)\s*([\d,]+)/i);
 if(type==='grant'&&((korean&&Number(korean[1])<3000)||(usd&&Number(usd[1].replaceAll(',',''))<25000))&&visibility==='main'){visibility='review';signals.push('확인된 연구비 규모가 작아 기본 추천에서 제외');}
 if(type==='gpu_compute'&&usd&&Number(usd[1].replaceAll(',',''))<10000&&/credit|크레딧/i.test(asText([o.title,o.summary,o.amount]))&&visibility==='main'){visibility='review';signals.push('소규모 크레딧 지원으로 기본 추천 우선순위 낮음');}
 if(/Arm Academic Access/i.test(o.title)&&visibility==='main'){visibility='review';signals.push('반도체 IP 설계 도구 접근 프로그램으로 현재 랩의 핵심 연구와 직접 접점 추가 확인 필요');}
 const threshold=type==='grant'?68:60;
 if(score<threshold&&visibility==='main'){visibility='review';signals.push('연구 접점 또는 기회 효용이 기준 미달');}
 if(type==='gpu_compute'&&/하드웨어 기증/i.test(o.title)){signals.push('현물 품목·규모는 선정 후 확인');}
 const explicitReview=o.curation_override==='review'||o.main_feed_eligible===false;
 if(explicitReview&&visibility!=='archive'){visibility='review';signals.unshift('명시적 검토 정책: 기본 추천에서 제외');}
 if(o.curation_override==='include'&&visibility!=='archive'&&o.status!=='monitoring'&&!applicationUnverified&&!explicitReview){if(visibility!=='main')signals.unshift('관리자 우선 검토 대상으로 지정');visibility='main';}
 if(o.curation_override==='exclude')visibility='archive';
 if(visibility==='main')signals.push(type==='internship'||type==='job'?'연구 주제와 맞는 구체 직무·공식 지원 경로 확인':'연구 접점과 지원 효용을 갖춘 현재 검토 대상');
 if(visibility!=='main')score=Math.max(0,score-20);
 const messages:Record<string,string>={
 '학생 인턴·취업 지역 정책: 미국 근무 포지션만 표시':'Career location policy: only US employment and internship positions are displayed.',
 '사용자 제외 정책: 개인기초연구는 추진 대상에서 제외':'Excluded by the lab: individual basic-research grants are outside the target scope.',
 '공식 지원 제한 확인':'An official eligibility restriction has been identified.',
 '접수 종료':'Applications have closed.',
 '현재 접수 여부가 검증되지 않음':'An active application round has not been verified.',
 '현재 유효한 신청 경로가 확인되지 않음':'A current valid application route has not been verified.',
 '명시적 검토 정책: 기본 추천에서 제외':'Explicit review policy: excluded from the default recommendations.',
 '관리자 우선 검토 대상으로 지정':'Explicitly selected for priority review by a manager.',
 'KAIST의 주관기관·지역 요건 확인 필요':'KAIST lead-institution and regional eligibility need confirmation.',
 '직접 연구비·핵심 연구기회보다 우선순위 낮음':'Lower priority than direct research funding and core research opportunities.',
 '확인된 연구비 규모가 작아 기본 추천에서 제외':'The verified funding amount is below the lab’s default recommendation threshold.',
 '소규모 크레딧 지원으로 기본 추천 우선순위 낮음':'Small cloud-credit award; retained for review.',
 '반도체 IP 설계 도구 접근 프로그램으로 현재 랩의 핵심 연구와 직접 접점 추가 확인 필요':'Semiconductor IP design access: a direct connection to current lab research needs further review.',
 '연구 접점 또는 기회 효용이 기준 미달':'Research fit or practical value is below the default recommendation threshold.',
 '현물 품목·규모는 선정 후 확인':'The in-kind hardware and allocation size must be confirmed after selection.',
 '연구 주제와 맞는 구체 직무·공식 지원 경로 확인':'A specific role and official application route match the lab’s research areas.',
 '연구 접점과 지원 효용을 갖춘 현재 검토 대상':'An active opportunity with relevant research connections and practical support.'
 };
 const signals_en=signals.map(x=>messages[x]||'Further review is required.');
 return {visibility,priority_score:score,reason:signals[0],reason_en:signals_en[0],signals,signals_en,policy:'lab-fit-and-value-v2'};
}
export function enrichOpportunity(o:any,papers:any[],students:any[],assignments:any[]){
 const type=opportunityType(o);const related=relatedPapers(o,papers);const candidates=studentCandidates(o,papers,students);const assigned=assignments.find(a=>a.opportunity_id===o.id);const assignment=assigned?{...assigned,research_reasons:candidates.filter((c:any)=>(assigned.student_ids||[]).includes(c.student_id)).flatMap((c:any)=>c.reasons.map((r:string)=>`${c.name}: ${r}`)),research_reasons_en:candidates.filter((c:any)=>(assigned.student_ids||[]).includes(c.student_id)).flatMap((c:any)=>(c.reasons_en||[]).map((r:string)=>`${c.name}: ${r}`))}:undefined;
 const reasons:string[]=[];const reasons_en:string[]=[];const en=o.translations?.en||{};const enTopics=asText(en.topics?.slice(0,3))||domainNames(domains([o.title,o.summary,o.topics]));
 if(related[0])reasons_en.push(`The opportunity’s ${enTopics||'research topics'} connect with methods in “${related[0].title}” (${related[0].year}).`);
 if(related[1]&&related[1].match_score>=40)reasons_en.push(`“${related[1].title}” provides relevant prior work or an experimental baseline to examine.`);
 if(type==='gpu_compute')reasons_en.push(`This opportunity could support model-training and inference experiments. ${o.support_kind==='TPU_quota'?'Check TPU compatibility and any VM or storage costs separately.':'Confirm the actual resource allocation, usage period, and institutional requirements.'}`);
 else if(type==='internship'||type==='job')reasons_en.push(`The official role in ${enTopics||'AI research'} overlaps with lab papers and student research. Degree, location, and work authorization must be checked for each applicant.`);
 else reasons_en.push(`The sponsor’s published objectives and the lab’s public research provide a basis for a research and evaluation plan.`);
 if(related[0])reasons.push(`공고의 ${asText(o.topics?.slice(0,2))||'연구 주제'}와 「${related[0].title}」(${related[0].year})의 방법론을 연결할 수 있습니다.`);
 if(related[1]&&related[1].match_score>=40)reasons.push(`「${related[1].title}」를 관련 선행연구·실험 기준선으로 검토할 수 있습니다.`);
 if(type==='gpu_compute')reasons.push(`모델 학습·추론 실험 자원을 확보하는 기회입니다. ${o.support_kind==='TPU_quota'?'TPU 호환성과 VM·저장소 부대 비용을 별도 확인해야 합니다.':'실제 배정 자원·사용 기간·기관 요건을 확인해야 합니다.'}`);
 else if(type==='internship'||type==='job')reasons.push(`공식 직무의 ${asText(o.topics?.slice(0,3))||'AI 연구'} 분야가 연구실의 논문·학생 연구와 겹칩니다. 학위·근무지·취업허가는 학생별 확인이 필요합니다.`);
 else reasons.push(`${o.sponsor} 공고의 지원 목적과 공개 연구방향을 바탕으로 연구목표·평가계획을 구성할 수 있습니다.`);
 if(!reasons.length)reasons.push('공식 공고의 연구주제와 연구실의 공개 논문 사이의 접점을 추가 검토합니다.');
 // Preserve the collector's reviewed bilingual explanation; broad paper keywords
 // are only a fallback and can otherwise obscure the specific RFP connection.
 const reviewedKo=o.fit_reasons?.ko,reviewedEn=o.fit_reasons?.en;
 const validReasons=(value:any):value is string[]=>Array.isArray(value)&&value.length>0&&value.every((item:any)=>typeof item==='string'&&item.trim().length>0);
 const hasReviewedReasons=validReasons(reviewedKo)&&validReasons(reviewedEn);
 const displayKo=(hasReviewedReasons?reviewedKo:reasons).slice(0,4);
 const displayEn=(hasReviewedReasons?reviewedEn:reasons_en).slice(0,4);
 const enhanced={...o,opportunity_type:type,related_papers:related,student_candidates:candidates,assignment,match_reasons:displayKo,public_match_reasons:displayKo,translations:{...o.translations,ko:{...o.translations?.ko,match_reasons:displayKo},en:{...en,match_reasons:displayEn}}};
 return {...enhanced,curation:curate(enhanced)};
}
