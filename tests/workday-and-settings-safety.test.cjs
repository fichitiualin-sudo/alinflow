const test = require("node:test");
const assert = require("node:assert/strict");
const { harness, database, source } = require("./helpers.cjs");
const h = harness();
const { workKey, workWeek, workdayRows, outstandingVisits, equipmentForVisit, fieldWorkDone,
  nextVisit, nextVisitDate, visitHeading, workTime, workAddress, locationOf, savedVisitMaterials } = h.load("src/lib/alinflow/workday.ts");
const settings = h.load("src/lib/alinflow/workspace-settings.ts");
const base = settings.defaultWorkspaceSettings({ id: "ws", name: "Próba" });
const clone = value => JSON.parse(JSON.stringify(value));
const visit = { id:"customer", name:"Teszt Ügyfél", city:"Göd", address:"Minta utca 10.", status:"Időpont foglalva",
  date:"2026-12-19", time:"13:00", appointmentType:"maintenance", activeAppointmentId:"a" };

test("one person, two locations, one cancelled visit: the two jobs remain independently accessible", () => {
  const jobs = [visit, { ...visit, workAddress:"Ősz utca 4.", time:"09:00", activeAppointmentId:"b" },
    { ...visit, appointmentCancelledAt:"2026-11-11", activeAppointmentId:"c" }, { ...visit, status:"Lemondva", activeAppointmentId:"d" }];
  const original = JSON.stringify(jobs);
  assert.deepEqual(Array.from(workdayRows(jobs, visit.date), workKey), ["b","a"]);
  assert.deepEqual(Array.from(workdayRows(jobs, visit.date, "osz"), workKey), ["b"]);
  assert.equal(workWeek(new Date("2026-12-19T12:00:00"), jobs)[5].count, 2);
  assert.equal(h.load("src/lib/alinflow/schedule.ts").appointmentIntervalsForDay(jobs, visit.date).length, 2);
  assert.equal(outstandingVisits(jobs, visit.date).length, 0);
  assert.equal(outstandingVisits([...jobs, { ...visit, status:"Lezárva" }, { ...visit, appointmentType:"survey" }], "2026-12-20").length, 2);
  assert.equal(JSON.stringify(jobs), original);
});

test("the field card follows actual visit times and never routes to a completed installation", () => {
  const at = time => new Date(visit.date + "T" + time + ":00");
  const closed = { ...visit, status:"Lezárva", time:"13:30", activeAppointmentId:"b" };
  const admin = { ...closed, status:"Szerelés kész – admin folyamatban", activeAppointmentId:"c" };
  const next = { ...visit, time:"14:00", activeAppointmentId:"d", workAddress:"Híd utca 5." };
  const untimed = { ...visit, time:"", activeAppointmentId:"e" };
  const rows = workdayRows([closed,next,visit,untimed,admin],visit.date);
  assert.equal(nextVisit(rows,visit.date,at("12:59")),visit);
  assert.equal(visitHeading(visit,true,at("12:59")),"Következő munka");
  assert.equal(visitHeading(visit,true,at("13:00")),"Most esedékes");
  assert.equal(nextVisit(rows,visit.date,at("13:59")),visit);
  assert.equal(nextVisit(rows,visit.date,at("14:00")),next);
  assert.equal(nextVisit(rows,visit.date,at("15:00")),undefined);
  assert.equal(nextVisit(rows,visit.date,new Date("2026-12-20T08:00:00")),undefined);
  assert.equal(rows.filter(fieldWorkDone).length,2);
  assert.equal(visitHeading(admin,false,at("14:00")),"Lezárásra vár");
  assert.equal(workTime(untimed),"");
  assert.equal(workTime(next),"14:00–15:00");
  assert.equal(workAddress(next),"Göd, Híd utca 5.");
  assert.equal(locationOf(next).address,next.workAddress);
});

test("the next workday shortcut skips old, finished and cancelled visits and handles an empty calendar", () => {
  const jobs = [
    { ...visit, date:"2026-12-29" }, { ...visit, date:"2026-12-18" },
    { ...visit, date:"2026-12-20", status:"Lezárva" },
    { ...visit, date:"2026-12-21", appointmentCancelledAt:"2026-12-19" },
    { ...visit, date:"2026-12-22", status:"Lemondva" },
    { ...visit, date:"2026-12-23", status:"Szerelés kész – admin folyamatban" },
    { ...visit, date:"2026-12-24" },
  ];
  assert.equal(nextVisitDate(jobs, "2026-12-16", visit.date).getDate(), 24);
  assert.equal(nextVisitDate(jobs, "2026-12-24", visit.date).getDate(), 29);
  assert.equal(nextVisitDate(jobs, "2026-12-29", visit.date), undefined);
  assert.equal(nextVisitDate([], visit.date, visit.date), undefined);
});

test("field equipment ignores extras, keeps the selected units and never adds alternatives", () => {
  const a = { productId:"", customName:"Minta A", quantity:2 };
  const b = { productId:"", customName:"Minta B", quantity:1 };
  const extra = { ...b, itemType:"extra", customName:"Cső", quantity:4 };
  assert.equal(equipmentForVisit({ ...visit, quoteItems:[a,b,extra] }).count,3);
  const options = equipmentForVisit({ ...visit, quoteItems:[a,b,extra], quotePricingMode:"alternatives" });
  assert.equal(options.count,null);
  assert.equal(options.description,"2 db Minta A vagy 1 db Minta B");
  assert.equal(equipmentForVisit({ ...visit, quoteItems:[extra] }).count,null);
  const linked = { ...visit, maintenanceInstallationIds:["selected"],
    maintenanceInstallations:[{ appointmentId:"selected", quoteItems:[a] },{ appointmentId:"other", quoteItems:[b] }] };
  assert.equal(equipmentForVisit(linked).count,2);
  assert.equal(equipmentForVisit({ ...linked, quoteItems:[b] }).count,1);
});

test("the field list only shows saved installation materials with the existing stock rules", () => {
  const job = { ...visit, appointmentType:"installation", quoteItems:[{ productId:"", customName:"Minta", quantity:2 }],
    materialUsage:{ materials:[
      {name:"Konzol",qty:"450-es konzol",unit:"1 db"}, {name:"Cső",qty:"3",unit:"m"},
      {name:"Kábel",qty:"2,5",unit:"m"}, {name:"Toldó",qty:"1",unit:"db",isExtra:true},
    ], overrides:{ Cső:"8,5" }} };
  const before = JSON.stringify(job);
  assert.deepEqual(clone(savedVisitMaterials(job)),[
    {name:"450-es konzol",quantity:2,unit:"db"},{name:"Cső",quantity:8.5,unit:"m"},
    {name:"Kábel",quantity:5,unit:"m"},{name:"Toldó",quantity:1,unit:"db"},
  ]);
  assert.equal(savedVisitMaterials({ ...job, materialUsage:null }).length,0);
  assert.equal(savedVisitMaterials({ ...job, appointmentType:"maintenance" }).length,0);
  assert.equal(savedVisitMaterials({ ...job, quotePricingMode:"alternatives", quoteItems:[...job.quoteItems,...job.quoteItems] }).length,0);
  assert.equal(savedVisitMaterials({ ...job, materialUsage:{ ...job.materialUsage, overrides:{ Cső:"hibás" } } }).length,0);
  assert.equal(JSON.stringify(job),before);
});

test("classic, workday and complete calendar stay available without duplicated calendar instances", () => {
  assert.match(source, /Klasszikus nézet/);
  assert.match(source, /Munkanap nézet/);
  assert.equal(source.match(/<Calendar workspaceId=/g)?.length, 1);
  for (const feature of ["renderCustomerSearchPanel", "renderDraftNoticePanel", "renderDashboardLeadsPanel", "renderWarehouseQuickView", "renderLeadImportPanel", "FacebookLeadsPanel", "renderQuickAppointmentDialog", "renderQuickAppointmentEmailPrompt"]) assert.ok(source.includes(feature));
});

test("the shared header keeps both layouts next to the theme toggle and saves each preference separately", () => {
  const header = source.match(/<header className="wd-header">([\s\S]+?)<\/header>/)?.[1];
  assert.ok(header);
  assert.match(header, /<div className="wd-display no-print">\s*<ThemeToggle compact \/>\s*<div className="wd-layout-switch" role="group"/);
  assert.equal(header.match(/<ThemeToggle\b/g)?.length, 1);
  const group = header.match(/role="group" aria-label="Kezdőlap nézete">([\s\S]+?)<\/div>/)?.[1];
  assert.ok(group);
  assert.match(group, /type="button" aria-pressed=\{!classicDashboard\} onClick=\{\(\) => changeDashboard\(false\)\}[^>]*>\s*Új nézet/);
  assert.match(group, /type="button" aria-pressed=\{classicDashboard\} onClick=\{\(\) => changeDashboard\(true\)\}[^>]*>\s*Régi nézet/);
  assert.equal((source.match(/<header className="wd-header">/g) || []).length, 1);
  const stored = new Map([["alinflow-theme","light"]]);
  const state = [];
  const { changeDashboard } = h.functions(["changeDashboard"], {
    setClassicDashboard: value => state.push(value),
    localStorage: { setItem: (key, value) => stored.set(key, value) },
  });
  changeDashboard(true);
  assert.equal(stored.get("alinflow-layout"), "classic");
  changeDashboard(false);
  assert.deepEqual(state, [true, false]);
  assert.deepEqual([...stored], [["alinflow-theme", "light"], ["alinflow-layout", "workday"]]);
});

test("disjoint settings changes are merged at field level without dropping unknown or newer properties", () => {
  const latest = clone(settings.workspaceSettingsToRow(base,"ws"));
  latest.company_profile.website = "https://example.invalid";
  latest.company_profile.futureField = { retained:true };
  const draft = clone(base);
  draft.companyProfile.phone = "+36 00 000 0000";
  const original = JSON.stringify(latest);
  const { patch, conflicts } = settings.settingsEditPatch(base,draft,latest,base,"ws","user");
  assert.equal(conflicts.length,0);
  assert.deepEqual(clone(patch.company_profile),{ ...latest.company_profile, phone:draft.companyProfile.phone });
  assert.equal(patch.document_settings,undefined);
  assert.equal(patch.quote_settings,undefined);
  assert.ok(Date.parse(patch.updated_at)>Date.parse(latest.updated_at));
  assert.equal(JSON.stringify(latest),original);
  latest.company_profile.phone = "+36 00 000 0001";
  assert.equal(settings.settingsEditPatch(base,draft,latest,base,"ws","user").conflicts.length,1);
});

test("no silent settings overwrite if a third edit arrives between read and save", async () => {
  const latest = settings.workspaceSettingsToRow(base,"ws");
  const draft = clone(base);draft.companyProfile.displayName = "Módosított";
  const messages=[], writes=[];
  const f=h.functions(["saveWorkspaceSettings"],{ ...settings, workspaceSettings:base, user:{id:"u"}, activeWorkspace:{id:"ws",name:"Próba"},
    currentWorkspaceId:()=>"ws", beginAction:()=>true,endAction:()=>{},setWorkspaceSettings:()=>assert.fail("no saved state"),
    setWorkspaceSettingsSchemaAvailable:()=>{}, setWorkspaceSettingsBusy:()=>{}, setWorkspaceSettingsMessage:()=>{},
    setMessage:(msg,tone)=>messages.push([msg,tone]),isMissingWorkspaceSettingsSchemaError:()=>false,
    supabase:database(op=>{
      if(op.method==="select")return {data:latest,error:null};
      writes.push(op);return {data:null,error:null};
    })});
  await f.saveWorkspaceSettings(draft);
  assert.equal(writes.length,1); assert.equal(writes[0].method,"update");
  assert.equal(writes[0].filters.updated_at,latest.updated_at);assert.equal(writes[0].filters.workspace_id,"ws");
  assert.equal(messages.at(-1)[1],"error");assert.match(messages.at(-1)[0],/Időközben/);
});
