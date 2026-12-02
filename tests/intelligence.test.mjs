import {test} from 'node:test';
import assert from 'node:assert/strict';
import {curate,enrichOpportunity,relatedPapers,studentCandidates} from '../lib/intelligence-model.ts';
import {safeMaterialUrl,extractMaterialLinks,materialResponseIssue,prioritizeMaterialLinks} from '../lib/material-model.ts';
const base={location:'Seattle, WA, United States',id:'grant',title:'Efficient LLM inference research',summary:'Sparse speculative decoding and distributed inference',topics:['LLM','inference'],category:'기업 산학',status:'open',eligibility_status:'verify',relevance_score:90,amount:'기관별 검토'};
test('personal basic-research tracks stay out of the main recommendations',()=>{assert.equal(curate({...base,title:'2027 개인기초연구 핵심연구 유형C'}).visibility,'archive');});
test('low-value grants and small credits go to review, not the default list',()=>{assert.equal(curate({...base,amount:'USD 1,000'}).visibility,'review');assert.equal(curate({...base,opportunity_type:'gpu_compute',title:'Cloud Credit for Research',amount:'$1,000',summary:'cloud credits'}).visibility,'review');});
test('compute support and student jobs are not judged using research-cash thresholds',()=>{assert.equal(curate({...base,opportunity_type:'gpu_compute',amount:'GPU node-hours, allocated by proposal'}).visibility,'main');assert.equal(curate({...base,opportunity_type:'internship',amount:'월 200만원 인턴 급여'}).visibility,'main');});
test('closed, monitoring, restricted and poor-fit calls cannot crowd the main list',()=>{assert.equal(curate({...base,status:'closed'}).visibility,'archive');assert.equal(curate({...base,status:'monitoring'}).visibility,'review');assert.equal(curate({...base,eligibility_status:'ineligible'}).visibility,'archive');assert.equal(curate({...base,relevance_score:20}).visibility,'review');});
test('include overrides cannot bypass application verification, closed rounds, eligibility restrictions or personal-basic policy',()=>{
 for(const [change,visibility] of [[{status:'monitoring'},'review'],[{status:'closed'},'archive'],[{eligibility_status:'ineligible'},'archive'],[{current_application_verified:false},'review'],[{application_verification:{current_application_verified:false}},'review'],[{title:'2027 개인기초연구 핵심연구 유형C'},'archive']])assert.equal(curate({...base,...change,curation_override:'include'}).visibility,visibility,JSON.stringify(change));
 assert.equal(curate({...base,relevance_score:20,curation_override:'include',application_verification:{current_application_verified:true}}).visibility,'main');
});
test('explicit review and main-feed exclusions remain outside the default feed',()=>{
 for(const change of [{curation_override:'review'},{main_feed_eligible:false},{main_feed_eligible:false,curation_override:'include'}]){const result=curate({...base,...change});assert.equal(result.visibility,'review');assert.match(result.reason_en,/Explicit review policy/);}
 assert.equal(curate({...base,status:'closed',curation_override:'review'}).visibility,'archive');
});
const paper={id:'paper-1',title:'Speculative sparse LLM inference',topics:['Efficient AI'],student_ids:['student-verified'],year:2026,authors:['Verified Student'],url:'https://www.mlai-kaist.com/publication'};
test('reviewed bilingual RFP fit survives enrichment and public display despite broad paper keywords',()=>{
 const fit={ko:['에이전트 메모리 논문의 문맥 격리 기법을 해당 RFP에서 검증합니다.','한국 기관의 계약 및 IP 조건 확인이 필요합니다.'],en:['Evaluate context isolation from the agent-memory paper against this RFP.','Confirm contracting and IP conditions for a Korean institution.']};
 const result=enrichOpportunity({...base,fit_reasons:fit},[paper],[],[]);
 assert.deepEqual(result.match_reasons,fit.ko);assert.deepEqual(result.public_match_reasons,fit.ko);assert.deepEqual(result.translations.ko.match_reasons,fit.ko);assert.deepEqual(result.translations.en.match_reasons,fit.en);
 assert.equal(result.related_papers[0].id,paper.id);assert.equal(result.curation.visibility,'main');
});
test('incomplete or malformed fit translations use coherent generated explanations in both languages',()=>{
 const fallback=enrichOpportunity(base,[paper],[],[]);
 for(const fit_reasons of [{ko:['한국어만 있음']},{ko:['검증된 설명'],en:[null]},{ko:[],en:['English only']},{ko:'not an array',en:['English']}]){
  const result=enrichOpportunity({...base,fit_reasons},[paper],[],[]);assert.deepEqual(result.match_reasons,fallback.match_reasons);assert.deepEqual(result.translations.en.match_reasons,fallback.translations.en.match_reasons);
 }
});
test('paper and student links follow verified author IDs instead of matching same names',()=>{const papers=relatedPapers(base,[paper]);assert.equal(papers[0].id,'paper-1');const students=[{id:'student-verified',name:'Same Name',status:'current',assignment_eligible:true,program:'PhD',research_topics:['Efficient inference']},{id:'different-same-name',name:'Same Name',status:'current',assignment_eligible:false,program:'MS',research_topics:['Efficient inference']},{id:'alumni',name:'Other',status:'alumni',assignment_eligible:true,research_topics:['Efficient inference']}];const candidates=studentCandidates(base,[paper],students);assert.deepEqual(candidates.map(x=>x.student_id),['student-verified']);assert.equal(candidates[0].availability,'unverified');});
test('a broad BS/MS research internship can recommend a verified master’s author without selecting PhD students',()=>{
 const o={...base,title:'Student Researcher BS/MS',opportunity_type:'internship',summary:'Multimodal projects',topics:['multimodal']};
 const p={id:'multimodal-paper',title:'LLM contextual integrity',year:2026,topics:['LLMs'],student_ids:['masters','doctoral']};
 const students=[{id:'masters',name:'Masters',status:'current',assignment_eligible:true,program:'MS',research_topics:['LLMs']},{id:'doctoral',name:'Doctoral',status:'current',assignment_eligible:true,program:'PhD',research_topics:['LLMs']}];
 const candidates=studentCandidates(o,[p],students);assert.deepEqual(candidates.map(c=>c.student_id),['masters']);assert.deepEqual(candidates[0].paper_ids,[p.id]);assert.equal(candidates[0].availability,'unverified');
});
test('a BS-only allowlist excludes MS, PhD and interns whose degree is unknown despite matching research',()=>{
 const students=[['bachelors','Bachelor’s'],['bs','B.S.'],['masters','M.S.'],['doctoral','Ph.D.'],['intern','Intern'],['unknown','Unknown']].map(([id,program])=>({id,name:id,program,role:'Undergraduate research intern',status:'current',assignment_eligible:true,research_topics:['Efficient inference']}));
 const p={...paper,student_ids:students.map(s=>s.id)};const o={...base,opportunity_type:'internship',allowed_student_programs:['학부생'],excluded_student_programs:['MS','PhD']};
 assert.deepEqual(studentCandidates(o,[p],students).map(s=>s.student_id),['bachelors','bs']);
});
test('normalized degree exclusions take precedence over allowlists and unknown program labels do not grant eligibility',()=>{
 const students=[['bachelors','BS'],['masters','석사과정'],['doctoral','Ph.D.'],['intern','Intern']].map(([id,program])=>({id,name:id,program,status:'current',assignment_eligible:true,research_topics:['Efficient inference']}));
 const p={...paper,student_ids:students.map(s=>s.id)};
 assert.deepEqual(studentCandidates({...base,allowed_student_programs:['Bachelor’s','M.S.','doctoral'],excluded_student_programs:['석사','PhD']},[p],students).map(s=>s.student_id),['bachelors']);
 assert.deepEqual(studentCandidates({...base,allowed_student_programs:['Intern']},[p],students),[]);
 assert.deepEqual(studentCandidates({...base,allowed_student_programs:['not a degree','MS']},[p],students).map(s=>s.student_id),['masters']);
});
test('material fetch allows public HTTPS sources and denies private hosts and mailbox URLs',()=>{assert.equal(safeMaterialUrl('https://www.nipa.kr/a.pdf'),true);for(const url of ['http://www.nipa.kr/a.pdf','https://127.0.0.1/a','https://localhost/a','https://service.internal/a','https://user:password@example.com/a','https://kaist.gov-dooray.com/mail/all'])assert.equal(safeMaterialUrl(url),false,url);});
test('only actual document/form links are collected from the official page',()=>{const links=extractMaterialLinks('<a href="/files/proposal.docx">제안서 양식</a><a href="javascript:bad()">양식</a><a href="https://127.0.0.1/file.pdf">비공개</a><a href="/news">뉴스</a>','https://example.org/call');assert.equal(links.length,1);assert.equal(links[0].url,'https://example.org/files/proposal.docx');assert.equal(links[0].kind,'official_form');});
const bytes=text=>new TextEncoder().encode(text);
test('HTTP 200 HTML and empty bodies cannot masquerade as collected attachments',()=>{
 const errorPage=bytes('<!doctype html><title>Page not found | Oracle</title><h1>Page not found</h1>');
 assert.ok(materialResponseIssue('https://www.oracle.com/old-application.docx','https://www.oracle.com/error','text/html',errorPage));
 assert.ok(materialResponseIssue('https://example.org/application.pdf','https://example.org/application.pdf','application/octet-stream',errorPage));
 assert.ok(materialResponseIssue('https://example.org/application.pdf','https://example.org/application.pdf','application/pdf',new Uint8Array()));
 assert.equal(materialResponseIssue('https://example.org/application.pdf','https://example.org/application.pdf','application/pdf',bytes('%PDF-1.7\nreal document')),null);
});
test('notice errors and login gates fail while ordinary sign-in navigation is allowed',()=>{
 const url='https://example.org/research-award';
 for(const heading of ['Page not found | Oracle','Oracle | Page not found','404 Not Found','The requested page could not be found','Access Denied','Sign in | Oracle','Login to continue'])assert.ok(materialResponseIssue(url,url,'text/html',bytes(`<html><title>${heading}</title></html>`)),heading);
 assert.ok(materialResponseIssue(url,url,'text/html',bytes('<title>Oracle</title><h1>403 Forbidden</h1>')));
 assert.equal(materialResponseIssue(url,url,'text/html',bytes('<title>Research project application</title><h1>Research awards</h1><nav><a href="/login">Sign in</a></nav><p>Application requirements and project details.</p>')),null);
});
test('verified format references and English application examples are fetched before translated downloads',()=>{
 const english={url:'https://example.org/research-application-example.pdf',title:'Application example (English)'};
 const portuguese={url:'https://example.org/br/application.pdf',title:'Application form Português'};
 const format={url:'https://example.org/verified-form',title:'Verified form'};
 const links=prioritizeMaterialLinks([portuguese,{url:'https://example.org/general.pdf',title:'General brochure'},english,format,{...english,title:'Duplicate'}],[format.url]);
 assert.equal(links.length,4);assert.deepEqual(links.slice(0,2).map(x=>x.url),[english.url,format.url]);
 assert.ok(links.findIndex(x=>x.url===english.url)<links.findIndex(x=>x.url===portuguese.url));
});
