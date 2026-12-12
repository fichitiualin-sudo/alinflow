const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const sqlFile = name => fs.readFileSync(path.join(__dirname, '../docs/sql', name), 'utf8');
const ledger = sqlFile('20261012_INVOICE_DELIVERY_GUARD.sql');
const migration = sqlFile('20261212_ATOMIC_WORK_CHECKLIST.sql');
const modulePath = process.env.PGLITE_MODULE_PATH || path.resolve(__dirname, '../.photo-test/node_modules/@electric-sql/pglite');

test('atomic work checklist and invoice confirmation in local PostgreSQL', {
  skip: !fs.existsSync(modulePath) && 'Set PGLITE_MODULE_PATH to use the disposable PostgreSQL fixture',
}, async t => {
  const { PGlite } = require(modulePath);
  const db = new PGlite();
  const workspace = randomUUID(), customer = randomUUID(), user = randomUUID();
  const role = async name => {
    assert.ok(['postgres', 'authenticated', 'service_role', 'anon'].includes(name));
    await db.exec(`reset role; set role ${name}`);
  };
  const scalar = async (sql, params = []) => Object.values((await db.query(sql, params)).rows[0])[0];
  const appointment = async () => {
    const id = randomUUID();
    await role('postgres');
    await db.query('insert into appointments values($1,$2,$3)', [id, workspace, customer]);
    return id;
  };
  const read = async id => {
    await role('postgres');
    return (await db.query('select * from work_checklists where appointment_id is not distinct from $1', [id])).rows[0];
  };
  const patch = async (id, value) => {
    await role('authenticated');
    return scalar('select patch_work_checklist($1,$2,$3,$4)', [workspace, customer, id, JSON.stringify(value)]);
  };
  const claim = async (id, kind) => {
    await role('service_role');
    return scalar('select claim_invoice_delivery($1,$2,$3,$4,$5)', [workspace, customer, id, kind, user]);
  };
  const finish = async (id, kind, token, state = 'confirmed') => {
    await role('service_role');
    return scalar("select finish_invoice_delivery($1,$2,$3,$4,$5,$6,$7,'100','127',false)",
      [workspace, customer, id, kind, token, state, state === 'confirmed' ? 'LOCAL-1' : null]);
  };
  const repair = async (id, kind) => {
    await role('service_role');
    return scalar('select reconcile_invoice_checklist($1,$2,$3,$4)', [workspace, customer, id, kind]);
  };
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $auth$
        select nullif(current_setting('app.fixture_actor',true),'')::uuid $auth$;
      grant usage on schema auth to authenticated;
      create table workspaces(id uuid primary key, active boolean default true);
      create table workspace_members(workspace_id uuid, user_id uuid, active boolean default true);
      create table customers(id uuid primary key, workspace_id uuid not null);
      create table appointments(id uuid primary key,workspace_id uuid not null,customer_id uuid references customers);
      create table work_checklists(id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
        customer_id uuid not null references customers(id), appointment_id uuid references appointments(id),
        worksheet boolean not null default false, signature boolean not null default false,
        purchase_declaration boolean not null default false, amova_invoice boolean not null default false,
        alin_invoice boolean not null default false, nkvh boolean not null default false, docs_sent boolean not null default false,
        completed_at jsonb not null default '{}', updated_by uuid references auth.users(id) on delete set null,
        unique nulls not distinct (workspace_id,customer_id,appointment_id));
      grant usage on schema public to authenticated, service_role;
      grant select on appointments,customers to authenticated;
      grant select,insert,update on work_checklists to authenticated;
      create function public.require_workspace_member(w uuid) returns void language plpgsql security definer as $member$
        begin
          if not exists(select from public.workspace_members m join public.workspaces ws on ws.id=m.workspace_id
            where ws.id=w and ws.active and m.active and m.user_id=auth.uid()) then
            raise exception 'inactive' using errcode='42501';
          end if;
        end $member$;
      alter table work_checklists enable row level security;
      grant select on workspace_members to authenticated;
      create policy fixture on work_checklists to authenticated using (exists (
        select from workspace_members m where m.workspace_id=work_checklists.workspace_id and m.user_id=auth.uid() and m.active));`);
    await db.query("select set_config('app.fixture_actor',$1,false)", [user]);
    await db.query('insert into auth.users values($1)',[user]);
    await db.query('insert into workspaces(id) values($1)', [workspace]);
    await db.query('insert into workspace_members(workspace_id,user_id) values($1,$2)', [workspace, user]);
    await db.query('insert into customers values($1,$2)', [customer, workspace]);
    await db.exec(ledger);
    const historic = await appointment();
    await finish(historic, 'device', (await claim(historic, 'device')).claim_token);
    const alreadyChecked = await appointment();
    await finish(alreadyChecked, 'labor', (await claim(alreadyChecked, 'labor')).claim_token);
    await role('postgres');
    await db.query('insert into work_checklists(workspace_id,customer_id,appointment_id,alin_invoice) values($1,$2,$3,true)',
      [workspace, customer, alreadyChecked]);
    await db.exec(migration);

    await t.test('only exact historical confirmations are materialized and replay never changes their date or revision', async () => {
      const first = await read(historic);
      assert.equal(first.amova_invoice, true);
      assert.equal(first.alin_invoice, false);
      assert.ok(first.completed_at.amovaInvoice);
      const historicalManual = await read(alreadyChecked);
      assert.deepEqual(historicalManual.completed_at, {});
      assert.equal(Number(historicalManual.checklist_revision), 0);
      await db.exec(migration);
      assert.deepEqual(await read(historic), first);
      assert.equal(await repair(historic, 'device'), true);
      assert.deepEqual(await read(historic), first);
    });

    await t.test('independent patch requests preserve both values, timestamps and all unrelated fields', async () => {
      const id = await appointment();
      const first = await patch(id, { nkvh: true, signature: true });
      const second = await patch(id, { alinInvoice: true });
      assert.equal(first.checklist_revision, 1);
      assert.equal(second.checklist_revision, 2);
      assert.equal(second.nkvh, true);
      assert.equal(second.signature, true);
      assert.equal(second.alin_invoice, true);
      assert.equal(second.updated_by, user);
      assert.equal(second.completed_at.nkvh, first.completed_at.nkvh);
      const cleared = await patch(id, { nkvh: false });
      assert.equal(cleared.nkvh, false);
      assert.equal(cleared.completed_at.nkvh, undefined);
      assert.equal(cleared.completed_at.alinInvoice, second.completed_at.alinInvoice);
      assert.equal((await patch(id, { alinInvoice: false })).alin_invoice, false);
    });

    await t.test('the caller must be an active workspace member with a saved matching appointment', async () => {
      const id = await appointment();
      await role('anon');
      const sig = 'public.patch_work_checklist(uuid,uuid,uuid,jsonb)';
      assert.equal(await scalar("select has_function_privilege(current_user,$1,'EXECUTE')", [sig]), false);
      await role('authenticated');
      assert.equal(await scalar("select has_function_privilege(current_user,'public.reconcile_invoice_checklist(uuid,uuid,uuid,text)','EXECUTE')"), false);
      assert.equal(await scalar("select has_table_privilege(current_user,'invoice_deliveries','SELECT')"), false);
      const attempt = (ws, cu, ap) => scalar('select patch_work_checklist($1,$2,$3,$4)', [ws,cu,ap,'{"nkvh":true}']);
      for (const args of [[randomUUID(),customer,id], [workspace,randomUUID(),id], [workspace,customer,null]]) {
        await assert.rejects(() => attempt(...args), { code: '42501' });
      }
      for (const input of [{}, { updated_by: true }, { nkvh: 'true' }, { worksheet: null }, []]) {
        await assert.rejects(() => patch(id,input), { code: '22023' });
      }
      await role('postgres');
      await db.query('update workspace_members set active=false where user_id=$1', [user]);
      await assert.rejects(() => patch(id,{ nkvh:true }), { code: '42501' });
      await role('postgres');
      await db.query('update workspace_members set active=true where user_id=$1', [user]);
      assert.equal(await read(id), undefined);
    });

    await t.test('each confirmed invoice kind updates only its original work even if the actor signs out', async () => {
      const untouched = await appointment();
      for (const kind of ['device','labor','maintenance','combined']) {
        const id = await appointment();
        const original = await patch(id,{ nkvh:true, docsSent:true });
        const first = await claim(id,kind);
        await db.query("select set_config('app.fixture_actor','',false)");
        assert.equal((await finish(id,kind,first.claim_token)).status, 'confirmed');
        const row = await read(id);
        assert.equal(row.amova_invoice, ['device','combined'].includes(kind));
        assert.equal(row.alin_invoice, kind !== 'device');
        assert.equal(row.nkvh, true);
        assert.equal(row.completed_at.docsSent,original.completed_at.docsSent);
        assert.equal(await repair(id,kind), true);
        assert.deepEqual(await read(id), row);
        assert.equal((await claim(id,kind)).invoice_number,'LOCAL-1');
        await db.query("select set_config('app.fixture_actor',$1,false)",[user]);
      }
      assert.equal(await read(untouched), undefined);
    });

    await t.test('legacy whole-row updates cannot erase confirmed invoice evidence', async () => {
      const id = await appointment();
      await finish(id,'combined',(await claim(id,'combined')).claim_token);
      const original = await read(id);
      await role('authenticated');
      await db.query("update work_checklists set amova_invoice=false, alin_invoice=false, completed_at='{}', docs_sent=true where appointment_id=$1", [id]);
      const row = await read(id);
      assert.equal(row.amova_invoice,true);
      assert.equal(row.alin_invoice,true);
      assert.deepEqual(row.completed_at,original.completed_at);
      assert.equal(row.docs_sent,true);
    });

    await t.test('uncertain, rejected, deleted and NULL appointments never mark a different job', async () => {
      for (const state of ['uncertain','rejected']) {
        const id = await appointment();
        await finish(id,'labor',(await claim(id,'labor')).claim_token,state);
        assert.equal(await repair(id,'labor'),false);
        assert.equal(await read(id),undefined);
      }
      const removed = await appointment();
      const pending = await claim(removed,'labor');
      await role('postgres');
      await db.query('delete from appointments where id=$1',[removed]);
      assert.equal((await finish(removed,'labor',pending.claim_token)).status,'confirmed');
      assert.equal(await repair(removed,'labor'),false);
      const another = await appointment();
      await finish(null,'maintenance',(await claim(null,'maintenance')).claim_token);
      assert.equal((await read(null)).alin_invoice,true);
      assert.equal(await read(another),undefined);
    });

    await t.test('a temporary checklist write failure preserves the receipt and can be repaired idempotently', async () => {
      const id = await appointment(), first = await claim(id,'device');
      await role('postgres');
      await db.exec("create function fixture_stop() returns trigger language plpgsql as $$begin raise exception 'test unavailable'; end$$; create trigger fixture_stop before insert on work_checklists for each row execute function fixture_stop()");
      assert.equal((await finish(id,'device',first.claim_token)).status,'confirmed');
      assert.equal((await claim(id,'device')).invoice_number,'LOCAL-1');
      assert.equal(await read(id),undefined);
      await db.exec('drop trigger fixture_stop on work_checklists');
      assert.equal(await repair(id,'device'),true);
      assert.equal((await read(id)).amova_invoice,true);
    });

    await t.test('deleting the original auth user before the provider replies still records the invoice and its work', async () => {
      const id = await appointment(), first = await claim(id,'device');
      await role('postgres');
      await db.query('delete from auth.users where id=$1',[user]);
      assert.equal((await finish(id,'device',first.claim_token)).status,'confirmed');
      const row = await read(id);
      assert.equal(row.amova_invoice,true);
      assert.equal(row.updated_by,null);
      assert.equal(await scalar('select requested_by from invoice_deliveries where appointment_id=$1',[id]),user);
    });
  } finally { await db.close(); }
});
