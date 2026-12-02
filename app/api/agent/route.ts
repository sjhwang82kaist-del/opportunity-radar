import {isOwnerRequest,ownerRequired} from "../../../lib/request-access";
import { callAgentTool } from "../../../lib/agent-tools";
export async function POST(r:Request){if(!isOwnerRequest(r))return ownerRequired();try{const b:any=await r.json();return Response.json(await callAgentTool(b.action,b.args));}catch(e:any){return Response.json({error:e.message},{status:400});}}
