import {isOwnerRequest,ownerRequired} from "../../../lib/request-access";
import { updateSettings } from "../../../lib/radar";
export async function POST(r:Request){if(!isOwnerRequest(r))return ownerRequired();try{return Response.json(await updateSettings(await r.json()));}catch(e:any){return Response.json({error:e.message},{status:400});}}
