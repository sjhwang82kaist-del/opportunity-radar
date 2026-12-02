"use client";

import { Activity, AlertCircle, CheckCircle2, ChevronDown, Circle, FileText, FolderOpen } from 'lucide-react';
import type { Lang } from '../../lib/ui-i18n';
import { deriveProjectProgress, type ProjectPreparationEvidence, type ProjectProposalEvidence, type ProjectWorkflow } from './project-progress-model';
import styles from './project-progress.module.css';

interface ProjectProgressProps {
  opportunityId: string;
  opportunityTitle?: string;
  workflow?: string;
  availability?: string;
  eligibilityStatus?: string;
  preparation?: ProjectPreparationEvidence | null;
  proposals: ProjectProposalEvidence[];
  lang: Lang;
  busy?: boolean;
  agentStage?: string;
  agentStatus?: string;
  percent?: number | null;
  showWorkspaceLink?: boolean;
  onWorkflowChange: (workflow: ProjectWorkflow) => void;
  onOpenPreparation: () => void;
  onOpenDraft: (proposalId: string) => void;
}

const labels = {
  ko: {
    title: '과제 진행', workflow: '검토 상태', noWork: '저장된 자료나 초안이 없습니다.',
    not_started: '검토 전', saved: '관심 과제', reviewing: '지원 검토 중', drafting: '초안 작성 중',
    working: '준비 진행 중', blocked: '확인 필요', draft_ready: '제안서 초안 준비 · 검토 대기', reviewed: '내부 검토 완료', paused: '보류',
    review: '공고 검토', materials: '자료 수집', planning: '기획 초안', draft: '제안서 초안', approval: '내부 검토',
    collected: '수집 자료', count: '건', available: '있음', absent: '없음', open: '작업공간 열기',
    planningOpen: '기획 초안', draftOpen: '제안서 초안', stale: '현재 접수 경로나 지원 가능 여부를 다시 확인해야 합니다.',
    reviewPending: '초안은 작성됐으며 내부 검토를 기다립니다.',
    workingDraft: '저장됨 · 양식 검토 필요', workingDraftOpen: '작업 초안 열기',
    draftMissing: '완료 기록은 있으나 검증된 양식과 저장된 초안 원문을 다시 확인해야 합니다.',
  },
  en: {
    title: 'Project progress', workflow: 'Workflow', noWork: 'No saved materials or drafts yet.',
    not_started: 'Not started', saved: 'Saved', reviewing: 'Reviewing opportunity', drafting: 'Drafting',
    working: 'Preparation in progress', blocked: 'Needs attention', draft_ready: 'Proposal draft ready · review pending', reviewed: 'Internal review complete', paused: 'On hold',
    review: 'Review call', materials: 'Materials', planning: 'Planning brief', draft: 'Proposal draft', approval: 'Internal review',
    collected: 'Materials', count: '', available: 'available', absent: 'not saved', open: 'Open workspace',
    planningOpen: 'Planning brief', draftOpen: 'Proposal draft', stale: 'Recheck the current application route or eligibility before proceeding.',
    reviewPending: 'The proposal draft is saved and awaits internal review.',
    workingDraft: 'saved · form review needed', workingDraftOpen: 'Open working draft',
    draftMissing: 'A completion record exists, but the verified form and saved draft must be checked.',
  },
} as const;

const workflows: Array<{ value: ProjectWorkflow; ko: string; en: string }> = [
  { value: 'new', ko: '검토 전', en: 'Not reviewed' },
  { value: 'saved', ko: '관심 과제', en: 'Saved' },
  { value: 'review', ko: '지원 검토', en: 'Reviewing' },
  { value: 'draft', ko: '제안서 준비', en: 'Preparing proposal' },
  { value: 'ignored', ko: '보류', en: 'On hold' },
];

export function ProjectProgress(props: ProjectProgressProps) {
  const copy = labels[props.lang];
  const model = deriveProjectProgress(props);
  const prep = props.preparation;
  const detail = model.availabilityBlocked ? copy.stale : model.draftEvidenceMissing ? copy.draftMissing
    : props.lang === 'en' ? model.blockedStep?.detail_en || prep?.summary_en
    : model.blockedStep?.detail_ko || prep?.summary;
  const percent = typeof props.percent === 'number' && Number.isFinite(props.percent) && !(props.percent >= 100 && !model.draftId) ? Math.max(0, Math.min(100, props.percent)) : null;
  return <section className={styles.panel} aria-label={copy.title} data-project-progress={props.opportunityId}>
    <div className={styles.heading}>
      <div><span><Activity size={15}/>{copy.title}</span><strong className={model.state === 'blocked' ? styles.blocked : undefined}>{copy[model.state]}</strong></div>
      <label className={styles.workflow}><span>{copy.workflow}</span><select aria-label={`${copy.workflow} · ${props.opportunityTitle || (props.lang === 'en' ? 'Project' : '과제')}`} value={props.workflow || 'new'} disabled={props.busy} onChange={event => props.onWorkflowChange(event.target.value as ProjectWorkflow)}>{workflows.map(workflow => <option key={workflow.value} value={workflow.value}>{workflow[props.lang]}</option>)}</select><ChevronDown size={14}/></label>
    </div>
    {model.hasWork ? <>
      <ol className={styles.steps} aria-label={props.lang === 'en' ? 'Preparation stages' : '지원 준비 단계'}>
        {model.steps.map(step => <li key={step.id} className={styles[step.state]} aria-current={step.state === 'active' || step.state === 'blocked' ? 'step' : undefined}>
          {step.state === 'complete' ? <CheckCircle2 size={17}/> : step.state === 'blocked' ? <AlertCircle size={17}/> : <Circle size={17}/>}
          <span>{copy[step.id]}</span>
          <span className="sr-only">{props.lang === 'en' ? ({ complete: 'Complete', active: 'In progress', blocked: 'Blocked', pending: 'Pending' }[step.state]) : ({ complete: '완료', active: '진행 중', blocked: '확인 필요', pending: '대기' }[step.state])}</span>
        </li>)}
      </ol>
      <div className={styles.details}><span>{copy.collected} <strong>{model.materialCount}{copy.count}</strong></span><span>{copy.planning} <strong>{model.planningId ? copy.available : copy.absent}</strong></span><span>{copy.draft} <strong>{model.draftId ? copy.available : model.workingDraftId ? copy.workingDraft : copy.absent}</strong></span></div>
      {model.state === 'blocked' && detail && <p className={`${styles.message} ${styles.blocked}`}><AlertCircle size={15}/>{detail}</p>}
      {model.state === 'draft_ready' && <p className={styles.message}>{copy.reviewPending}</p>}
      {percent !== null && prep && <div className={styles.track} role="progressbar" aria-label={props.lang === 'en' ? 'Agent task progress' : '에이전트 작업 진행률'} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }}/></div>}
      {((model.state === 'working' && (props.agentStage || props.agentStatus)) || model.planningId || model.draftId || model.workingDraftId || (prep && props.showWorkspaceLink !== false)) && <div className={styles.links}><span>{model.state === 'working' ? props.agentStage : undefined}{model.state === 'working' && props.agentStatus ? ` · ${props.agentStatus}` : undefined}{model.state === 'working' && percent !== null ? ` · ${percent}%` : undefined}</span><div>{model.planningId && <button type="button" onClick={() => props.onOpenDraft(model.planningId!)}><FileText size={14}/>{copy.planningOpen}</button>}{model.draftId && <button type="button" onClick={() => props.onOpenDraft(model.draftId!)}><FileText size={14}/>{copy.draftOpen}</button>}{!model.draftId && model.workingDraftId && <button type="button" onClick={() => props.onOpenDraft(model.workingDraftId!)}><FileText size={14}/>{copy.workingDraftOpen}</button>}{prep && props.showWorkspaceLink !== false && <button type="button" onClick={props.onOpenPreparation}><FolderOpen size={14}/>{copy.open}</button>}</div></div>}
    </> : <p className={`${styles.message} ${model.state === 'blocked' ? styles.blocked : ''}`}>{model.state === 'blocked' ? detail || copy.stale : copy.noWork}</p>}
  </section>;
}
