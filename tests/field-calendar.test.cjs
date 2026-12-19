const test = require("node:test");
const assert = require("node:assert/strict");
const { harness, source } = require("./helpers.cjs");
const h = harness();
const { calendarDays, stepCalendarDate } = h.load("src/lib/alinflow/calendar.ts");
const { iso } = h.load("src/lib/alinflow/format.ts");

test("the dashboard starts in week mode and restores it when returning from another screen", () => {
  assert.match(source, /useState<CalendarMode>\("week"\)/);
  assert.match(source, /if\s*\(view === "dashboard"[^)]*\)\s*\{\s*setMode\("week"\)/);
});

test("month navigation clamps the selected day without skipping February or changing the input", () => {
  for (const [from, direction, expected] of [
    ["2026-01-31", 1, "2026-02-28"],
    ["2024-01-31", 1, "2024-02-29"],
    ["2024-03-31", -1, "2024-02-29"],
    ["2026-12-31", 1, "2027-01-31"],
    ["2027-01-03", -1, "2026-12-03"],
  ]) {
    const date = new Date(from + "T23:15:00");
    const original = date.getTime();
    assert.equal(iso(stepCalendarDate(date, "month", direction)), expected);
    assert.equal(date.getTime(), original);
  }
});

function assertGrid(mode, selected, length, first) {
  const date = new Date(selected + "T00:15:00");
  const original = date.getTime();
  const days = calendarDays(mode, date);
  assert.equal(date.getTime(), original);
  assert.equal(days.length, length);
  assert.equal(days[0].d.getDay(), 1);
  assert.equal(days.at(-1).d.getDay(), 0);
  assert.equal(days.filter(({ d }) => iso(d) === selected).length, 1);
  const expected = new Date(first + "T12:00:00");
  for (const { d, current } of days) {
    assert.equal(iso(d), iso(expected));
    assert.equal(current, mode === "week" || iso(d).slice(0, 7) === selected.slice(0, 7));
    expected.setDate(expected.getDate() + 1);
  }
}

test("calendar grids include the selected date and only complete Monday–Sunday rows", () => {
  assertGrid("week", "2027-01-03", 7, "2026-12-28");
  assertGrid("month", "2021-02-14", 28, "2021-02-01");
  assertGrid("month", "2024-02-29", 35, "2024-01-29");
  assertGrid("month", "2026-08-31", 42, "2026-07-27");
  assertGrid("month", "2027-01-01", 35, "2026-12-28");
});

test("Budapest clock changes never shift the selected weekday or duplicate a calendar date", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "Europe/Budapest";
    for (const [from, expected] of [
      ["2026-03-22T23:30:00", "2026-03-29"],
      ["2026-10-22T00:15:00", "2026-10-29"],
      ["2026-12-29T13:00:00", "2027-01-05"],
    ]) {
      const date = new Date(from);
      const original = date.getTime();
      const next = stepCalendarDate(date, "week", 1);
      assert.equal(iso(next), expected);
      assert.equal(iso(stepCalendarDate(next, "week", -1)), from.slice(0, 10));
      assert.equal(date.getTime(), original);
    }
    assertGrid("month", "2026-03-29", 42, "2026-02-23");
    assertGrid("month", "2026-10-25", 35, "2026-09-28");
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

const { Calendar } = harness({ URLSearchParams }, {
  react: { useMemo: run => run(), useLayoutEffect() {}, useRef: current => ({current}), useState: initial => [initial,() => {}] },
  "react/jsx-runtime": require("react/jsx-runtime"),
  "@/components/alinflow/AppointmentSmsReminders": { AppointmentSmsRemindersButton: "sms-test" },
}).load("src/components/alinflow/CalendarPanel.tsx");

function descendants(node) {
  if (Array.isArray(node)) return node.flatMap(descendants);
  if (!node || typeof node !== "object") return [];
  if (typeof node.type === "function") return descendants(node.type(node.props));
  return [node, ...descendants(node.props?.children)];
}

function fieldView(mode) {
  const events = [];
  const selected = new Date();
  selected.setDate(selected.getDate() + 3);
  const day = iso(selected);
  const saved = { id:"customer", name:"Minta", address:"Első cím", status:"Időpont foglalva",
    date:day, time:"13:00", appointmentType:"installation", activeAppointmentId:"manual", quoteItems:[] };
  const morning = { ...saved, time:"08:00", appointmentType:"maintenance", activeAppointmentId:"managed", workAddress:"Másik cím" };
  const input = {
    mode, date:selected, customers:[saved, morning], userId:"test", workspaceId:"workspace",
    onBrowse: value => events.push(["browse",iso(value)]), onCreate: value => events.push(["create",value]),
    onOpen: job => events.push(["open",job.activeAppointmentId]), onMode: value => events.push(["mode",value]),
    onStep: direction => events.push(["step",direction]), managedCalendarAppointmentIds:new Set(["managed"]),
    googleCalendar: {connected:true,status:"connected",pending:0},
  };
  const tree = descendants(Calendar(input));
  const byClass = name => tree.filter(node => (node.props.className || "").split(" ").includes(name));
  return { tree, day, events, byClass };
}

test("field calendar browsing cannot create an appointment, the explicit action uses the selected day", () => {
  for (const mode of ["week","month"]) {
    const { day, byClass, events } = fieldView(mode);
    const dates = byClass("fc-date");
    assert.equal(dates.filter(d => d.props["aria-pressed"]).length,1);
    assert.deepEqual(events,[]);
    const different = dates.find(d => d.props["data-date"] !== day);
    different.props.onClick();
    assert.deepEqual(events,[["browse",different.props["data-date"]]]);
    // No parent rerender in this fixture, so the active day is still the input date.
    descendants(byClass("fc-details")[0]).find(n => n.type === "button").props.onClick();
    assert.deepEqual(events.at(-1),["create",day]);
  }
});

test("field calendar keeps both work sites, correct SMS recipients and Google sync in the selected agenda", () => {
  for (const mode of ["week","month"]) {
    const { tree, byClass, events } = fieldView(mode);
    const cards = byClass("fc-visit");
    assert.deepEqual(cards.map(x => x.key),["managed","manual"]);
    for (const card of cards) {
      const nodes = descendants(card);
      const reminders = nodes.filter(x => x.type === "sms-test");
      assert.equal(reminders.length,1);
      const sms = reminders[0].props;
      assert.deepEqual([sms.userId,sms.workspaceId,sms.customerId,sms.appointmentId],["test","workspace","customer",card.key]);
      assert.equal(nodes.filter(x => x.type === "a").length,Number(mode === "week" && card.key === "manual"));
    }
    assert.equal(tree.filter(x => x.type === "sms-test" && !x.props.calendarCard).length,1);
    byClass("fc-open")[0].props.onClick();
    assert.deepEqual(events,[["open","managed"]]);
    if (mode === "week") {
      byClass("fc-mini")[1].props.onClick();
      assert.deepEqual(events.at(-1),["open","manual"]);
    }
  }
});
