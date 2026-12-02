import {isOwnerRequest,ownerRequired} from '../../../lib/request-access';
import {processExternalPreparations} from '../../../lib/external-ai';
export async function GET(r:Request){if(!isOwnerRequest(r))return ownerRequired();try{return Response.json(await processExternalPreparations(new URL(r.url).searchParams.get('opportunity_id')||undefined),{headers:{'Cache-Control':'no-store','Vary':'Cookie, Authorization'}});}catch{return Response.json({error:'External preparation status could not be loaded.'},{status:503,headers:{'Cache-Control':'no-store'}});}}
