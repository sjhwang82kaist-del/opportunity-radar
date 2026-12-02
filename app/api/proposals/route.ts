import {isOwnerRequest,ownerRequired} from "../../../lib/request-access";
import { createProposal } from "../../../lib/radar";
export async function POST(r:Request){if(!isOwnerRequest(r))return ownerRequired();try{const b:any=await r.json();return Response.json(await createProposal(b.opportunity_id));}catch(e:any){return Response.json({error:e.message},{status:400});}}
