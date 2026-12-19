const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const modulePath = process.env.PGLITE_MODULE_PATH || path.resolve(".photo-test/node_modules/@electric-sql/pglite");

test("local SQL protects whole appointment intervals, retries, quote edits and existing records", {
  skip: !fs.existsSync(modulePath) && "Set PGLITE_MODULE_PATH to the isolated PGlite package",
}, async () => {
  const { PGlite } = require(modulePath);
  const db = new PGlite();
  const read = file => fs.readFileSync(file, "utf8");
  const ws = "10000000-0000-0000-0000-000000000001", user = "90000000-0000-0000-0000-000000000001";
  const customer = "20000000-0000-0000-0000-000000000001";
  const first = "40000000-0000-0000-0000-000000000001", quote = "30000000-0000-0000-0000-000000000001";
  const save = async (time, date = "2026-09-06", id = null, type = "survey", q = null) =>
    (await db.query("select * from save_appointment_with_resources($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)",
      [id,customer,q,"Synthetic visit",date,time,type,"Időpont foglalva",null,null,user,ws,null])).rows[0].appointment_id;
  const quoteSave = (quantity, price = 100) => db.query("select save_quote_with_items($1,$2,$3,$4,$5,$6,$7)",
    [ws,quote,customer,first,"Időpont foglalva","",JSON.stringify([
      {product_name:"AC",description:"ac|install_price=0",quantity,unit_price:price},
      {product_name:"Service",description:"|item_type=extra",quantity:20,unit_price:10},
    ])]);
  const expectConflict = (p, hint) => assert.rejects(p, e => e.code === "PT409" && e.message.includes(hint));
  const lines = (count, label = "Accepted AC") => [{ product_name:label, description:"ac|install_price=100", quantity:count, unit_price:650 }];
  const schedule = async (time, date, work, source, items, accept = false, originals = null) =>
    (await db.query("select * from save_scheduled_work($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)",
      [work,customer,source,"Synthetic work",date,time,"installation","Időpont foglalva",null,null,user,ws,null,
        JSON.stringify(items),"quote_pricing_mode:bundle",accept,originals ? JSON.stringify(originals) : null])).rows[0];
  const snapshot = async () => (await db.query(`select
      (select jsonb_agg(a order by id) from appointments a) as appointments,
      (select jsonb_agg(j order by id) from jobs j) as jobs,
      (select jsonb_agg(q order by id) from quotes q) as quotes,
      (select jsonb_agg(i order by id) from quote_items i) as items,
      (select jsonb_agg(r order by id) from work_reports r) as reports`)).rows[0];
  try {
    await db.exec(read("tests/fixtures/schema.sql"));
    await db.exec("alter table appointments add column maintenance_origin text default 'own'");
    await db.exec("alter table quote_items alter column quantity type integer, alter column unit_price type integer, alter column total_price type integer; alter table quotes alter column total_amount type integer");
    await db.exec(read("docs/sql/20260723_ADD_WORKSPACE_ISOLATION.sql").match(/create or replace function public.save_appointment_with_job_mirror[\s\S]*?\$\$;/)[0]);
    await db.exec(read("docs/sql/20260906_AUDIT_DATA_SAFETY.sql"));
    await db.exec(`insert into appointments(workspace_id,customer_id,appointment_type,scheduled_date,scheduled_time,status)
      values ('${ws}','${customer}','survey','2026-09-06','09:00','Időpont foglalva'),
       ('10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','survey','2026-09-06','14:00','Időpont foglalva')`);
    const original = await snapshot();
    const script = read("docs/sql/20261219_APPOINTMENT_INTERVAL_GUARD.sql");
    await db.exec(script); await db.exec(script);
    assert.deepEqual(await snapshot(), original);
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
    await quoteSave(2, 101); // Updating a price is safe even with an older unresolved overlap.
    await save("08:00","2026-09-06",first,"installation",quote);
    await save("07:00");
    const adjacent = await save("14:00");
    const before = await snapshot();
    await expectConflict(save("13:59"), "15:00");
    await expectConflict(save("11:00"), "15:00");
    await expectConflict(save("07:01"), "15:00");
    await expectConflict(save("12:00", "2026-09-06", adjacent), "14:00");
    await expectConflict(quoteSave(3), "15:00");
    assert.deepEqual(await snapshot(), before);
    await db.query("update appointments set cancelled_at=now() where id=$1",[adjacent]);
    await save("14:00");
    const survey = await save("11:00","2026-09-09");
    await expectConflict(save("11:00","2026-09-09"), "12:00");
    assert.equal(await save("11:00","2026-09-09",survey), survey);
    await save("12:00","2026-09-09");
    await expectConflict(save("23:30","2026-09-09"), "nem fér el");
    await db.query("update appointments set status='Lemondva' where id=$1",[survey]);
    await save("11:00","2026-09-09");
    await expectConflict(db.query("update appointments set status='Időpont foglalva' where id=$1",[survey]), "13:00");
    const beforeConflict = await snapshot();
    await expectConflict(schedule("12:00", "2026-09-09", first, quote, lines(1)), "13:00");
    assert.deepEqual(await snapshot(), beforeConflict, "a schedule conflict rolls back the replacement of the original quote");
    const variants = [...lines(1, "A"), ...lines(2, "B")];
    await expectConflict(schedule("12:00","2026-09-09",null,null,lines(1),true,variants), "13:00");
    assert.deepEqual(await snapshot(), beforeConflict, "neither quote survives an unsuccessful atomic booking");
    const moved = await schedule("13:00","2026-09-09",first,quote,[...lines(1,"A"),...lines(1,"B"),...lines(1,"C")]);
    assert.equal(moved.appointment_id, first);
    assert.equal(moved.quote_id, quote);
    await expectConflict(save("21:59","2026-09-09"),"22:00");
    const accepted = await schedule("08:00","2026-09-10",null,null,lines(1),true,variants);
    const result = await snapshot();
    const preserved = result.quotes.find(q=>q.notes==="quote_pricing_mode:alternatives");
    assert.ok(preserved && !preserved.appointment_id && preserved.id !== accepted.quote_id);
    assert.equal(result.items.filter(i=>i.quote_id===preserved.id).length,2);
    assert.equal(result.items.filter(i=>i.quote_id===accepted.quote_id).length,1);
    await expectConflict(schedule("08:00","2026-09-11",null,preserved.id,lines(1)), "több változatot");
    await expectConflict(schedule("08:00","2026-09-11",first,preserved.id,lines(1),true), "megváltozott");
    assert.deepEqual(await snapshot(),result);
    const selected = await schedule("08:00","2026-09-11",null,preserved.id,lines(1,"A"),true);
    assert.notEqual(selected.quote_id,preserved.id);
    assert.deepEqual((await snapshot()).items.filter(i=>i.quote_id===preserved.id),result.items.filter(i=>i.quote_id===preserved.id));
    // Simulate an existing, unresolved work with three alternatives in two open tabs.
    await db.query("update quotes set notes='quote_pricing_mode:alternatives' where id=$1",[quote]);
    const historical = await snapshot();
    await expectConflict(quoteSave(1), "több változatot");
    assert.deepEqual(await snapshot(),historical);
    const picked = await schedule("14:00","2026-09-09",first,quote,lines(1),true);
    assert.notEqual(picked.quote_id,quote);
    const locked = await snapshot();
    await expectConflict(quoteSave(1),"megváltozott");
    await expectConflict(save("13:00","2026-09-09",first,"installation",quote),"megváltozott");
    assert.deepEqual(await snapshot(),locked);
    // Imported historical units need no time. A shared acceptance inserts the
    // mirror first, then attaches its identification quote, even on a busy day.
    await db.query(`insert into appointments(workspace_id,customer_id,appointment_type,status,maintenance_origin,scheduled_date,scheduled_time,legacy_source_key)
      values ($1,$2,'installation','Lezárva','own','2026-09-11',null,'legacy-klima-xlsx:historical'),
             ($1,$2,'installation','Lezárva','external','2026-09-11','08:00','shared-test'),
             ($1,$2,'installation','Lezárva','external','2026-09-12','08:00',null),
             ($1,$2,'installation','Lezárva','own','2026-09-12','08:00','legacy-klima-xlsx:two')`,[ws,customer]);
    const mirror = (await db.query("select id from appointments where legacy_source_key='shared-test'")).rows[0].id;
    const ident = (await db.query("insert into quotes(workspace_id,customer_id,appointment_id,status) values($1,$2,$3,'Lezárva') returning id",[ws,customer,mirror])).rows[0].id;
    await db.query("insert into quote_items(workspace_id,quote_id,product_name,quantity,unit_price,total_price) values($1,$2,'AC',1,0,0)",[ws,ident]);
    await db.query("update appointments set quote_id=$1 where id=$2",[ident,mirror]);
    await save("08:00","2026-09-12");
    await expectConflict(save("08:00","2026-09-12"),"09:00");
    await assert.rejects(db.query("select * from save_appointment_with_resources($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)",
      [null,customer,null,"Synthetic","2026-09-06","18:00","survey","Időpont foglalva",null,null,user,"10000000-0000-0000-0000-000000000002",null]));
  } finally { await db.close(); }
});
