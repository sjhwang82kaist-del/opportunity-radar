import {isOwnerRequest,ownerRequired} from "../../../lib/request-access";
import { digest } from "../../../lib/radar";
export async function GET(r:Request){if(!isOwnerRequest(r))return ownerRequired();return Response.json(await digest(),{headers:{"Cache-Control":"no-store","Vary":"Cookie, Authorization"}});}
