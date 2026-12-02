import {isOwnerRequest,ownerRequired} from '../../../lib/request-access';
import {requestPreparation} from '../../../lib/intelligence';
export async function POST(r:Request){if(!isOwnerRequest(r))return ownerRequired();try{const body:any=await r.json();if(typeof body.opportunity_id!=='string')throw new Error('공고 ID 필요');return Response.json(await requestPreparation(body.opportunity_id,body.force===true),{headers:{'Cache-Control':'no-store'}});}catch(e:any){return Response.json({error:e.message},{status:400,headers:{'Cache-Control':'no-store'}});}}
