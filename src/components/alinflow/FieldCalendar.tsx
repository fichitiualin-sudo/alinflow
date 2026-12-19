"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { CalendarMode, Customer } from "@/lib/alinflow/types";
import { appointmentTypeLabel, appointmentWorkSummary, normalizeAppointmentType } from "@/lib/alinflow/appointments";
import { cleanQuoteItems, isExtraQuoteItem, itemName, itemQuantity } from "@/lib/alinflow/products";
import { iso, todayIso } from "@/lib/alinflow/format";
import { equipmentForVisit, workAddress, workKey, workTime } from "@/lib/alinflow/workday";
import { WorkdayIcon as Icon } from "./WorkdayIcon";

type Day = { d: Date; current: boolean; jobs: Customer[] };
type Props = {
  mode: CalendarMode;
  date: Date;
  days: Day[];
  loading?: boolean;
  onMode: (mode: CalendarMode) => void;
  onStep: (direction: number) => void;
  onBrowse: (day: Date) => void;
  onOpen: (job: Customer) => void;
  onCreate?: (day: string) => void;
  notice: string;
  syncIndicator: ReactNode;
  smsToolbar: ReactNode;
  renderActions: (job: Customer) => ReactNode;
  statusStyle: (status: string, type: Customer["appointmentType"]) => string;
};

const weekdays = ["Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek", "Szombat", "Vasárnap"];
const shortDays = ["H", "K", "Sze", "Cs", "P", "Szo", "V"];
const kinds = ["installation", "maintenance", "survey", "other"] as const;
const monthLabel = (d: Date) => d.toLocaleDateString("hu-HU", { year: "numeric", month: "long" });
const dayLabel = (d: Date) => d.toLocaleDateString("hu-HU", { month: "long", day: "numeric", weekday: "long" });

function periodLabel(month: boolean, date: Date, days: Day[]) {
  if (month) return monthLabel(date);
  const a = days[0].d, b = days[6].d;
  if (a.getMonth() === b.getMonth()) return `${monthLabel(a)} ${a.getDate()}–${b.getDate()}.`;
  const format = (d: Date, year: boolean) => d.toLocaleDateString("hu-HU", {
    year: year ? "numeric" : undefined, month: "short", day: "numeric",
  });
  return `${format(a, true)} – ${format(b, a.getFullYear() !== b.getFullYear())}`;
}

function WeekVisits({ jobs, onOpen, showDay }: {
  jobs: Customer[]; onOpen: Props["onOpen"]; showDay: () => void;
}) {
  const limit = 4;
  return <div className="fc-previews">
    {jobs.slice(0, limit).map(job => {
      const kind = normalizeAppointmentType(job.appointmentType);
      const time = workTime(job);
      const [start, end] = time.split("–");
      const label = `${time || "Egyeztetés szerint"} · ${appointmentTypeLabel(kind)} · ${job.name} · ${workAddress(job)}`;
      return <button type="button" className="fc-mini" data-kind={kind} key={workKey(job)}
        title={label} aria-label={label} onClick={() => onOpen(job)}>
        <span><Icon name={kind} size={16} />{start || "–"}{end && <span className="fc-end">–{end}</span>}</span>
        <b>{job.name}</b>
        {job.city && <small>{job.city}</small>}
      </button>;
    })}
    {jobs.length > limit && <button type="button" className="fc-more" onClick={showDay}
      aria-label={`További ${jobs.length - limit} munka megtekintése`}>+{jobs.length - limit}</button>}
  </div>;
}

function VisitSummary({ job }: { job: Customer }) {
  const kind = normalizeAppointmentType(job.appointmentType);
  const equipment = kind === "maintenance" || kind === "installation" ? equipmentForVisit(job).description : "";
  const extras = kind === "installation" ? cleanQuoteItems(job.quoteItems).filter(isExtraQuoteItem) : [];
  const summary = equipment || (kind === "installation" ? "Nincs klíma megadva" : appointmentWorkSummary(job));
  return <>
    <span className="fc-time">
      <strong>{workTime(job) || "Egyeztetés szerint"}</strong>
      <span><Icon name={kind} size={18} />{appointmentTypeLabel(kind)}</span>
    </span>
    <span className="fc-where">
      <strong>{job.name}</strong>
      <span>{workAddress(job) || "Nincs megadott cím"}</span>
      <small>{summary}</small>
      {extras.map((item, index) => <small key={index}>{itemQuantity(item)} db {itemName(item)}</small>)}
    </span>
    <span className="fc-status">{job.status}</span>
    <Icon name="next" size={18} />
  </>;
}

function AgendaVisits({ jobs, statusStyle, renderActions, onOpen }: Pick<Props, "statusStyle" | "renderActions" | "onOpen"> & {jobs: Customer[]}) {
  const pageSize = 10;
  const [limit, setLimit] = useState(pageSize);
  return <>
    {jobs.slice(0, limit).map(job => <div key={workKey(job)} className={`fc-visit calendar-event-card ${statusStyle(job.status, job.appointmentType)}`}>
      <button type="button" className="fc-open" onClick={() => onOpen(job)}>
        <VisitSummary job={job} />
      </button>
      {renderActions(job)}
    </div>)}
    {jobs.length > limit && <button className="fc-expand" type="button" onClick={() => setLimit(n => n + pageSize)}>
      További {Math.min(pageSize, jobs.length - limit)} időpont
    </button>}
  </>;
}

export function FieldCalendar({ mode, date, days, loading, onMode, onBrowse, onStep, onOpen,
  onCreate, syncIndicator, smsToolbar, notice, statusStyle, renderActions }: Props) {
  const month = mode === "month";
  const today = todayIso(), selected = iso(date);
  const jobs = days.find(day => iso(day.d) === selected)?.jobs || [];
  const count = days.reduce((sum, day) => sum + (day.current ? day.jobs.length : 0), 0);
  const board = useRef<HTMLElement>(null);
  const savedTop = useRef<number | null>(null);

  // The workday panel above shares this date and changes height when its jobs change.
  function browse(action: () => void) {
    savedTop.current = board.current?.getBoundingClientRect().top ?? null;
    action();
  }
  useLayoutEffect(() => {
    if (board.current && savedTop.current !== null) {
      const delta = board.current.getBoundingClientRect().top - savedTop.current;
      if (Math.abs(delta) > 1) window.scrollBy(0, delta);
    }
    savedTop.current = null;
  }, [date, mode]);

  return <section ref={board} className="fc-board" data-mode={mode} aria-label="Munkanaptár" aria-busy={loading}>
    <div className="fc-top">
      <h2><Icon name="calendar" size={26} />Naptár</h2>
      <div className="fc-services">{syncIndicator}{smsToolbar}</div>
      <div className="fc-switch" role="group" aria-label="Naptár nézete">
        <button type="button" aria-pressed={!month} onClick={() => month && browse(() => onMode("week"))}>Heti</button>
        <button type="button" aria-pressed={month} onClick={() => !month && browse(() => onMode("month"))}>Havi</button>
      </div>
    </div>
    {notice && <p className="fc-notice" role="status">{notice}</p>}
    <div className="fc-nav">
      <button type="button" aria-label={month ? "Előző hónap" : "Előző hét"} onClick={() => browse(() => onStep(-1))}><Icon name="prev" /></button>
      <h3 aria-live="polite">{periodLabel(month, date, days)}</h3>
      <button type="button" aria-label={month ? "Következő hónap" : "Következő hét"} onClick={() => browse(() => onStep(1))}><Icon name="next" /></button>
      <button type="button" onClick={() => browse(() => onBrowse(new Date()))}>Ma</button>
      <span>{loading ? "Betöltés…" : `${count} munka`}</span>
    </div>
    <div className="fc-body">
      <div className="fc-overview">
        <div className="fc-grid" role="group" aria-label={month ? "A hónap napjai" : "A hét napjai"}>
          {weekdays.map((day, i) => <span className="fc-weekday" key={day} aria-hidden="true"><span>{day}</span><b>{shortDays[i]}</b></span>)}
          {days.map(day => {
            const key = iso(day.d);
            const selectDay = () => {
              if (selected !== key) browse(() => onBrowse(day.d));
            };
            return <div className="fc-cell" key={key} data-outside={!day.current}>
              <button type="button" className="fc-date" data-date={key}
                aria-pressed={selected === key} aria-current={key === today ? "date" : undefined}
                aria-label={`${dayLabel(day.d)} · ${loading ? "Betöltés" : day.jobs.length + " munka"}`}
                onClick={selectDay}>
                <span className="fc-number">
                  <b>{day.d.getDate()}</b>
                  {day.jobs.length > 0 && <span className="fc-count">{day.jobs.length}</span>}
                </span>
                {month && <span className="fc-dots" aria-hidden="true">
                  {kinds.filter(kind => day.jobs.some(j => normalizeAppointmentType(j.appointmentType) === kind))
                    .map(kind => <i key={kind} data-kind={kind} />)}
                </span>}
              </button>
              {!month && <WeekVisits jobs={day.jobs} onOpen={onOpen} showDay={() => {
                selectDay();
                requestAnimationFrame(() => board.current?.querySelector(".fc-agenda")?.scrollIntoView({ block:"start" }));
              }} />}
            </div>;
          })}
        </div>
        <div className="fc-legend">
          {kinds.map(kind => <span key={kind} data-kind={kind}><Icon name={kind} size={17} />{appointmentTypeLabel(kind)}</span>)}
        </div>
      </div>
      <div className="fc-agenda">
        <div className="fc-details">
          <div aria-live="polite"><h3>{dayLabel(date)}</h3>
            <p>{loading ? "Betöltés…" : jobs.length ? `${jobs.length} időpont` : "Nincs bejegyzett munka"}</p></div>
          {onCreate && <button type="button" disabled={loading} onClick={() => onCreate(selected)}><Icon name="plus" size={18} />Időpont</button>}
        </div>
        <AgendaVisits key={selected} jobs={jobs} statusStyle={statusStyle} renderActions={renderActions} onOpen={onOpen} />
      </div>
    </div>
  </section>;
}
