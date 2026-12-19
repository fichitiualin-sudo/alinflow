import type { Customer } from "./types";
import { appointmentInterval, normalizeAppointmentType } from "./appointments";
import { displayAddress, iso } from "./format";
import { weekStart } from "./calendar";

export const workKey = (job: Customer) => job.activeAppointmentId || `customer:${job.id}`;
export const locationOf = (job: Customer) => ({ ...job, address: job.workAddress || job.address });
export const workAddress = (job: Customer) => displayAddress(locationOf(job));
const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function workdayRows(jobs: Customer[], day: string, search = "") {
  const term = fold(search);
  return jobs.filter(j => j.date === day && !j.appointmentCancelledAt && j.status !== "Lemondva"
    && (!term || fold(`${j.name} ${workAddress(j)}`).includes(term)))
    .sort((a,b) => (appointmentInterval(a)?.start ?? 1441) - (appointmentInterval(b)?.start ?? 1441)
      || a.name.localeCompare(b.name, "hu"));
}

export function outstandingVisits(jobs: Customer[], today: string) {
  return jobs.filter(j => j.date && j.date < today && !j.appointmentCancelledAt
    && normalizeAppointmentType(j.appointmentType) === "maintenance"
    && (j.status === "Időpont foglalva" || j.status === "Szerelés folyamatban"))
    .sort((a,b) => a.date!.localeCompare(b.date!) || (a.time || "").localeCompare(b.time || ""));
}

export function workWeek(date: Date, jobs: Customer[]) {
  const first = weekStart(date);
  const counts = new Map<string, number>();
  for (const j of jobs) if (j.date && j.status !== "Lemondva" && !j.appointmentCancelledAt) {
    counts.set(j.date, (counts.get(j.date) || 0) + 1);
  }
  return Array.from({ length: 7 }, (_, index) => {
    const d = new Date(first);
    d.setDate(first.getDate() + index);
    return { date: d, key: iso(d), count: counts.get(iso(d)) || 0 };
  });
}
