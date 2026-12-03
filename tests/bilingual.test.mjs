import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hasBilingualNotice,publicTranslations} from '../lib/opportunity-i18n.ts';
import {enrichOpportunity} from '../lib/intelligence-model.ts';
import {publicState} from '../lib/radar-access.ts';
import {localizeOpportunity} from '../lib/ui-i18n.ts';
test('every existing notice provides complete Korean and English facts',()=>{
 const seed=JSON.parse(readFileSync(new URL('../lib/seed.json',import.meta.url)));
 for(const o of seed.opportunities)assert.equal(hasBilingualNotice(o),true,o.id);
});
test('English matching explains public research evidence without changing eligibility or dates',()=>{
 const o={id:'call',title:'Efficient LLM inference',summary:'Speculative decoding',topics:['LLM','inference'],status:'open',deadline:'2027-01-01',eligibility_status:'verify',relevance_score:90,translations:{ko:{summary:'추론 효율 연구'},en:{topics:['LLM inference']}}};
 const p={id:'paper',title:'Efficient LLM inference',year:2026,student_ids:[]};
 const result=enrichOpportunity(o,[p],[],[]);
 assert.ok(result.translations.en.match_reasons.some(x=>x.includes(p.title)));
 assert.ok(result.translations.en.match_reasons.every(x=>!/[가-힣]/.test(x)));
 assert.equal(result.deadline,o.deadline);assert.equal(result.eligibility_status,'verify');
});
test('translation objects cannot expose private records through unknown keys',()=>{
 const result=publicTranslations({en:{title:'Official call',summary:'Public summary',mail_items:['PRIVATE_EMAIL'],private_note:'INTERNAL_SECRET',requirements:['Required document']},ko:{title:'공고'},fr:{title:'PRIVATE_OTHER'}});
 assert.deepEqual(Object.keys(result),['ko','en']);assert.equal(JSON.stringify(result).includes('PRIVATE'),false);assert.equal(JSON.stringify(result).includes('INTERNAL_SECRET'),false);
});
test('switching language preserves the same notice identity, eligibility status, and deadline',()=>{
 const o={id:'call',title:'공고',deadline:'2027-01-01T09:00:00+09:00',country:'대한민국',category:'국가과제',status:'open',eligibility_status:'verify',translations:{ko:{title:'공고',summary:'공식 요약'},en:{title:'Official call',summary:'Official summary'}}};
 const en=localizeOpportunity(o,'en');assert.equal(en.title,'Official call');assert.equal(en.summary,'Official summary');
 for(const key of ['id','deadline','country','category','status','eligibility_status'])assert.equal(en[key],o[key],key);
 assert.equal(o.title,'공고');
});
test('public translated next actions are sanitized and cannot carry internal notes',()=>{
 const s=publicState({opportunities:[{id:'call',title:'Official call',status:'open',deadline:'2027-12-31',call_verification:{kind:'dated_call',verified:true,source_url:'https://example.org/call',checked_at:'2026-12-03',application_deadline:'2027-12-31'},translations:{en:{title:'Official call',summary:'Public facts',next_action:'PRIVATE_STRATEGY',private_note:'INTERNAL_SECRET'}}}],sources:[],profile:{topics:[]},settings:{}});
 assert.equal(JSON.stringify(s).includes('PRIVATE_STRATEGY'),false);assert.equal(JSON.stringify(s).includes('INTERNAL_SECRET'),false);
 assert.match(s.opportunities[0].translations.en.next_action,/official notice/);
});
