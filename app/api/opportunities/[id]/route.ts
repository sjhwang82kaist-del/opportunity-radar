import {isOwnerRequest,ownerRequired} from "../../../../lib/request-access";
import { updateOpportunity } from "../../../../lib/radar";
export async function POST(r:Request,c:any){if(!isOwnerRequest(r))return ownerRequired();try{const {id}=await c.params;return Response.json(await updateOpportunity(id,await r.json()));}catch(e:any){return Response.json({error:e.message},{status:400});}}
