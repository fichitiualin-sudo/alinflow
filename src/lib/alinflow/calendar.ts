import type { CalendarMode, Customer } from "./types";
import { pad, todayIso } from "./format";
import { appointmentDurationMinutes, firstAppointmentTime } from "./appointments";
import { googleCalendarDetails } from "./google-calendar-event";
import { normalizeManualCalendarEmail } from "./workspace-settings";

export function weekStart(d: Date) {
  const x = new Date(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

export function stepCalendarDate(date: Date, mode: CalendarMode, direction: number) {
  const next = new Date(date);
  if (mode === "week") next.setDate(next.getDate() + 7 * direction);
  else {
    // Setting the month while still on the 31st can skip all of February.
    next.setMonth(next.getMonth() + direction, 1);
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(date.getDate(), last));
  }
  return next;
}

export function calendarDays(mode: CalendarMode, date: Date) {
  const month = mode === "month";
  const first = month ? new Date(date.getFullYear(), date.getMonth(), 1) : date;
  const start = weekStart(first);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const count = month ? Math.ceil(((first.getDay() + 6) % 7 + last.getDate()) / 7) * 7 : 7;
  return Array.from({ length: count }, (_, index) => {
    const d = new Date(start);
    d.setDate(start.getDate() + index);
    return { d, current: !month || d.getMonth() === date.getMonth() };
  });
}

export function calLabel(mode: CalendarMode, d: Date) {
  if (mode === "month") return `${d.getFullYear()}. ${pad(d.getMonth() + 1)}`;
  const a = weekStart(d);
  const b = new Date(a);
  b.setDate(a.getDate() + 6);
  return `${a.getFullYear()}. ${pad(a.getMonth() + 1)}.${pad(a.getDate())} – ${pad(b.getMonth() + 1)}.${pad(b.getDate())}`;
}

function compactCalendarDate(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${y}${m}${d}T${h}${min}00`;
}

function parseCalendarTime(value?: string) {
  const firstTime = firstAppointmentTime(value);
  const [hour, minute] = firstTime.split(":").map(Number);
  return { hour: Number.isFinite(hour) ? hour : 8, minute: Number.isFinite(minute) ? minute : 0 };
}

export function googleCalendarHref(customer: Customer, targetEmail?: string) {
  const dateIso = customer.date || todayIso();
  const { hour, minute } = parseCalendarTime(customer.time);
  const start = new Date(`${dateIso}T00:00:00`);
  start.setHours(hour, minute, 0, 0);
  const end = new Date(start);
  const durationMinutes = appointmentDurationMinutes(customer.appointmentType, customer.quoteItems, customer.time);
  end.setMinutes(end.getMinutes() + durationMinutes);

  const details = googleCalendarDetails(customer);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: details.summary,
    dates: `${compactCalendarDate(start)}/${compactCalendarDate(end)}`,
    ctz: "Europe/Budapest",
    details: details.description,
    location: details.location,
  });

  const calendarEmail = normalizeManualCalendarEmail(targetEmail);
  if (calendarEmail) {
    params.set("authuser", calendarEmail);
    params.set("src", calendarEmail);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
