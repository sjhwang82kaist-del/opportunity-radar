import test from 'node:test';
import assert from 'node:assert/strict';
import {encryptProviderKey,decryptProviderKey,validateProviderKey,validateExternalModel,providerPublicStatus,preparationResponsePayload,parsePreparationResponse} from '../lib/external-ai-model.ts';

test('provider key encryption is randomized, authenticated, reversible, and status never echoes credentials',async()=>{
 const master=Buffer.alloc(32,7).toString('base64');const key='sk-test-'+ 'a'.repeat(40);
 const encrypted=await encryptProviderKey(key,master);const second=await encryptProviderKey(key,master);
 assert.notEqual(encrypted.iv,second.iv);assert.notEqual(encrypted.ciphertext,second.ciphertext);assert.equal(await decryptProviderKey(encrypted,master),key);
 await assert.rejects(()=>decryptProviderKey({...encrypted,ciphertext:encrypted.ciphertext.slice(0,-4)+'AAAA'},master));
 await assert.rejects(()=>decryptProviderKey(encrypted,Buffer.alloc(32,8).toString('base64')));
 await assert.rejects(()=>encryptProviderKey(key,'bad'));
 const status=JSON.stringify(providerPublicStatus({encrypted_key:encrypted,key_suffix:'aaaa',status:'connected',model:'gpt-6.2-astra'},true));
 assert.ok(!status.includes(key));assert.ok(!status.includes(encrypted.ciphertext));assert.ok(!status.includes(encrypted.iv));assert.ok(!status.includes('encrypted_key'));assert.ok(status.includes('••••aaaa'));
});

test('fixed-provider inputs and payload limit context to selected research evidence',()=>{
 assert.throws(()=>validateProviderKey('https://evil.test'));assert.throws(()=>validateProviderKey('sk-'+ 'a'.repeat(30)+'\nsecret'));
 assert.throws(()=>validateExternalModel('../responses'));assert.throws(()=>validateExternalModel('https://evil.test'));
 const payload=preparationResponsePayload('gpt-6.2-astra',{id:'o',title:'Call',official_url:'https://funder.example/call',mail_items:['PRIVATE_MAIL'],settings:{api_key:'SECRET'}},{format:{status:'not_found'},materials:[],related_papers:[],student_candidates:[],mail_items:['PRIVATE_MAIL'],encrypted_key:'SECRET'});
 assert.equal(payload.background,true);assert.equal(payload.tools[0].type,'web_search');assert.equal(payload.text.format.strict,true);
 assert.ok(!JSON.stringify(payload).includes('PRIVATE_MAIL'));assert.ok(!JSON.stringify(payload).includes('SECRET'));
 assert.deepEqual(payload.tools[0].filters.allowed_domains,['funder.example']);
});

function response(source,offeredSource=source){return {status:'completed',output:[{type:'web_search_call',action:{sources:[{url:source}]}},{type:'message',content:[{type:'output_text',text:JSON.stringify({summary_ko:'요약',summary_en:'Summary',markdown:'# Proposal\nSubstantive draft.',format:{verified:true,source_url:offeredSource,sections:[{title:'Research plan',requirements:'Describe the research.'}]},blockers:[]})}]}]};}

test('only actual official search sources can establish a new verified format',()=>{
 const opportunity={id:'o',official_url:'https://funder.example/call'};const prep={format:{status:'not_found',source_url:opportunity.official_url}};
 assert.equal(parsePreparationResponse(response('https://funder.example/form'),opportunity,prep).format.status,'verified');
 assert.equal(parsePreparationResponse(response('https://evil.test/form'),opportunity,prep).format.status,'needs_review');
 assert.equal(parsePreparationResponse(response('https://funder.example/form','https://funder.example/invented'),opportunity,prep).format.status,'needs_review');
 assert.equal(parsePreparationResponse(response('https://funder.example.evil.test/form'),opportunity,prep).format.status,'needs_review');
 assert.throws(()=>parsePreparationResponse({output:[]},opportunity,prep));
 const prior={format:{status:'verified',source_url:'https://funder.example/form',sections:[{title:'Verified question',requirements:'Known requirement'}]}};
 assert.deepEqual(parsePreparationResponse(response('https://evil.test/form'),opportunity,prior).format,prior.format);
});
