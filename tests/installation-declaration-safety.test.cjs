const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { harness } = require("./helpers.cjs");
const h = harness();
const reports = h.load("src/lib/alinflow/work-report.ts");
const appointments = h.load("src/lib/alinflow/appointments.ts");
const customer = { id:"customer", activeAppointmentId:"work", appointmentType:"installation" };
const report = { id:"report", customerId:"customer", appointmentId:"work", appointmentType:"installation",
  signedAt:"2026-12-01T10:00:00Z", signatureDataUrl:"synthetic" };
const declaration = { ...report, id:"declaration", workReportId:"report" };

test("only a matching persisted signed declaration completes the installation checklist", () => {
  const marker = { worksheet:true, signature:true, nkvh:true, alinInvoice:true, amovaInvoice:true,
    purchaseDeclaration:true, completedAt:{purchaseDeclaration:"previous"} };
  const effective = rows => h.functions(["effectiveChecklistFor", "workScopeKey","documentsForCustomerScope"], {
    ...reports, ...appointments, selected:customer, workReportsByCustomer:{report}, documentsByCustomer:{},
    workChecklistsByCustomer:{"customer:work":marker}, EMPTY_WORK_CHECKLIST:{}, statusMeansSent:()=>false,
    purchaseDeclarationsByCustomer:{customer:rows}
  }).effectiveChecklistFor(customer);
  for (const patch of [null,{id:""},{signedAt:undefined},{signedAt:"2025-01-01"},{customerId:"other"},
      {appointmentId:"other"},{workReportId:"other"},{signatureDataUrl:"changed"}]) {
    const state = effective(patch ? [{...declaration,...patch}] : []);
    assert.ok(state.worksheet && state.signature && state.alinInvoice && state.amovaInvoice && state.nkvh);
    assert.equal(state.purchaseDeclaration, false);
    assert.equal(state.completedAt.purchaseDeclaration, undefined);
  }
  assert.equal(effective([declaration]).purchaseDeclaration,true);
  assert.equal(effective([declaration]).completedAt.purchaseDeclaration,report.signedAt);
  assert.equal(marker.completedAt.purchaseDeclaration, "previous");
});

const modulePath = process.env.PGLITE_MODULE_PATH || path.resolve(".photo-test/node_modules/@electric-sql/pglite");
test("a missing or stale signed declaration rejects full closure without changing inventory or old work", {
  skip: !fs.existsSync(modulePath) && "Set PGLITE_MODULE_PATH to the isolated PGlite package"
}, async () => {
  const { PGlite } = require(modulePath);
  const db = new PGlite();
  const read = file => fs.readFileSync(file,"utf8");
  const ws = "10000000-0000-0000-0000-000000000001", work = "40000000-0000-0000-0000-000000000001";
  const old = "40000000-0000-0000-0000-000000000003";
  const snapshot = async () => (await db.query(`select
    (select jsonb_agg(a order by id) from appointments a) as appointments,
    (select jsonb_agg(i) from inventory_stock i) as stock,
    (select jsonb_agg(r order by id) from work_reports r) as reports,
    (select jsonb_agg(d order by id) from documents d) as documents`)).rows[0];
  const finish = () => db.query("select * from complete_installation($1,$2,'Lezárva',$3,'[]'::jsonb)",
    [work,ws,JSON.stringify({materials:[],overrides:{}})]);
  try {
    await db.exec(read("tests/fixtures/schema.sql"));
    await db.exec(read("docs/sql/20260906_AUDIT_DATA_SAFETY.sql"));
    await db.exec(`alter table work_reports add column signed_at timestamptz;
      create table purchase_declarations(workspace_id uuid,customer_id uuid,work_report_id uuid,appointment_id uuid,
        signed_at timestamptz, signature_data_url text);
      grant select,update on purchase_declarations to authenticated;
      insert into work_reports(workspace_id,customer_id,appointment_id,appointment_type,signed_at,signature_data_url)
        select workspace_id,customer_id,id,'installation',now(),'synthetic' from appointments where id='${work}'`);
    const before = await snapshot();
    const migration = read("docs/sql/20261219_SIGNED_INSTALLATION_CLOSURE.sql");
    await db.exec(migration); await db.exec(migration);
    assert.deepEqual(await snapshot(),before);
    await db.exec("set role authenticated; select set_config('request.jwt.claim.sub','90000000-0000-0000-0000-000000000001',false)");
    await db.query("update appointments set status='Lezárva' where id=$1",[old]);
    await assert.rejects(finish(), e => e.code === "PT409");
    assert.deepEqual(await snapshot(),before);
    await db.exec("reset role");
    await db.query("insert into purchase_declarations select workspace_id,customer_id,id,appointment_id,signed_at,'old' from work_reports where appointment_id=$1",[work]);
    await db.exec("set role authenticated");
    await assert.rejects(finish(), e => e.code === "PT409");
    assert.deepEqual(await snapshot(),before);
    await db.exec("update purchase_declarations set signature_data_url='synthetic'");
    await finish(); await finish();
    assert.equal((await snapshot()).stock[0].stock,8);
  } finally { await db.close(); }
});
