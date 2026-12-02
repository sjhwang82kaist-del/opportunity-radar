import {isOwnerRequest,ownerRequired} from '../../../lib/request-access';
import {assignStudents} from '../../../lib/intelligence';
export async function POST(r:Request){if(!isOwnerRequest(r))return ownerRequired();try{return Response.json(await assignStudents(await r.json()),{headers:{'Cache-Control':'no-store'}});}catch(e:any){return Response.json({error:e.message},{status:400,headers:{'Cache-Control':'no-store'}});}}
