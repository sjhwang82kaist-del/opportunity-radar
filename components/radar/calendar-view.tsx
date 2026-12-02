"use client";

import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { uiText, type Lang } from '../../lib/ui-i18n';

export interface CalendarOpportunity {
  id: string;
  title: string;
  sponsor: string;
  deadline?: string | null;
  status: string;
  government: boolean;
}

interface CalendarViewProps {
  lang: Lang;
  month: Date;
  opportunities: CalendarOpportunity[];
  onMonthChange: (month: Date) => void;
  onSelect: (opportunityId: string) => void;
}

function dayKey(value: string | Date | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function CalendarView({ lang, month, opportunities, onMonthChange, onSelect }: CalendarViewProps) {
  const T = (value: unknown) => uiText(lang, value);
  const today = dayKey(new Date());
  const monthDays = useMemo(() => {
    const year = month.getFullYear(), index = month.getMonth();
    const start = new Date(year, index, 1).getDay(), count = new Date(year, index + 1, 0).getDate();
    return Array.from({ length: Math.ceil((start + count) / 7) * 7 }, (_, offset) => {
      const day = offset - start + 1;
      return day > 0 && day <= count ? `${year}-${String(index + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` : '';
    });
  }, [month]);
  const events = opportunities.filter(opportunity => opportunity.deadline && monthDays.includes(dayKey(opportunity.deadline))).sort((a, b) => Date.parse(a.deadline!) - Date.parse(b.deadline!));
  const undated = opportunities.filter(opportunity => !opportunity.deadline);
  const remaining = (opportunity: CalendarOpportunity) => opportunity.deadline ? Math.round((Date.parse(dayKey(opportunity.deadline)) - Date.parse(today)) / 86400000) : null;
  const dday = (opportunity: CalendarOpportunity) => {
    const days = remaining(opportunity);
    return T(opportunity.status === 'closed' || (days !== null && days < 0) ? '마감' : days === null ? (opportunity.status === 'rolling' ? '상시' : '미정') : days === 0 ? 'D-DAY' : `D-${days}`);
  };
  const statuses: Record<string, string> = { open: T('접수 중'), rolling: T('상시 접수'), upcoming: T('접수 예정'), closed: T('마감'), monitoring: T('다음 공고 추적') };
  return <section className="calendar-panel">
    <div className="calendar-toolbar"><h2>{new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ko-KR', { year: 'numeric', month: 'long' }).format(month)}</h2><div><button className="button secondary small" onClick={() => { const [year, index] = today.split('-').map(Number); onMonthChange(new Date(year, index - 1, 1)); }}>{T('이번 달')}</button><button className="icon-button" onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label={T('이전 달')}><ChevronLeft size={20}/></button><button className="icon-button" onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label={T('다음 달')}><ChevronRight size={20}/></button></div></div>
    <div className="calendar-weekdays">{[T('일'), T('월'), T('화'), T('수'), T('목'), T('금'), T('토')].map(day => <span key={day}>{day}</span>)}</div>
    <div className="calendar-grid">{monthDays.map((day, index) => <div key={day || `empty-${index}`} className={`calendar-day ${!day ? 'not-in-month' : ''} ${day === today ? 'today' : ''}`}><span className="day-number">{day ? Number(day.slice(-2)) : ''}</span>{day && events.filter(opportunity => dayKey(opportunity.deadline) === day).map(opportunity => <button className={`calendar-event ${opportunity.government ? 'government' : ''}`} key={opportunity.id} onClick={() => onSelect(opportunity.id)} title={opportunity.title}><span>{opportunity.sponsor}</span>{opportunity.title}</button>)}</div>)}</div>
    <div className="calendar-agenda">{events.length ? events.map(opportunity => <button key={opportunity.id} className="agenda-event" onClick={() => onSelect(opportunity.id)}><time dateTime={dayKey(opportunity.deadline)}><strong>{Number(dayKey(opportunity.deadline).slice(-2))}</strong><span>{new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ko-KR', { weekday: 'short', timeZone: 'Asia/Seoul' }).format(new Date(opportunity.deadline!))}</span></time><span><strong>{opportunity.title}</strong><small>{opportunity.sponsor}</small><span className={`card-dday ${(remaining(opportunity) ?? 100) <= 7 ? 'urgent' : ''}`}>{dday(opportunity)}</span></span><ChevronRight size={16}/></button>) : <div className="calendar-month-empty">{lang === 'en' ? 'No confirmed deadlines this month.' : '이달에 확인된 마감 일정이 없습니다.'}</div>}</div>
    <div className="calendar-legend"><span><i/>{T('산학·민간')}</span><span><i className="government"/>{T('국가·공공')}</span><p>{T('한국시간 기준 · 시각 미공개 공고는 원문 날짜로 표시')}</p></div>
    <div className="undated"><h3>{T('일정 미정·상시 접수')}<span>{undated.length}</span></h3><div>{undated.map(opportunity => <button key={opportunity.id} onClick={() => onSelect(opportunity.id)}><span className="pill">{statuses[opportunity.status] || opportunity.status}</span>{opportunity.title}<ChevronRight size={16}/></button>)}</div></div>
  </section>;
}
