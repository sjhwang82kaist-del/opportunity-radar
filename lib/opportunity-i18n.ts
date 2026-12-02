// Only public notice facts may be carried into a public translation.
export const translatedOpportunityFields = [
 "title","summary","sponsor","topics","eligibility","amount","duration","requirements",
 "next_action","deadline_note","government_funding","private_contribution","consortium",
 "pi_restrictions","location","degree_requirements","work_authorization","career_level","match_reasons"
];
export function publicTranslations(value:any){
 const result:any={};
 for(const lang of ['ko','en']){
  const row=value?.[lang];if(!row||typeof row!=='object')continue;
  result[lang]=Object.fromEntries(translatedOpportunityFields.filter(k=>typeof row[k]==='string'||Array.isArray(row[k])&&row[k].every((x:any)=>typeof x==='string')).map(k=>[k,row[k]]));
 }
 return result;
}
export function hasBilingualNotice(o:any){
 return ['ko','en'].every(lang=>{
  const row=o.translations?.[lang];
  return row&&['title','summary','eligibility','amount','next_action'].every(k=>typeof row[k]==='string'&&row[k].trim())&&Array.isArray(row.requirements)&&row.requirements.every((x:any)=>typeof x==='string');
 });
}
