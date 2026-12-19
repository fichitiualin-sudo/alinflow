const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const pg = process.env.PGLITE_MODULE_PATH || path.resolve(".photo-test/node_modules/@electric-sql/pglite");

test("signed edits retain exactly one active report and an inaccessible, transactional copy of the old version", {
  skip: !fs.existsSync(pg) && "Set PGLITE_MODULE_PATH for local PostgreSQL"
}, async () => {
  const { PGlite } = require(pg);
  const db = new PGlite();
  const script = fs.readFileSync("docs/sql/20261219_SIGNED_WORK_REPORT_REVISIONS.sql", "utf8");
  const snapshots = async () => (await db.query("select * from alinflow_report_archive.signed_revisions order by recorded_at")).rows;
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create function auth.uid() returns uuid language sql stable as $uid$ select '10000000-0000-4000-8000-000000000001'::uuid $uid$;
      create table workspace_members(workspace_id uuid, user_id uuid, active boolean);
      insert into workspace_members values ('20000000-0000-4000-8000-000000000002',auth.uid(),true);
      create table work_reports(id uuid primary key,workspace_id uuid,customer_id uuid, signed_at timestamptz, signature_data_url text, note text, updated_at timestamptz);
      grant select,update on work_reports to authenticated;
      insert into work_reports select gen_random_uuid(),workspace_id,gen_random_uuid(),now(),'signed','first',now() from workspace_members;`);
    const report = async () => (await db.query("select to_jsonb(w) as record from public.work_reports w")).rows;
    const before = await report();
    await db.exec(script);await db.exec(script);
    assert.deepEqual(await report(),before);assert.equal((await snapshots()).length,0);
    await db.exec("set role authenticated;update work_reports set updated_at=clock_timestamp();reset role;");
    assert.equal((await snapshots()).length,0);
    const original = await report();
    await db.exec("begin; update work_reports set note='rollback'; rollback;");
    assert.equal((await snapshots()).length,0); assert.deepEqual(await report(),original);
    await db.exec("set role authenticated; update work_reports set note='second',signed_at=null,signature_data_url=null;");
    await assert.rejects(snapshots,/permission denied/);
    await assert.rejects(db.exec("delete from alinflow_report_archive.signed_revisions"),/permission denied/);
    await db.exec("reset role; update work_reports set note='edited draft';");
    const rows = await snapshots();
    assert.equal(rows.length,1);assert.deepEqual(rows[0].previous_row,original[0].record);
    const after = await report();
    assert.equal(after.length,1);assert.equal(after[0].record.id,original[0].record.id);assert.equal(after[0].record.note,"edited draft");
    await db.exec("set role anon");
    await assert.rejects(snapshots,/permission denied/);
  } finally { await db.close(); }
});
