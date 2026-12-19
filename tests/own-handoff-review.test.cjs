const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const modulePath = process.env.PGLITE_MODULE_PATH || path.resolve(".photo-test/node_modules/@electric-sql/pglite");

test("former handoffs return only the active source owner's installation IDs, without partner records", {
  skip: !fs.existsSync(modulePath) && "Set PGLITE_MODULE_PATH to the isolated PGlite package"
}, async () => {
  const { PGlite } = require(modulePath);
  const db = new PGlite();
  const read = file => fs.readFileSync(file,"utf8");
  const source="10000000-0000-0000-0000-000000000001", target="10000000-0000-0000-0000-000000000002";
  const owner="90000000-0000-0000-0000-000000000001", partner="90000000-0000-0000-0000-000000000002";
  const admin="90000000-0000-0000-0000-000000000003", install="40000000-0000-0000-0000-000000000001";
  const grant="60000000-0000-0000-0000-000000000001";
  const readAs = async (id, ws = source, role="authenticated") => {
    await db.exec("set role " + role);
    try {
      await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
      return (await db.query("select public.list_own_handoff_reviews($1) ids",[ws])).rows[0].ids;
    } finally { await db.exec("reset role"); }
  };
  try {
    await db.exec(read("tests/fixtures/schema.sql"));
    await db.exec(`
      create role service_role;
      create table auth.users(id uuid primary key,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
      create table public.workspaces(id uuid primary key,owner_user_id uuid,active boolean);
      alter table workspace_members add column role text not null default 'owner';
      alter table appointments add column maintenance_origin text default 'own',add column maintenance_opt_out boolean default false;
      create table shared_maintenance_grants(id uuid primary key, source_workspace_id uuid, target_workspace_id uuid, target_user_id uuid,
        scope text, cutoff_date date, created_at timestamptz, revoked_at timestamptz);
      create table shared_maintenance_handoffs(grant_id uuid, source_workspace_id uuid, target_workspace_id uuid, source_installation_id uuid,
        target_installation_id uuid, accepted_order_by uuid);
      insert into auth.users values('${owner}',now(),null,null),('${partner}',now(),null,null),('${admin}',now(),null,null);
      insert into workspaces values('${source}','${owner}',true),('${target}','${partner}',true);
      insert into workspace_members values('${source}','${admin}',true,'admin');
      update appointments set status='Lezárva',scheduled_date=current_date-300 where id='${install}';
      insert into shared_maintenance_grants values('${grant}','${source}','${target}','${partner}','historical_installations',current_date,now(),null);
      insert into shared_maintenance_handoffs values('${grant}','${source}','${target}','${install}',gen_random_uuid(),'${partner}');
    `);
    await db.exec(read("docs/sql/20261011_SHARED_MAINTENANCE_ACCESS.sql").match(/create or replace function public.shared_maintenance_member[\s\S]*?\$\$;/)[0]);
    const migration = read("docs/sql/20261219_OWN_HANDOFF_REVIEW.sql");
    await db.exec(migration); await db.exec(migration);
    assert.deepEqual(await readAs(owner), []);
    await db.exec(`update workspace_members set active=false where user_id='${partner}'`);
    assert.deepEqual(await readAs(owner), [install]);
    for (const id of [partner,admin,""]) assert.deepEqual(await readAs(id), []);
    assert.deepEqual(await readAs(owner,target), []);
    for (const role of ["anon","service_role"]) await assert.rejects(readAs(owner,source,role),e=>e.code==="42501");
    await db.exec(`update workspace_members set active=true where user_id='${partner}'; update shared_maintenance_grants set revoked_at=now()`);
    assert.deepEqual(await readAs(owner), [install]);
    await db.exec(`update appointments set maintenance_opt_out=true where id='${install}'`);
    assert.deepEqual(await readAs(owner), []);
    await db.exec(`update appointments set maintenance_opt_out=false where id='${install}'; update auth.users set banned_until=now()+interval '1 hour' where id='${owner}'`);
    assert.deepEqual(await readAs(owner), []);
    await db.exec(`update auth.users set banned_until=null; update workspace_members set active=false where user_id='${owner}'`);
    assert.deepEqual(await readAs(owner), []);
    assert.equal((await db.query("select has_table_privilege('authenticated','public.shared_maintenance_handoffs','SELECT') can_read")).rows[0].can_read,false);
  } finally {await db.close();}
});
