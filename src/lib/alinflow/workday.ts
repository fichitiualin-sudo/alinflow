import type { Customer } from "./types";
import { appointmentInterval, appointmentTimeRangeLabel, normalizeAppointmentType } from "./appointments";
import { displayAddress, iso } from "./format";
import { weekStart } from "./calendar";
import { climateQuoteItems, climateSummary, isQuoteAlternatives, itemName, itemQuantity } from "./products";
import { smsReminderDeviceCount } from "./sms-reminders";
import { stockMaterialQuantities } from "./materials";

export const workKey = (job: Customer) => job.activeAppointmentId || `customer:${job.id}`;
export const locationOf = (job: Customer) => ({ ...job, address: job.workAddress || job.address });
export const workAddress = (job: Customer) => displayAddress(locationOf(job));
export const workTime = (job: Customer) => appointmentInterval(job) ? appointmentTimeRangeLabel(job) : "";
const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function equipmentForVisit(job: Customer) {
  const items = climateQuoteItems(job.quoteItems);
  if (isQuoteAlternatives(job.quotePricingMode) && items.length > 1) {
    return { count: null, description: items.map(item => `${itemQuantity(item)} db ${itemName(item)}`).join(" vagy ") };
  }
  const count = smsReminderDeviceCount(job);
  return { count: count || null, description: items.length ? climateSummary(items) : count ? `${count} klíma` : "" };
}

// Show only a saved, unambiguous work list. Do not synthesise a shopping list
// from catalogue defaults or multiply the materials of alternative offers.
export function savedVisitMaterials(job: Customer) {
  const usage = job.materialUsage;
  if (normalizeAppointmentType(job.appointmentType) !== "installation" || !Array.isArray(usage?.materials)
      || !usage.materials.length || !climateQuoteItems(job.quoteItems).length
      || (isQuoteAlternatives(job.quotePricingMode) && job.quoteItems.length > 1)) return [];
  try {
    const units = new Map(usage.materials.map(m => m.name === "Konzol" ? [m.qty, "db"] : [m.name, m.unit]));
    return stockMaterialQuantities(job.quoteItems, usage).map(({ name, quantity }) => ({
      name, quantity, unit: units.get(name) || "",
    }));
  } catch {
    // One invalid amount makes the list unreliable. The original job remains accessible.
    return [];
  }
}

export function fieldWorkDone(job: Customer) {
  return job.status === "Lezárva" || job.status === "Szerelés kész – admin folyamatban";
}

export function nextVisitDate(jobs: Customer[], day: string, today: string) {
  let first = "";
  for (const job of jobs) {
    if (!job.date || job.date <= day || job.date < today || (first && job.date >= first)) continue;
    if (job.appointmentCancelledAt || job.status === "Lemondva" || fieldWorkDone(job)) continue;
    first = job.date;
  }
  return first ? new Date(first + "T12:00:00") : undefined;
}

// Only an unfinished, timed visit can be the next stop. Keep earlier jobs
// accessible for review even when no further visits are scheduled.
export function nextVisit(rows: Customer[], day: string, now: Date) {
  const today = iso(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  if (day < today) return undefined;
  return rows.find(job => {
    const time = appointmentInterval(job);
    return !fieldWorkDone(job) && time && (day > today || time.end > minute);
  });
}

export function visitHeading(job: Customer, recommended: boolean, now: Date) {
  if (job.status === "Lezárva") return "Lezárt munka";
  if (fieldWorkDone(job)) return "Lezárásra vár";
  const time = appointmentInterval(job);
  if (!recommended || !time) return "Kiválasztott munka";
  const minute = now.getHours() * 60 + now.getMinutes();
  return job.date === iso(now) && time.start <= minute && minute < time.end ? "Most esedékes" : "Következő munka";
}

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
