import {test} from 'node:test';
import assert from 'node:assert/strict';
import {careerLocationAllowed,scopeCareerWorkspace} from '../lib/career-policy.ts';
import {curate,studentCandidates} from '../lib/intelligence-model.ts';
import {preparationBlocker} from '../lib/radar-model.ts';
import {visibleState} from '../lib/radar-access.ts';
const role={id:'role',opportunity_type:'internship',status:'open',deadline:'2027-12-31',call_verification:{kind:'dated_call',verified:true,source_url:'https://example.org/call',checked_at:'2026-12-03',application_deadline:'2027-12-31'},relevance_score:98,summary:'AI research',title:'AI research intern',topics:['LLM'],category:'인턴',amount:'Paid',eligibility_status:'verify',application_verification:{current_application_verified:true}};
test('US internship positions survive while Israel, Luxembourg, UK and Korean positions are excluded even with include overrides',()=>{
 assert.equal(careerLocationAllowed({...role,location:'Seattle, WA, United States'}),true);
 for(const location of ['Haifa, Israel','Luxembourg','Cambridge, UK','성남, 대한민국']){const o={...role,location,curation_override:'include'};assert.equal(careerLocationAllowed(o),false);assert.equal(curate(o).visibility,'archive');assert.ok(preparationBlocker(o));assert.deepEqual(studentCandidates(o,[],[]),[]);}
});
test('US company identity, dollar compensation and a US reference in the description cannot establish a US work location',()=>{
 for(const change of [{sponsor:'Amazon',amount:'USD 100000'},{summary:'Collaborate with our United States headquarters'},{country:'Global',location:'Remote'},{country:'US',location:'Haifa, Israel'},{work_country_codes:['IL'],location:'US headquarters / Haifa office'}])assert.equal(careerLocationAllowed({...role,...change}),false);
});
test('a documented US option is allowed without granting eligibility or visa sponsorship',()=>{
 const o={...role,opportunity_type:'job',location:'San Francisco or US remote',work_country_codes:['US'],official_work_country_codes:['US','UK','CA'],eligibility_status:'verify'};
 assert.equal(careerLocationAllowed(o),true);assert.equal(curate(o).visibility,'main');assert.equal(preparationBlocker(o),null);assert.equal(o.eligibility_status,'verify');
});
test('the employment policy does not restrict Korean or international research funding and compute',()=>{
 for(const opportunity_type of ['grant','gpu_compute'])for(const country of ['KR','DE','CN','Global'])assert.equal(careerLocationAllowed({...role,opportunity_type,country,location:'Seoul'}),true);
});
test('workspace views remove non-US roles and their working links while retaining research grants and historical input',()=>{
 const us={...role,id:'us',location:'미국'},excluded={...role,id:'eu',location:'Luxembourg'},grant={id:'grant',opportunity_type:'grant',country:'KR'};
 const input={opportunities:[us,excluded,grant],assignments:[{id:'a',opportunity_id:'eu'},{id:'b',opportunity_id:'us'}],preparations:[{opportunity_id:'eu'}],proposals:[{opportunity_id:'eu'},{opportunity_id:'grant'}]};const scoped=scopeCareerWorkspace(input);
 assert.deepEqual(scoped.opportunities.map(o=>o.id),['us','grant']);assert.deepEqual(scoped.assignments.map(a=>a.id),['b']);assert.deepEqual(scoped.preparations,[]);assert.equal(scoped.proposals.length,1);assert.equal(input.opportunities.length,3);
});
test('owner and public projections both enforce the same region scope',()=>{
 const s={opportunities:[{...role,id:'us',work_country_codes:['US'],curation:{visibility:'main'}},{...role,id:'il',location:'Israel',curation:{visibility:'main'}}],sources:[],settings:{},profile:{topics:[]}};
 for(const owner of [true,false]){const scoped=visibleState(s,owner);assert.deepEqual(scoped.opportunities.map(o=>o.id),['us']);assert.equal(careerLocationAllowed(scoped.opportunities[0]),true);}
});
