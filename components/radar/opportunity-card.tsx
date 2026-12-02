"use client";

import type { ReactNode } from 'react';
import { Bookmark, BookOpen, BriefcaseBusiness, Clock3, Cpu, ExternalLink, FolderOpen, GraduationCap, Handshake, Landmark, Layers3, Users } from 'lucide-react';
import { uiText, type Lang } from '../../lib/ui-i18n';

export interface OpportunityCardView {
  id: string;
  title: string;
  sponsor: string;
  summary: string;
  category: string;
  categoryLabel: string;
  regionLabel: string;
  status: string;
  statusLabel: string;
  restricted: boolean;
  mustApply: boolean;
  career: boolean;
  officialUrl: string;
  deadlineLabel: string;
  deadlineText: string;
  urgent: boolean;
  amount: string;
  topics: string[];
  relevance: number;
  matchReasons: string[];
  papers: Array<{ id: string; title: string; url?: string }>;
  people: Array<{ id: string; name: string; program?: string }>;
  assignmentMode?: string;
  saved: boolean;
  workflow: string;
  hasPreparation: boolean;
  preparationBlocked: boolean;
}

interface OpportunityCardProps {
  view: OpportunityCardView;
  lang: Lang;
  owner: boolean;
  saveBusy: boolean;
  prepareBusy: boolean;
  projectProgress?: ReactNode;
  onSelect: () => void;
  onToggleSaved: () => void;
  onPrepare: () => void;
  onViewStudents: () => void;
}

export function OpportunityCard({ view, lang, owner, saveBusy, prepareBusy, projectProgress, onSelect, onToggleSaved, onPrepare, onViewStudents }: OpportunityCardProps) {
  const T = (value: unknown) => uiText(lang, value);
  const Category = ({ national: Landmark, industry: Handshake, gpu: Cpu, internship: GraduationCap, job: BriefcaseBusiness } as Record<string, typeof Cpu>)[view.category] || Layers3;
  const openExisting = view.hasPreparation;
  return <article className="op-card" data-opportunity-id={view.id}>
    <div className="card-top">
      <span className="sponsor-name">{view.sponsor}</span>
      {owner && <button className={`icon-button save ${view.saved ? 'is-saved' : ''}`} aria-label={`${view.title} ${lang === 'en' ? (view.workflow === 'saved' ? 'remove from saved' : 'save opportunity') : `관심 과제 ${view.workflow === 'saved' ? '해제' : '저장'}`}`} disabled={saveBusy} onClick={onToggleSaved}><Bookmark size={17} fill={view.saved ? 'currentColor' : 'none'}/></button>}
    </div>
    <div className="card-badges">{view.mustApply && <strong className="priority-badge">{lang === 'en' ? 'Must apply' : '최우선 지원'}</strong>}<span className={`category-badge category-${view.category}`}><Category size={15}/>{view.categoryLabel}</span><span className="origin">{view.regionLabel}</span><span className={`pill status-${view.status}`}>{view.statusLabel}</span>{view.restricted && <span className="pill eligibility-restricted">{T('지원 제한')}</span>}</div>
    <h3 className="card-heading"><button className="card-title" onClick={onSelect}>{view.title}</button></h3>
    <div className="opportunity-facts">
      <div><span><Clock3 size={14}/>{T('마감일')}</span><strong><b className={`card-dday ${view.urgent ? 'urgent' : ''}`}>{view.deadlineLabel}</b>{view.deadlineText}</strong></div>
      <div><span>{T('지원 규모')}</span><strong>{view.amount}</strong></div>
    </div>
    {(owner || view.people.length > 0) && <section className={`card-assignment ${view.people.length ? 'has-assignment' : 'needs-assignment'}`} aria-label={T('학생 배정')}>
      <div className="card-assignment-heading"><span><Users size={15}/>{T('담당 학생')}</span></div>
      {view.people.length ? <>
        <div className="card-assignment-people">{view.people.map(person => <span key={person.id}><strong>{person.name}</strong>{person.program && <small>{person.program}</small>}</span>)}</div>
        <span className="assignment-mode" title={lang === 'en' ? 'Research-based assignment. Participation and availability require confirmation.' : '연구 근거에 따른 배정입니다. 참여 의향과 가용시간은 확인이 필요합니다.'}>{T(view.assignmentMode === 'assigned' ? '배정됨' : '추천 배정')}</span>
        <button className="assignment-manage" onClick={owner ? onPrepare : onViewStudents} disabled={prepareBusy}>{owner ? T('배정 관리') : (lang === 'en' ? 'Students' : '학생 보기')}</button>
      </> : <div className="card-assignment-empty"><span>{lang === 'en' ? 'Unassigned' : '미배정'}</span><button className="assignment-manage" onClick={onPrepare} disabled={prepareBusy || (view.preparationBlocked && !openExisting)}>{T('학생 배정')}</button></div>}
    </section>}
    {!owner && !view.people.length && view.career && <a className="public-assignment-hint" href="/signin-with-chatgpt?return_to=%2F" target="_top"><Users size={14}/>{lang === 'en' ? 'Sign in to view suggested students' : '로그인 후 추천 학생 확인'}</a>}
    <p className="card-summary">{view.summary}</p>
    {view.topics.length > 0 && <div className="topic-tags">{view.topics.map((topic, index) => <span key={`${topic}-${index}`}>{topic}</span>)}</div>}
    <section className="card-match-reasons"><div className="match-line"><h4>{T('우리 연구실과의 접점')}</h4><span>{T('연구 적합도')} <strong>{view.relevance}</strong><small>/100</small></span></div><ul>{view.matchReasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul></section>
    {view.papers.length > 0 && <div className="card-related-papers"><span><BookOpen size={14}/>{T('연결 논문')}</span>{view.papers.map(paper => paper.url ? <a key={paper.id} href={paper.url} target="_blank" rel="noreferrer">{paper.title}<ExternalLink size={12}/></a> : <strong key={paper.id}>{paper.title}</strong>)}</div>}
    {owner && projectProgress}
    <div className="card-footer"><a className="official-source-link" href={view.officialUrl} target="_blank" rel="noreferrer"><ExternalLink size={14}/>{T('공식 공고')}</a><div className="card-actions"><button className="text-button" onClick={onSelect}>{T('상세')}</button>{owner && <button className="prepare-button" onClick={onPrepare} disabled={prepareBusy || (view.preparationBlocked && !openExisting)}><FolderOpen size={15}/>{prepareBusy ? T('자료 수집 중') : view.preparationBlocked && !openExisting ? (lang === 'en' ? 'Recheck call' : '접수 재확인 필요') : openExisting ? (lang === 'en' ? 'Workspace' : '작업공간') : T('준비')}</button>}</div></div>
  </article>;
}
