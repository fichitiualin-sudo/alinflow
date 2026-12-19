"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Customer } from "@/lib/alinflow/types";
import { appointmentInterval, appointmentTypeLabel, normalizeAppointmentType } from "@/lib/alinflow/appointments";
import { iso, mapsHref, telHref } from "@/lib/alinflow/format";
import {
  equipmentForVisit, fieldWorkDone, locationOf, nextVisit, nextVisitDate, outstandingVisits,
  savedVisitMaterials, visitHeading, workAddress, workdayRows, workKey, workTime, workWeek,
} from "@/lib/alinflow/workday";
import { SplitSystemArt } from "./SplitSystemArt";
import { WorkdayIcon as Icon } from "./WorkdayIcon";

type WorkdayProps = {
  jobs: Customer[];
  date: Date;
  onDate: (day: Date) => void;
  onOpen: (work: Customer) => void;
  onNew: (date: string) => void;
  onHistory: () => void;
  onStock: () => void;
  loading: boolean;
};

const PAGE_SIZE = 10;
const weekdays = ["H", "K", "Sze", "Cs", "P", "Szo", "V"];
const pageOf = (index: number) => Math.max(0, Math.floor(index / PAGE_SIZE));

function Pager({ count, start, onPage }: { count: number; start: number; onPage: (index: number) => void }) {
  if (count <= PAGE_SIZE) return null;
  return <div className="wd-pager">
    <button type="button" disabled={!start} onClick={() => onPage(pageOf(start) - 1)}>Előző</button>
    <span>{start + 1}–{Math.min(count, start + PAGE_SIZE)} / {count}</span>
    <button type="button" disabled={start + PAGE_SIZE >= count} onClick={() => onPage(pageOf(start) + 1)}>Következő</button>
  </div>;
}

function VisitCard({ job, next, now, onOpen, onSelect, index, total, loading, filtered, onClear, nextDay, onDate }: {
  job?: Customer; next: boolean; now: Date; onOpen: WorkdayProps["onOpen"];
  onSelect: (i: number) => void; index: number; total: number; loading: boolean;
  filtered: boolean; onClear: () => void;
  nextDay?: Date; onDate: WorkdayProps["onDate"];
}) {
  const equipment = job && equipmentForVisit(job);
  const materials = job ? savedVisitMaterials(job) : [];
  const address = job && workAddress(job);
  const time = job && workTime(job);
  const phone = job?.phone && telHref(job.phone);
  const kind = normalizeAppointmentType(job?.appointmentType);
  return <aside className="wd-focus" aria-label="Munka részletei">
    <div className="wd-instrument">
      <div className="wd-readout">
        <div className="wd-state">
          <span>{job ? visitHeading(job, next, now) : "Munkanap"}</span>
          {total > 1 && <div className="wd-browse">
            <button type="button" aria-label="Előző munka" disabled={index === 0} onClick={() => onSelect(index - 1)}><Icon name="prev" /></button>
            <span>{index + 1} / {total}</span>
            <button type="button" aria-label="Következő munka" disabled={index === total - 1} onClick={() => onSelect(index + 1)}><Icon name="next" /></button>
          </div>}
        </div>
        {job ? <div className="wd-timeband">
          {time ? <strong>{time}</strong> : <b>Egyeztetés szerint</b>}
          <span className="wd-trade"><Icon name={kind} size={22} />{appointmentTypeLabel(kind)}</span>
        </div> : <div className="wd-timeband"><b>{loading ? "Betöltés…" : filtered ? "Nincs találat" : "Nincs időpont"}</b></div>}
      </div>
      <div className="wd-art" key={job ? workKey(job) : "empty"}><SplitSystemArt /></div>
      {job ? <div className="wd-detail">
        <div className="wd-location" aria-live="polite" aria-atomic="true">
          <h3>{job.name}</h3>
          <p className="wd-address"><Icon name="pin" size={19} />{address || "Nincs megadott cím"}</p>
          {equipment?.description && <p className="wd-machine"><Icon name="installation" size={19} />{equipment.description}</p>}
        </div>
        <div className="wd-shortcuts">
          <button type="button" className="wd-primary wd-open" onClick={() => onOpen(job)}>
            <Icon name="day" />Munka megnyitása
          </button>
          {phone && /[0-9]/.test(phone) && <a href={phone}><Icon name="call" />Hívás</a>}
          {address && <a href={mapsHref(locationOf(job))} target="_blank" rel="noopener noreferrer"><Icon name="route" />Útvonal</a>}
        </div>
      </div> : !loading && <div className="wd-detail wd-no-selection">
        <p>{filtered ? "A megadott név vagy cím nem szerepel ezen a napon." : "Erre a napra még nincs bejegyzett munka."}</p>
        {filtered ? <button type="button" onClick={onClear}>Keresés törlése</button> : nextDay ?
          <button type="button" onClick={() => onDate(nextDay)}><Icon name="calendar" />Következő munkanap · {nextDay.toLocaleDateString("hu-HU", { month:"long", day:"numeric" })}</button>
          : <a href="#teljes-naptar"><Icon name="calendar" />Heti és havi naptár</a>}
      </div>}
    </div>
    {job && <div className="wd-strip">
      <span className="wd-status" data-done={fieldWorkDone(job)}>{job.status}</span>
      {job.notes?.trim() && <div className="wd-notes"><Icon name="note" size={18} /><p><b>Ügyféljegyzet</b> · {job.notes}</p></div>}
      {materials.length > 0 && <details className="wd-materials" key={workKey(job)}>
        <summary><Icon name="stock" size={19} />Szerelési anyagok · {materials.length} tétel</summary>
        <dl>{materials.map(material => <div key={material.name}>
          <dt>{material.name}</dt>
          <dd>{material.quantity.toLocaleString("hu-HU")} {material.unit}</dd>
        </div>)}</dl>
      </details>}
    </div>}
  </aside>;
}

function ShiftDial({ done, total }: { done: number; total: number }) {
  const ratio = total ? done / total : 0;
  const scale = "M18 88a62 62 0 1 1 124 0";
  return <div className="wd-dial" role="img" aria-label={`${total} munkából ${done} kész`}>
    <svg viewBox="0 0 160 108" fill="none" aria-hidden="true">
      <path d={scale} stroke="var(--wd-line)" strokeWidth="9" strokeLinecap="round" />
      {done > 0 && <path d={scale} stroke="var(--wd-accent)" strokeWidth="9" pathLength="100"
        strokeDasharray="100 100" strokeDashoffset={100 * (1-ratio)} strokeLinecap="round" />}
      {Array.from({ length: 31 }, (_, i) => <path key={i} d={i % 5 === 0 ? "M80 10v7" : "M80 13v4"}
        transform={`rotate(${i * 6 - 90} 80 88)`} stroke={i / 30 <= ratio && done ? "var(--wd-accent)" : "var(--wd-muted)"} strokeWidth={i%5===0 ? 2 : 1} />)}
      <g className="wd-needle" style={{ transform: `rotate(${ratio * 180 - 90}deg)` }}>
        <path d="M75 88 80 36 85 88Z" fill="#ff985e" />
      </g>
      <circle cx="80" cy="88" r="10" stroke="var(--wd-line)" strokeWidth="3" fill="var(--wd-bg)" />
      <circle cx="80" cy="88" r="4" fill="var(--wd-muted)" />
    </svg>
  </div>;
}

export function WorkdayPanel({ jobs, date, onDate, onOpen, onNew, onHistory, onStock, loading }: WorkdayProps) {
  const section = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState("");
  const [pastPage, setPastPage] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [area, setArea] = useState("munkanap");
  useEffect(() => {
    const list = document.getElementById("napi-lista");
    const calendar = document.getElementById("teljes-naptar");
    function updateArea() {
      const top = window.innerHeight * 0.3;
      setArea(calendar && calendar.getBoundingClientRect().top <= top ? "teljes-naptar"
        : list && list.getBoundingClientRect().top <= top ? "napi-lista" : "munkanap");
    }
    updateArea();
    window.addEventListener("scroll", updateArea, { passive:true });
    window.addEventListener("resize", updateArea);
    return () => { window.removeEventListener("scroll", updateArea); window.removeEventListener("resize", updateArea); };
  }, []);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const day = iso(date), today = iso(now);
  // The full calendar can also select a new date outside this panel.
  useEffect(() => { setFocus(""); setQuery(""); }, [day]);
  const week = useMemo(() => workWeek(date, jobs), [date, jobs]);
  const rows = useMemo(() => workdayRows(jobs, day, query), [jobs, day, query]);
  const overdue = useMemo(() => outstandingVisits(jobs, today), [jobs, today]);
  const pastStart = Math.min(pastPage, pageOf(overdue.length - 1)) * PAGE_SIZE;
  const filtered = Boolean(query.trim());
  const recommended = nextVisit(rows, day, now);
  const selected = rows.find(job => workKey(job) === focus) || recommended || rows.find(job => !fieldWorkDone(job)) || rows[0];
  const index = rows.indexOf(selected);
  const start = pageOf(index) * PAGE_SIZE;
  const shown = rows.slice(start, start + PAGE_SIZE);
  const finished = rows.filter(fieldWorkDone).length;
  const minutes = rows.reduce((total, row) => {
    const interval = appointmentInterval(row);
    return total + (interval ? interval.end - interval.start : 0);
  }, 0);
  function search(value: string) { setFocus(""); setQuery(value); }
  function changeDay(next: Date) { search(""); onDate(next); }
  function shift(n: number) { const other = new Date(date); other.setDate(date.getDate() + n); changeDay(other); }
  function select(i: number) { if (rows[i]) setFocus(workKey(rows[i])); }
  function chooseRow(job: Customer) {
    if (window.matchMedia("(max-width: 860px)").matches) return onOpen(job);
    setFocus(workKey(job));
    const card = section.current?.querySelector(".wd-focus");
    if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: "start" });
  }
  return <section ref={section} className="wd" id="munkanap" aria-label="Munkanap">
    <nav aria-label="Gyors elérés" className="wd-nav">
      <a href="#munkanap" aria-current={area === "munkanap" ? "location" : undefined}><Icon name="day" />Munkanap</a>
      <a href="#napi-lista" aria-current={area === "napi-lista" ? "location" : undefined}><Icon name="list" />Napi lista</a>
      <a href="#teljes-naptar" aria-current={area === "teljes-naptar" ? "location" : undefined}><Icon name="calendar" />Naptár</a>
      <button type="button" onClick={onHistory}><Icon name="quotes" />Ajánlatok</button>
      <button type="button" onClick={onStock}><Icon name="stock" />Raktár</button>
    </nav>
    <div className="wd-heading">
      <div>
        <h2>{day === today ? "Mai munkák" : "Napi munkák"}</h2>
        <p>{date.toLocaleDateString("hu-HU", { month: "long", day: "numeric", weekday: "long" })}</p>
      </div>
      <button type="button" className="wd-primary" onClick={() => onNew(day)}><Icon name="plus" />Új időpont</button>
    </div>
    <div className="wd-grid">
      <VisitCard job={selected} next={selected === recommended && !filtered} now={now} onOpen={onOpen} onSelect={select}
        nextDay={!selected && !filtered ? nextVisitDate(jobs, day, today) : undefined} onDate={changeDay}
        index={index} total={rows.length} loading={loading} filtered={filtered} onClear={() => search("")} />
      <div className="wd-paper wd-day">
        <div className="wd-weekhead">
          <h3>{date.toLocaleDateString("hu-HU", { year: "numeric", month: "long" })}</h3>
          <button type="button" aria-label="Előző hét" onClick={() => shift(-7)}><Icon name="prev" /></button>
          <button type="button" onClick={() => changeDay(new Date())}>Ma</button>
          <button type="button" aria-label="Következő hét" onClick={() => shift(7)}><Icon name="next" /></button>
        </div>
        <div className="wd-week">{week.map((d,i) => <button type="button" key={d.key} aria-pressed={d.key===day}
          aria-current={d.key === today ? "date" : undefined} aria-label={d.key+" · "+d.count+" munka"} onClick={() => changeDay(d.date)}>
          {weekdays[i]}<b>{d.date.getDate()}</b><span aria-hidden="true">{"•".repeat(Math.min(4,d.count))}</span></button>)}</div>
        <div className="wd-meter">
          <ShiftDial done={finished} total={rows.length} />
          <div className="wd-totals" role="status">
            <strong>{loading ? "Betöltés…" : rows.length ? `${finished} / ${rows.length} kész` : "Nincs munka"}</strong>
            <span>{filtered ? "A keresésben" : "Helyszíni munkák"}</span>
            {minutes > 0 && <span><Icon name="clock" size={16} />{minutes / 60} óra tervezve</span>}
          </div>
        </div>
      </div>
      <div id="napi-lista" className="wd-paper wd-schedule">
        <div className="wd-tools">
          <label><Icon name="search" size={19} /><input value={query} type="search" aria-label="Keresés a nap munkái között név vagy cím szerint"
            placeholder="Név vagy cím" onChange={e => search(e.target.value)} /></label>
          <b className="wd-count">{loading ? "Betöltés…" : rows.length + (filtered ? " találat" : " munka")}</b>
        </div>
        {shown.map(job => {
          const key = workKey(job);
          const kind = normalizeAppointmentType(job.appointmentType);
          const count = equipmentForVisit(job).count;
          return <button className="wd-job" key={key} type="button" data-kind={kind}
            aria-pressed={job === selected}
            onClick={() => chooseRow(job)}>
            <span className="wd-time">{(workTime(job) || "—").split("–").map((part,i) => <span key={i}>{part}</span>)}</span>
            <span className="wd-kind"><Icon name={kind} size={25} /></span>
            <span className="wd-who">
              <b>{job.name}</b>
              <small>{workAddress(job) || "Nincs megadott cím"}</small>
              <small><span>{appointmentTypeLabel(kind)}{count ? " · " + count + " klíma" : ""}</span> <span>{job.status}</span></small>
            </span>
            {fieldWorkDone(job) ? <span className="wd-check"><Icon name="done" /></span> : <Icon name="next" size={18} />}
          </button>;
        })}
        {!loading && !rows.length && <div className="wd-empty">{filtered ? <>Nincs ilyen munka. <button type="button" onClick={() => search("")}>Keresés törlése</button></> : "Nincs időpont ezen a napon."}</div>}
        <Pager count={rows.length} start={start} onPage={n => select(n * PAGE_SIZE)} />
        {overdue.length > 0 && <details className="wd-overdue"><summary><Icon name="clock" />Lejárt egyeztetések · {overdue.length}</summary>
          <p>Korábbi, még nyitott karbantartások a saját naptárban. A lezárás előtt ellenőrizd a munkalapot és a számlát.</p>
          {overdue.slice(pastStart,pastStart+PAGE_SIZE).map(j => <button key={workKey(j)} type="button" onClick={() => onOpen(j)}><b>{j.name}</b> · {j.date} · {workAddress(j)}</button>)}
          <Pager count={overdue.length} start={pastStart} onPage={setPastPage} /></details>}
      </div>
    </div>
  </section>;
}
