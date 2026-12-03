import {isExpired} from './opportunity-time.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const ROLLING_VERIFICATION_MAX_AGE_MS = 45 * DAY_MS;
const NON_CALL_KINDS = new Set(['research_channel', 'non_call', 'historical']);
const ACTIVE_STATUSES = new Set(['open', 'rolling', 'upcoming']);

function safeSourceUrl(value:any):boolean {
 if(typeof value !== 'string') return false;
 try {
  const url = new URL(value);
  return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
 } catch { return false; }
}

function validCalendarDate(value:string):boolean {
 const time = Date.parse(value + 'T00:00:00Z');
 return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function validDatedValue(value:any):value is string {
 if(typeof value !== 'string') return false;
 const match = value.match(/^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/);
 return !!match && validCalendarDate(match[1]) && Number.isFinite(Date.parse(value));
}

function checkedTime(value:any):number {
 if(!validDatedValue(value)) return NaN;
 // Date-only research checks use the workspace's Korean calendar day.
 return Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00+09:00' : value);
}

function verifiedDeadlineAllowed(value:any, opportunity:any, at:Date):boolean {
 if(!validDatedValue(value)) return false;
 return !isExpired({...opportunity, deadline:value}, at);
}

function inRequestedCallWindow(value:string):boolean {
 // The requested inventory is December 2026 and announced 2027 rounds.
 const date = value.slice(0, 10);
 return date >= '2026-12-01' && date <= '2027-12-31';
}

/** Publicly verified application rounds only; research channels stay in sources. */
export function actualNoticeAllowed(opportunity:any, now = new Date()):boolean {
 if(!opportunity || typeof opportunity !== 'object' || !Number.isFinite(now.getTime())) return false;
 if(NON_CALL_KINDS.has(opportunity.listing_kind) || NON_CALL_KINDS.has(opportunity.curation?.listing_kind)) return false;
 if(!ACTIVE_STATUSES.has(opportunity.status)) return false;
 for(const record of [opportunity, opportunity.verification, opportunity.application_verification, opportunity.call_verification]) {
  if(record?.current_application_verified === false) return false;
 }

 const verification = opportunity.call_verification;
 if(!verification || verification.verified !== true || !safeSourceUrl(verification.source_url)) return false;
 const checkedAt = checkedTime(verification.checked_at);
 if(!Number.isFinite(checkedAt) || checkedAt > now.getTime()) return false;

 const deadlines = [opportunity.deadline, verification.application_deadline].filter(value => value != null);
 if(deadlines.some(deadline => !verifiedDeadlineAllowed(deadline, opportunity, now))) return false;

 if(verification.kind === 'rolling_application') {
  return now.getTime() - checkedAt <= ROLLING_VERIFICATION_MAX_AGE_MS;
 }
 if(verification.kind !== 'dated_call') return false;

 // A future legacy deadline is insufficient without a dated, verified round.
 if(verification.call_year != null && ![2026, 2027, '2026', '2027'].includes(verification.call_year)) return false;
 if(deadlines.length) return deadlines.every(inRequestedCallWindow);
 return verification.call_year === 2027 || verification.call_year === '2027';
}

/** Scope a response without deleting the private historical records it came from. */
export function scopeActualNotices<T extends Record<string,any>>(workspace:T, now = new Date()):T {
 const opportunities = (Array.isArray(workspace.opportunities) ? workspace.opportunities : []).filter((opportunity:any) => actualNoticeAllowed(opportunity, now));
 const ids = new Set(opportunities.map((opportunity:any) => opportunity.id));
 const scoped:any = {...workspace, opportunities};
 for(const key of ['assignments', 'public_assignments', 'preparations', 'proposals']) {
  if(Array.isArray(workspace[key])) scoped[key] = workspace[key].filter((row:any) => !row.opportunity_id || ids.has(row.opportunity_id));
 }
 return scoped;
}
