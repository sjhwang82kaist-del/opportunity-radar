import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveProjectProgress } from '../components/radar/project-progress-model.ts';

const opportunityId = 'test-project';
const plan = {
  id: 'plan', opportunity_id: opportunityId, kind: 'planning_brief',
  markdown: '# Research plan\nPlanning notes.', created_at: '2026-12-02T01:00:00Z',
};
const collectorOutline = {
  id: 'outline', opportunity_id: opportunityId, kind: 'agent_draft',
  markdown: '# Official questions\nSection drafting still required.',
};
const draft = {
  id: 'draft', opportunity_id: opportunityId, kind: 'agent_draft',
  markdown: '# Proposal\nA saved section-by-section draft.', review_status: 'needs_review',
};

test('manual preparation workflow cannot prove that a proposal file exists', () => {
  const result = deriveProjectProgress({ opportunityId, workflow: 'draft', proposals: [] });
  assert.equal(result.draftId, undefined);
  assert.equal(result.steps.find(step => step.id === 'draft').state, 'active');
});

test('a saved planning brief is distinguished from a formal proposal draft', () => {
  const result = deriveProjectProgress({ opportunityId, workflow: 'draft', proposals: [plan] });
  assert.equal(result.planningId, plan.id);
  assert.equal(result.draftId, undefined);
  assert.equal(result.steps.find(step => step.id === 'planning').state, 'complete');
  assert.notEqual(result.steps.find(step => step.id === 'draft').state, 'complete');
});

test('the current planning artifact takes precedence over older briefs and cannot count as a formal draft', () => {
  const result = deriveProjectProgress({
    opportunityId,
    proposals: [plan, collectorOutline],
    preparation: {
      status: 'materials_ready', planning_brief_id: collectorOutline.id, proposal_id: collectorOutline.id,
      format: { status: 'verified' }, materials: [{ status: 'collected' }],
      progress: { steps: [{ id: 'materials', status: 'completed' }] },
    },
  });
  assert.equal(result.planningId, collectorOutline.id);
  assert.equal(result.draftId, undefined);
  assert.equal(result.materialCount, 1);
  assert.equal(result.steps.find(step => step.id === 'materials').state, 'complete');
});

test('a verified saved proposal is ready for human review, not automatically internally approved', () => {
  const result = deriveProjectProgress({
    opportunityId,
    proposals: [plan, draft],
    preparation: {
      status: 'draft_ready', planning_brief_id: plan.id, proposal_id: draft.id,
      format: { status: 'verified' }, materials: [{ status: 'collected' }],
      progress: { steps: [{ id: 'review', status: 'completed' }] },
    },
  });
  assert.equal(result.draftId, draft.id);
  assert.equal(result.state, 'draft_ready');
  assert.equal(result.steps.find(step => step.id === 'draft').state, 'complete');
  assert.equal(result.steps.find(step => step.id === 'approval').state, 'active');
});

test('a preserved old draft does not complete a newly queued preparation request', () => {
  const result = deriveProjectProgress({
    opportunityId, proposals: [draft],
    preparation: { status: 'queued', proposal_id: draft.id, format: { status: 'verified' } },
  });
  assert.equal(result.draftId, undefined);
  assert.equal(result.state, 'working');
  assert.notEqual(result.steps.find(step => step.id === 'draft').state, 'complete');
});

test('an unverified application route remains blocked and an unverified format cannot establish a formal draft', () => {
  const result = deriveProjectProgress({
    opportunityId, availability: 'monitoring', proposals: [plan, draft],
    preparation: {
      status: 'needs_format', planning_brief_id: plan.id, proposal_id: draft.id,
      format: { status: 'needs_review' }, progress: { phase: 'format', worker_status: 'awaiting_input' },
    },
  });
  assert.equal(result.state, 'blocked');
  assert.equal(result.availabilityBlocked, true);
  assert.equal(result.draftId, undefined);
});

test('a completion flag without the saved draft evidence is shown as needing attention', () => {
  const result = deriveProjectProgress({
    opportunityId, proposals: [],
    preparation: { status: 'draft_ready', proposal_id: 'missing', format: { status: 'verified' } },
  });
  assert.equal(result.state, 'blocked');
  assert.equal(result.draftEvidenceMissing, true);
  assert.equal(result.draftId, undefined);
});

test('internal review completes only when the saved proposal has an explicit review status', () => {
  const result = deriveProjectProgress({
    opportunityId, proposals: [{ ...draft, review_status: 'approved' }],
    preparation: { status: 'draft_ready', proposal_id: draft.id, format: { status: 'verified' } },
  });
  assert.equal(result.state, 'reviewed');
  assert.equal(result.steps.find(step => step.id === 'approval').state, 'complete');
});


test('a saved working draft is visible before official form verification without claiming a ready proposal', () => {
  const result = deriveProjectProgress({ opportunityId, proposals: [draft] });
  assert.equal(result.workingDraftId, draft.id);
  assert.equal(result.hasWork, true);
  assert.equal(result.state, 'drafting');
  assert.equal(result.draftId, undefined);
  assert.notEqual(result.steps.find(step => step.id === 'draft').state, 'complete');
  const other = deriveProjectProgress({ opportunityId: 'other-project', proposals: [draft] });
  assert.equal(other.workingDraftId, undefined);
  assert.equal(other.hasWork, false);
});
