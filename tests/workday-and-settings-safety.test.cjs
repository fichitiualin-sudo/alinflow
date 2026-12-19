const test = require("node:test");
const assert = require("node:assert/strict");
const { harness, database, source } = require("./helpers.cjs");
const h = harness();
const { workKey, workWeek, workdayRows, outstandingVisits } = h.load("src/lib/alinflow/workday.ts");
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

test("classic, workday and complete calendar stay available without duplicated calendar instances", () => {
  assert.match(source, /Klasszikus nézet/);
  assert.match(source, /Munkanap nézet/);
  assert.equal(source.match(/<Calendar workspaceId=/g)?.length, 1);
  for (const feature of ["renderCustomerSearchPanel", "renderDraftNoticePanel", "renderDashboardLeadsPanel", "renderWarehouseQuickView", "renderLeadImportPanel", "FacebookLeadsPanel", "renderQuickAppointmentDialog", "renderQuickAppointmentEmailPrompt"]) assert.ok(source.includes(feature));
});

test("the shared header offers both layouts and switching back saves only the display preference", () => {
  const header = source.match(/<header className="wd-header">([\s\S]+?)<\/header>/)?.[1];
  assert.ok(header);
  const group = header.match(/role="group" aria-label="Kezdőlap nézete">([\s\S]+?)<\/div>/)?.[1];
  assert.ok(group);
  assert.match(group, /type="button" aria-pressed=\{!classicDashboard\} onClick=\{\(\) => changeDashboard\(false\)\}[^>]*>\s*Új nézet/);
  assert.match(group, /type="button" aria-pressed=\{classicDashboard\} onClick=\{\(\) => changeDashboard\(true\)\}[^>]*>\s*Klasszikus/);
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
