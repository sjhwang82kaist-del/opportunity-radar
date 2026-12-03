export function isExpired(o:any, at=new Date()) {
 if(!o.deadline)return false;
 if(/^\d{4}-\d{2}-\d{2}$/.test(o.deadline)){
  // A date-only notice does not disclose an exact closing instant.
  const zone=o.deadline_timezone||"Asia/Seoul";
  let localDate:string;
  try{localDate=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).format(at);}
  catch{
   // Undisclosed/non-IANA zones remain undisclosed in the record. Use the
   // Korean workspace calendar conservatively so an unknown zone cannot
   // keep a date-only application open indefinitely.
   localDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(at);
  }
  return localDate>o.deadline;
 }
 return Number.isFinite(Date.parse(o.deadline))&&Date.parse(o.deadline)<at.getTime();
}
