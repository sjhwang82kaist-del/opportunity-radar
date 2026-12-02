import {env} from 'cloudflare:workers';
import {isOwnerHeaders} from './radar-access';
export {ownerRequired,visibleState,publicState} from './radar-access';
// Sites verifies these identity headers. The allowlist belongs in runtime secrets.
export function isOwnerRequest(request:Request){
 const allowed=String((env as any).MANAGER_EMAILS||'').split(/[\s,;]+/);
 return isOwnerHeaders(request.headers,allowed);
}
