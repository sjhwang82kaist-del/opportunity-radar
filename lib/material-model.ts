export function safeMaterialUrl(value:string){
 try{const u=new URL(value);const h=u.hostname.toLowerCase();return u.protocol==='https:'&&!u.username&&!u.password&&h.includes('.')&&!/^[\d.]+$/.test(h)&&!h.includes(':')&&!/(^|\.)(localhost|local|internal|test)$/.test(h)&&!/(gov-dooray\.com|mail\.google\.com)$/.test(h)&&h!=='metadata.google.internal';}catch{return false;}
}
export function cleanText(html:string){return html.replace(/<(script|style|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();}
const attachmentExtension=/\.(pdf|docx?|hwp[x]?|xlsx?|pptx?|zip)(?:[?#]|$)/i;
export function materialResponseIssue(requestedUrl:string,responseUrl:string,contentType:string,body:Uint8Array){
 if(!body.byteLength)return '빈 응답: 자료 본문이 없습니다.';
 const preview=new TextDecoder().decode(body.subarray(0,65536));
 const html=/html/i.test(contentType)||/^\s*(?:<!doctype\s+html|<html\b|<head\b|<body\b)/i.test(preview);
 if(!html)return null;
 if(attachmentExtension.test(requestedUrl)||attachmentExtension.test(responseUrl))return '첨부 파일 주소에서 문서 대신 HTML 페이지가 반환되었습니다.';
 // Inspect page-level headings, not navigation links or explanatory prose.
 const headings=[...preview.matchAll(/<(title|h1)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m=>cleanText(m[2]));
 const error=/^(?:(?:error\s*)?(?:404|403|401)\b|page\s+not\s+found\b|not\s+found\b|(?:the\s+)?(?:requested\s+)?page\s+(?:was\s+not|could\s+not\s+be)\s+found\b|access\s+denied\b|forbidden\b|unauthori[sz]ed\b|페이지를?\s*찾을\s*수\s*없|접근\s*(?:거부|권한이\s*없))/i;
 if(headings.some(h=>h.split(/\s*[|]\s*|\s+[-–—:]\s+/).some(part=>error.test(part))))return '공식 서버가 오류·접근 제한 페이지를 반환했습니다.';
 const login=/^(?:sign[ -]?in|log[ -]?in|login|로그인)(?:\s*(?:[|:–—-]|$)|\s+(?:to|with|required|page|portal)\b)/i;
 if(headings.some(h=>login.test(h)))return '로그인이 필요한 페이지: 자료 본문을 확인하지 못했습니다.';
 return null;
}
export function prioritizeMaterialLinks(candidates:any[],preferredUrls:string[]=[]){
 const score=(c:any)=>{
  const title=String(c.title||c.label||'');const url=String(c.url||'');const text=title+' '+url;let value=preferredUrls.includes(url)?80:0;
  if(/application[_ -]*example|proposal[_ -]*example|제안서\s*예시/i.test(text))value+=60;
  if(/application[_ -]*form|proposal[_ -]*template|신청서|제안서\s*양식/i.test(text))value+=45;
  if(c.kind==='official_form'||c.kind==='application_example')value+=25;
  if(/\benglish\b|(?:\/|[-_.])en(?:[-_.\/]|$)/i.test(text))value+=20;
  if(attachmentExtension.test(url))value+=10;
  if(/portugu[eê]s|portuguese|espa[nñ]ol|spanish|fran[cç]ais|french|deutsch|german/i.test(title)||/\/(?:br|pt|pt-br|es|fr|de)\//i.test(url))value-=45;
  return value;
 };
 return candidates.filter((c,i,a)=>c?.url&&a.findIndex(x=>x?.url===c.url)===i).map((c,i)=>({c,i,score:score(c)})).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.c);
}
export function extractMaterialLinks(html:string,base:string){const out:any[]=[];for(const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){let url;try{url=new URL(m[1].replaceAll('&amp;','&'),base).toString();}catch{continue;}const title=cleanText(m[2]);if(safeMaterialUrl(url)&&(attachmentExtension.test(url)||/신청서|양식|제안서|공고문|신청요강|application form|application example|proposal template|guideline|request for proposal/i.test(title)))out.push({title:title||new URL(url).pathname.split('/').pop(),url,kind:/양식|신청서|template|application form/i.test(title)?'official_form':'official_attachment',status:'link_found'});if(out.length>=32)break;}return out;}
