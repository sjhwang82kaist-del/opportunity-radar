// Read ephemeral service access from hidden stdin. Never persist or print it.
import fs from 'node:fs';
const input=await new Promise((resolve,reject)=>{let value='';const tty=process.stdin.isTTY;const finish=(error)=>{process.stdin.removeAllListeners('data');if(tty)process.stdin.setRawMode(false);process.stdin.pause();error?reject(error):resolve(value);};if(tty){process.stdin.setRawMode(true);process.stderr.write('Ready for service JSON on stdin (input is hidden).\n');}process.stdin.setEncoding('utf8');process.stdin.on('data',chunk=>{value+=chunk;if(value.includes('\u0003'))finish(new Error('Cancelled'));else if(value.length>1000000)finish(new Error('Input too large'));else if(/[\r\n]/.test(value))finish();});process.stdin.once('end',()=>finish());process.stdin.resume();});
try{
 const {token,url,mode='check',args={}}=JSON.parse(input);
 const target=new URL(url);
 if(target.protocol!=='https:'||!target.hostname.endsWith('.chatgpt.site'))throw new Error('Expected the selected private Site');
 const headers={'OAI-Sites-Authorization':`Bearer ${token}`,'Content-Type':'application/json'};
 async function request(path,body){let response;for(let attempt=0;attempt<3;attempt++){try{response=await fetch(new URL(path,target),{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(30000)});break;}catch(error){if(attempt===2)throw new Error('Service network error: '+(error.cause?.code||error.message));await new Promise(resolve=>setTimeout(resolve,500));}}const text=await response.text();if(!response.ok)throw new Error(`Site request ${path}: HTTP ${response.status}: ${text.slice(0,250)}`);try{return JSON.parse(text);}catch{return text;}}
 if(mode==='initial-research'){
  if(args.monitor)await request('/api/agent',{action:'configure_monitor',args:args.monitor});
  const seed=JSON.parse(fs.readFileSync(new URL('../lib/seed.json',import.meta.url),'utf8'));
  const body={run_id:'initial-official-research-2026-12-02',opportunities:seed.opportunities,sources:seed.sources,summary:'국내·해외 공식 공고 최초 조사: 18개 공고/프로그램과 51개 공식 소스 등록',status:'partial',source_errors:seed.sources.filter(s=>['blocked','manual'].includes(s.status)).map(s=>({source_id:s.id,status:s.status,note:s.notes}))};
  const result=await request('/api/agent',{action:'ingest_research_batch',args:body});
  const duplicate=await request('/api/agent',{action:'ingest_research_batch',args:body});
  if(!duplicate.duplicate)throw new Error('Idempotent retry failed');
  const s=await request('/api/state');
  if(s.opportunities.length!==18||s.sources.length!==51||s.proposals.length<2)throw new Error('Readback counts mismatch');
  const o=s.opportunities.find(o=>o.id==='kr-nrf-2027-core-c');
  await request(`/api/opportunities/${o.id}`,{workflow:'review'});
  const saved=await request('/api/state');if(saved.opportunities.find(x=>x.id===o.id).workflow!=='review')throw new Error('Workflow persistence failed');
  await request(`/api/opportunities/${o.id}`,{workflow:o.workflow});
  const agentState=await request('/api/agent',{action:'get_radar_state',args:{}});if(agentState.opportunities.length!==18)throw new Error('Service agent tools unavailable');
  const guide=await request('/api/agent-guide');if(!guide.includes('정부지원금'))throw new Error('Agent instructions unavailable');
  for(const format of ['csv','ics']){const exported=await request(`/api/export?format=${format}`);if(typeof exported!=='string'||!exported.length)throw new Error('Export failed');}
  console.log(JSON.stringify({ok:true,opportunities:s.opportunities.length,sources:s.sources.length,proposals:s.proposals.length,run:result.run?.id,idempotency:true,persistence:true,service_agent_tools:true,exports:true,agent_guide:true}));
 }else if(mode==='action'){
  const result=await request('/api/agent',args);console.log(JSON.stringify(result));
 }else{
  const s=await request('/api/state');console.log(JSON.stringify({opportunities:s.opportunities.length,sources:s.sources.length,proposals:s.proposals.length,settings:s.settings,runs:s.runs.map(r=>({id:r.id,status:r.status}))}));
 }
}catch(error){console.error(error.message);process.exitCode=1;}
