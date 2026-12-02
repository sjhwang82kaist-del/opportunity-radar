import { state } from "../../../lib/radar";
import {isOwnerRequest,visibleState} from "../../../lib/request-access";
export const dynamic="force-dynamic";
export async function GET(r:Request){try{return Response.json(visibleState(await state(),isOwnerRequest(r)),{headers:{"Cache-Control":"no-store","Vary":"Cookie, Authorization"}});}catch(e:any){return Response.json({error:"데이터를 불러오지 못했습니다."},{status:503});}}
