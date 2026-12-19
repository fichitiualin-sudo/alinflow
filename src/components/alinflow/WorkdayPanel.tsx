"use client";

import { useMemo, useState } from "react";
import type { Customer } from "@/lib/alinflow/types";
import { appointmentInterval, appointmentTimeRangeLabel, appointmentTypeLabel } from "@/lib/alinflow/appointments";
import { iso, mapsHref, telHref, todayIso } from "@/lib/alinflow/format";
import { climateSummary } from "@/lib/alinflow/products";
import { locationOf, outstandingVisits, workAddress, workdayRows, workKey, workWeek } from "@/lib/alinflow/workday";

const paths = {
  calendar: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2m2-3v6m10-6v6M3 11h18m-13 5h2m4 0h2",
  day: "M4 5h16M4 12h16M4 19h16M7 3v4m9 3v4m-6 3v4",
  quotes: "M6 3h8l5 5v13H5V3h1m8 0v6h5M9 13h6m-6 4h4",
  stock: "m3 7 9-5 9 5v10l-9 5-9-5V7m0 0 9 5 9-5m-9 5v10M7 5l9 5",
  search: "M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0m-2 6 5 5",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-9-5v5l3 2",
  pin: "M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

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

export function WorkdayPanel({ jobs, date, onDate, onOpen, onNew, onHistory, onStock, loading }: WorkdayProps) {
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState("");
  const [page, setPage] = useState(0);
  const [pastPage, setPastPage] = useState(0);
  const day = iso(date), today = todayIso();
  const week = useMemo(() => workWeek(date, jobs), [date, jobs]);
  const rows = useMemo(() => workdayRows(jobs, day, query), [jobs, day, query]);
  const overdue = useMemo(() => outstandingVisits(jobs, today), [jobs, today]);
  const start = Math.min(page, Math.max(0, Math.ceil(rows.length/10)-1)) * 10;
  const pastStart = Math.min(pastPage, Math.max(0, Math.ceil(overdue.length/10)-1)) * 10;
  const shown = rows.slice(start, start + 10);
  const minutes = rows.reduce((total, row) => {
    const interval = appointmentInterval(row);
    return total + (interval ? interval.end - interval.start : 0);
  }, 0);
  const now = new Date();
  const selected = shown.find(j => workKey(j) === focus)
    || shown.find(j => j.status !== "Lezárva" && (day !== today || (appointmentInterval(j)?.end ?? 1440) > now.getHours()*60+now.getMinutes()))
    || shown[0];
  function changeDay(next: Date) { setFocus(""); setQuery(""); setPage(0); onDate(next); }
  function shift(n: number) { const other = new Date(date); other.setDate(date.getDate()+n); changeDay(other); }
  function pager(count: number, offset: number, set: (p: number) => void) {
    return count > 10 && <div className="wd-pager"><button type="button" disabled={!offset} onClick={() => set(offset/10-1)}>Előző</button>
      <span>{offset+1}–{Math.min(count,offset+10)} / {count}</span>
      <button type="button" disabled={offset+10>=count} onClick={() => set(offset/10+1)}>Következő</button></div>;
  }
  return <section className="wd" id="munkanap" aria-label="Munkanap">
    <nav aria-label="Gyors elérés" className="wd-nav">
      <a href="#munkanap"><Icon name="day" />Munkanap</a>
      <a href="#teljes-naptar"><Icon name="calendar" />Naptár</a>
      <button type="button" onClick={onHistory}><Icon name="quotes" />Ajánlatok</button>
      <button type="button" onClick={onStock}><Icon name="stock" />Raktár</button>
    </nav>
    <div className="wd-heading">
      <div><h2>{day === today ? "Mai munkák" : "Napi munkák"}</h2><p>{date.toLocaleDateString("hu-HU", { month:"long", day:"numeric", weekday:"long" })}</p></div>
      <div className="wd-tools"><label><Icon name="search" /><input value={query} type="search" aria-label="Keresés a nap munkái között név vagy cím szerint" placeholder="Név vagy cím" onChange={e => { setQuery(e.target.value); setPage(0); setFocus(""); }} /></label>
        <button type="button" className="wd-primary" onClick={() => onNew(day)}>+ Új időpont</button></div>
    </div>
    <div className="wd-grid">
      <div className="wd-paper">
        <div className="wd-weekhead"><h3>{date.toLocaleDateString("hu-HU", { year:"numeric", month:"long" })}</h3>
          <button type="button" aria-label="Előző hét" onClick={() => shift(-7)}>‹</button>
          <button type="button" onClick={() => changeDay(new Date())}>Ma</button>
          <button type="button" aria-label="Következő hét" onClick={() => shift(7)}>›</button></div>
        <div className="wd-week">{week.map((d,i) => <button type="button" key={d.key} aria-pressed={d.key===day} aria-label={d.key+" · "+d.count+" munka"} onClick={() => changeDay(d.date)}>
          {["H","K","Sze","Cs","P","Szo","V"][i]}<b>{d.date.getDate()}</b><span aria-hidden="true">{"•".repeat(Math.min(4,d.count))}</span></button>)}</div>
        <div className="wd-count" role="status"><b>{loading ? "Betöltés…" : rows.length+" munka"}</b>
          {minutes>0 && <span>{Math.floor(minutes/60)} óra{minutes%60 ? " "+minutes%60+" perc" : ""}</span>}</div>
        {shown.map(job => <button className="wd-job" key={workKey(job)} type="button" data-kind={job.appointmentType}
          aria-pressed={workKey(job)===workKey(selected)}
          onClick={() => { if (window.matchMedia("(max-width: 860px)").matches) onOpen(job); else setFocus(workKey(job)); }}>
          <span className="wd-time">{appointmentTimeRangeLabel(job,"—").split("–").map((part,i) => <span key={i}>{part}</span>)}</span>
          <span className="wd-who"><b>{job.name}</b><small>{workAddress(job) || "Nincs megadott cím"}</small>
            <small>{appointmentTypeLabel(job.appointmentType)} · {job.status}</small></span><span aria-hidden="true">›</span>
        </button>)}
        {!loading && !rows.length && <div className="wd-empty">{query ? <>Nincs ilyen munka ezen a napon. <button type="button" onClick={() => setQuery("")}>Keresés törlése</button></> : "Erre a napra még nincs bejegyzett munka."}</div>}
        {pager(rows.length, start, n => { setFocus(""); setPage(n); })}
        {overdue.length > 0 && <details className="wd-overdue"><summary><Icon name="clock" />Lejárt egyeztetések · {overdue.length}</summary>
          <p>Korábbi, még nyitott karbantartások a saját naptárban. A lezárás előtt ellenőrizd a munkalapot és a számlát.</p>
          {overdue.slice(pastStart,pastStart+10).map(j => <button key={workKey(j)} type="button" onClick={() => onOpen(j)}><b>{j.name}</b> · {j.date} · {workAddress(j)}</button>)}
          {pager(overdue.length,pastStart,setPastPage)}</details>}
      </div>
      <aside className="wd-paper wd-focus" aria-live="polite">
        {selected ? <><div className="wd-state"><span>{selected.status}</span><b>{appointmentTimeRangeLabel(selected)}</b></div>
          <h3>{selected.name}</h3><p className="wd-address"><Icon name="pin" />{workAddress(selected) || "Nincs megadott cím"}</p>
          <div className="wd-info"><strong>{appointmentTypeLabel(selected.appointmentType)}</strong>
            <p>{climateSummary(selected.quoteItems)}</p></div>
          {selected.notes && <div className="wd-info"><strong>Jegyzet</strong><p>{selected.notes}</p></div>}
          <div className="wd-shortcuts">
            {selected.phone && <a href={telHref(selected.phone)}>Telefonhívás</a>}
            {workAddress(selected) && <a href={mapsHref(locationOf(selected))} target="_blank" rel="noopener noreferrer">Útvonalterv ↗︎</a>}</div>
          <button type="button" className="wd-primary" onClick={() => onOpen(selected)}>Munka megnyitása →</button></> :
          <><h3>{loading ? "Betöltés…" : "Nincs kiválasztott munka"}</h3><p>Válassz másik napot vagy nyisd meg a teljes naptárat.</p><a href="#teljes-naptar">Heti és havi naptár →</a></>}
      </aside>
    </div>
  </section>;
}
