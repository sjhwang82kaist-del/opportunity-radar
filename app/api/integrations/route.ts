import {isOwnerRequest,ownerRequired} from '../../../lib/request-access';
import {externalAIStatus,configureExternalAI,ExternalAIError} from '../../../lib/external-ai';
const headers={'Cache-Control':'no-store','Vary':'Cookie, Authorization'};
export async function GET(r:Request){if(!isOwnerRequest(r))return ownerRequired();try{return Response.json(await externalAIStatus(),{headers});}catch{return Response.json({error:'Connection status could not be loaded.'},{status:503,headers});}}
export async function POST(r:Request){if(!isOwnerRequest(r))return ownerRequired();try{const body:any=await r.json();return Response.json(await configureExternalAI(body),{headers});}catch(error){return Response.json({error:error instanceof ExternalAIError?error.message:'The connection could not be updated. Check the key and server encryption configuration.',code:error instanceof ExternalAIError?error.code:'integration_failed'},{status:error instanceof ExternalAIError?error.status:400,headers});}}
