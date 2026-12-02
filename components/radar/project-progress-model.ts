export type ProjectWorkflow = 'new' | 'saved' | 'review' | 'draft' | 'ignored';
export type ProjectStepState = 'pending' | 'active' | 'complete' | 'blocked';

export interface ProjectProposalEvidence {
  id?: string;
  opportunity_id?: string;
  kind?: string;
  markdown?: string;
  markdown_en?: string;
  review_status?: string;
  created_at?: string;
}

export interface ProjectPreparationEvidence {
  id?: string;
  opportunity_id?: string;
  status?: string;
  materials?: Array<{ status?: string }>;
  planning_brief_id?: string;
  proposal_id?: string;
  format?: { status?: string };
  summary?: string;
  summary_en?: string;
  progress?: {
    phase?: string;
    worker_status?: string;
    percent?: number;
    steps?: Array<{ id?: string; status?: string; detail_ko?: string; detail_en?: string }>;
  };
  provider_job?: { status?: string };
}

export interface ProjectProgressInput {
  opportunityId: string;
  workflow?: string;
  availability?: string;
  eligibilityStatus?: string;
  preparation?: ProjectPreparationEvidence | null;
  proposals?: ProjectProposalEvidence[];
}

export interface ProjectProgressModel {
  state: 'not_started' | 'saved' | 'reviewing' | 'drafting' | 'working' | 'blocked' | 'draft_ready' | 'reviewed' | 'paused';
  steps: Array<{ id: 'review' | 'materials' | 'planning' | 'draft' | 'approval'; state: ProjectStepState }>;
  materialCount: number;
  planningId?: string;
  draftId?: string;
  workingDraftId?: string;
  hasWork: boolean;
  blockedStep?: { detail_ko?: string; detail_en?: string };
  availabilityBlocked: boolean;
  draftEvidenceMissing: boolean;
}

function written(proposal: ProjectProposalEvidence | undefined): proposal is ProjectProposalEvidence {
  return !!proposal && !!String(proposal.markdown || proposal.markdown_en || '').trim();
}

/** Derive display state from persisted evidence; manual workflow never proves a draft exists. */
export function deriveProjectProgress(input: ProjectProgressInput): ProjectProgressModel {
  const prep = input.preparation;
  const proposals = (input.proposals || []).filter(proposal => proposal.opportunity_id === input.opportunityId);
  const planning = proposals.find(proposal => written(proposal) && !!prep?.planning_brief_id && proposal.id === prep.planning_brief_id)
    || proposals.filter(proposal => written(proposal) && proposal.kind === 'planning_brief')
      .sort((a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0))[0];
  const workingDraft = proposals.filter(proposal => written(proposal) && proposal.kind !== 'planning_brief' && proposal.id !== planning?.id)
    .sort((a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0))[0];
  const candidateDraft = proposals.find(proposal => proposal.id === prep?.proposal_id);
  const draftReady = prep?.status === 'draft_ready'
    && prep.format?.status === 'verified'
    && written(candidateDraft)
    && candidateDraft.kind !== 'planning_brief'
    && candidateDraft.id !== prep.planning_brief_id;
  const reviewed = draftReady && ['reviewed', 'approved'].includes(candidateDraft.review_status || '');
  const materials = Array.isArray(prep?.materials) ? prep.materials : [];
  const materialCount = materials.filter(material => ['collected', 'downloaded', 'fetched'].includes(material.status || '')).length;
  const recordedSteps = prep?.progress?.steps || [];
  const materialStageComplete = materialCount > 0 && (
    recordedSteps.some(step => step.id === 'materials' && ['completed', 'complete', 'done', 'succeeded'].includes(step.status || ''))
    || ['materials_ready', 'draft_ready'].includes(prep?.status || '')
  );
  const blockedStep = recordedSteps.find(step => ['blocked', 'failed'].includes(step.status || ''));
  const availabilityBlocked = ['monitoring', 'closed'].includes(input.availability || '') || input.eligibilityStatus === 'ineligible';
  const draftEvidenceMissing = prep?.status === 'draft_ready' && !draftReady;
  const blocked = availabilityBlocked || draftEvidenceMissing || !!blockedStep
    || ['failed', 'needs_format', 'awaiting_input'].includes(prep?.status || '')
    || ['failed', 'blocked', 'awaiting_input'].includes(prep?.progress?.worker_status || '')
    || ['failed', 'submission_unknown', 'invalid_result'].includes(prep?.provider_job?.status || '');
  const hasWork = !!prep || !!planning || !!workingDraft || !!draftReady || ['review', 'draft'].includes(input.workflow || '');
  let state: ProjectProgressModel['state'] = 'not_started';
  if (input.workflow === 'saved') state = 'saved';
  if (input.workflow === 'review') state = 'reviewing';
  if (input.workflow === 'draft' || planning || workingDraft) state = 'drafting';
  if (prep) state = 'working';
  if (draftReady) state = reviewed ? 'reviewed' : 'draft_ready';
  if (blocked) state = 'blocked';
  if (input.workflow === 'ignored' && !blocked) state = 'paused';

  const phaseIndex: Record<string, number> = { queued: 0, materials: 1, format: 1, matching: 1, draft: 3, review: 4 };
  const activeIndex = draftReady ? 4 : prep ? (phaseIndex[prep.progress?.phase || 'queued'] ?? 0)
    : input.workflow === 'draft' ? 3 : planning ? 3 : 0;
  const completed = [!!prep || !!planning || input.workflow === 'draft', materialStageComplete, !!planning, !!draftReady, !!reviewed];
  const ids = ['review', 'materials', 'planning', 'draft', 'approval'] as const;
  return {
    state,
    materialCount,
    planningId: planning?.id,
    draftId: draftReady ? candidateDraft.id : undefined,
    workingDraftId: workingDraft?.id,
    hasWork,
    blockedStep,
    availabilityBlocked,
    draftEvidenceMissing,
    steps: ids.map((id, index) => ({
      id,
      state: completed[index] ? 'complete' : blocked && index === activeIndex ? 'blocked'
        : hasWork && input.workflow !== 'ignored' && index === activeIndex ? 'active' : 'pending',
    })),
  };
}
