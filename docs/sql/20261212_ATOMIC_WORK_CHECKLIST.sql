-- Requires workspace-scoped checklists, their NULLS NOT DISTINCT scope index,
-- the active workspace membership guard and the invoice delivery ledger.
begin;

alter table public.work_checklists
  add column if not exists checklist_revision bigint not null default 0;

-- A still-open tab running the previous application may submit a stale whole
-- row. Preserve actual receipts even in that case, without exposing the ledger
-- through its table or this trigger. Manual-only ticks can still be corrected.
create or replace function public.stamp_work_checklist_revision()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  device_at timestamptz;
  labor_at timestamptz;
begin
  if tg_op = 'INSERT' then
    new.checklist_revision := 1;
    return new;
  end if;
  new.checklist_revision := old.checklist_revision + 1;

  if (old.amova_invoice and (not coalesce(new.amova_invoice, false)
      or old.completed_at->'amovaInvoice' is distinct from new.completed_at->'amovaInvoice'))
    or (old.alin_invoice and (not coalesce(new.alin_invoice, false)
      or old.completed_at->'alinInvoice' is distinct from new.completed_at->'alinInvoice')) then
    select min(d.updated_at) filter (where d.invoice_kind in ('device','combined')),
           min(d.updated_at) filter (where d.invoice_kind in ('labor','maintenance','combined'))
      into device_at, labor_at from public.invoice_deliveries d
      where d.workspace_id = old.workspace_id and d.customer_id = old.customer_id
        and d.scope_key = coalesce('appointment:' || old.appointment_id::text, 'customer')
        and d.state = 'confirmed';
    if device_at is not null then
      new.amova_invoice := true;
      new.completed_at := jsonb_set(new.completed_at, '{amovaInvoice}',
        coalesce(old.completed_at->'amovaInvoice', to_jsonb(device_at)));
    end if;
    if labor_at is not null then
      new.alin_invoice := true;
      new.completed_at := jsonb_set(new.completed_at, '{alinInvoice}',
        coalesce(old.completed_at->'alinInvoice', to_jsonb(labor_at)));
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.stamp_work_checklist_revision() from public, anon, authenticated, service_role;
create or replace trigger stamp_work_checklist_revision
  before insert or update on public.work_checklists
  for each row execute function public.stamp_work_checklist_revision();

create or replace function public.patch_work_checklist(
  p_workspace_id uuid, p_customer_id uuid, p_appointment_id uuid, p_patch jsonb
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  saved public.work_checklists%rowtype;
  times jsonb;
  cleared text[];
begin
  perform public.require_workspace_member(p_workspace_id);
  if p_appointment_id is null or not exists (
    select 1 from public.appointments a join public.customers c
      on c.id = a.customer_id and c.workspace_id = a.workspace_id
    where a.id = p_appointment_id and a.customer_id = p_customer_id and a.workspace_id = p_workspace_id
  ) then raise exception 'Az időpont nem érhető el ezen a munkaterületen.' using errcode = '42501'; end if;

  if jsonb_typeof(p_patch) is distinct from 'object' or p_patch = '{}'::jsonb then
    raise exception 'Hiányzó ellenőrzőlista-módosítás.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_each(p_patch) e
      where e.key not in ('worksheet','signature','purchaseDeclaration','alinInvoice','amovaInvoice','nkvh','docsSent')
        or jsonb_typeof(e.value) <> 'boolean') then
    raise exception 'Érvénytelen ellenőrzőlista-mező vagy érték.' using errcode = '22023';
  end if;
  select coalesce(jsonb_object_agg(e.key, statement_timestamp()) filter (where e.value = 'true'), '{}'),
         coalesce(array_agg(e.key) filter (where e.value = 'false'), '{}'::text[])
    into times, cleared from jsonb_each(p_patch) e;

  insert into public.work_checklists as c
    (workspace_id, customer_id, appointment_id, worksheet, signature, purchase_declaration,
     alin_invoice, amova_invoice, nkvh, docs_sent, completed_at, updated_by)
  values (p_workspace_id, p_customer_id, p_appointment_id,
    coalesce((p_patch->>'worksheet')::boolean,false), coalesce((p_patch->>'signature')::boolean,false),
    coalesce((p_patch->>'purchaseDeclaration')::boolean,false), coalesce((p_patch->>'alinInvoice')::boolean,false),
    coalesce((p_patch->>'amovaInvoice')::boolean,false), coalesce((p_patch->>'nkvh')::boolean,false),
    coalesce((p_patch->>'docsSent')::boolean,false), times, auth.uid())
  on conflict (workspace_id,customer_id,appointment_id) do update set
    worksheet = coalesce((p_patch->>'worksheet')::boolean, c.worksheet),
    signature = coalesce((p_patch->>'signature')::boolean, c.signature),
    purchase_declaration = coalesce((p_patch->>'purchaseDeclaration')::boolean, c.purchase_declaration),
    alin_invoice = coalesce((p_patch->>'alinInvoice')::boolean, c.alin_invoice),
    amova_invoice = coalesce((p_patch->>'amovaInvoice')::boolean, c.amova_invoice),
    nkvh = coalesce((p_patch->>'nkvh')::boolean, c.nkvh),
    docs_sent = coalesce((p_patch->>'docsSent')::boolean, c.docs_sent),
    completed_at = (times || c.completed_at) - cleared, updated_by = excluded.updated_by
  returning * into saved;
  return to_jsonb(saved);
end;
$$;
revoke all on function public.patch_work_checklist(uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.patch_work_checklist(uuid,uuid,uuid,jsonb) to authenticated;

-- Only the service can replay a recorded confirmation. The values come from
-- the immutable receipt, including the original actor, time and appointment.
create or replace function public.reconcile_invoice_checklist(
  p_workspace_id uuid, p_customer_id uuid, p_appointment_id uuid, p_invoice_kind text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  d public.invoice_deliveries%rowtype;
  device boolean;
  labor boolean;
  times jsonb;
  actor uuid;
begin
  select i.* into d from public.invoice_deliveries i
    where i.workspace_id = p_workspace_id and i.customer_id = p_customer_id
      and i.scope_key = coalesce('appointment:' || p_appointment_id::text, 'customer')
      and i.invoice_kind = p_invoice_kind and i.state = 'confirmed';
  if not found then return false; end if;
  -- The ledger deliberately outlives deleted appointments and customers.
  -- A simultaneous claim locks the customer before the receipt. During
  -- projection the receipt may already be locked, so never wait in reverse.
  perform 1 from public.customers c where c.id = d.customer_id
    and c.workspace_id = d.workspace_id for key share nowait;
  if not found then return false; end if;
  if d.appointment_id is not null then
    perform 1 from public.appointments a where a.id = d.appointment_id
      and a.customer_id = d.customer_id and a.workspace_id = d.workspace_id for key share nowait;
    if not found then return false; end if;
  end if;
  device := d.invoice_kind in ('device','combined');
  labor := d.invoice_kind in ('labor','maintenance','combined');
  times := jsonb_strip_nulls(jsonb_build_object(
    'amovaInvoice', case when device then d.updated_at end,
    'alinInvoice', case when labor then d.updated_at end));
  -- The ledger keeps the original actor forever. The checklist's nullable
  -- foreign key may only point to an auth user that still exists.
  select u.id into actor from auth.users u where u.id=d.requested_by for key share nowait;

  insert into public.work_checklists as c
    (workspace_id,customer_id,appointment_id,amova_invoice,alin_invoice,completed_at,updated_by)
  values (d.workspace_id,d.customer_id,d.appointment_id,device,labor,times,actor)
  on conflict (workspace_id,customer_id,appointment_id) do update set
    amova_invoice = case when device then true else c.amova_invoice end,
    alin_invoice = case when labor then true else c.alin_invoice end,
    completed_at = jsonb_strip_nulls(jsonb_build_object(
      'amovaInvoice', case when device and c.amova_invoice is not true then d.updated_at end,
      'alinInvoice', case when labor and c.alin_invoice is not true then d.updated_at end
    )) || c.completed_at, updated_by = excluded.updated_by
  where (device and c.amova_invoice is not true)
     or (labor and c.alin_invoice is not true);
  return true;
end;
$$;
revoke all on function public.reconcile_invoice_checklist(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.reconcile_invoice_checklist(uuid,uuid,uuid,text) to service_role;

create or replace function public.project_invoice_confirmation()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform public.reconcile_invoice_checklist(new.workspace_id,new.customer_id,new.appointment_id,new.invoice_kind);
  return new;
exception when others then
  -- A provider has already issued the invoice. Preserve its receipt, even
  -- if the dependent checklist cannot be saved. A confirmed retry reconciles.
  raise warning 'Invoice checklist projection deferred (SQLSTATE %)', sqlstate;
  return new;
end;
$$;
revoke all on function public.project_invoice_confirmation() from public,anon,authenticated,service_role;
create or replace trigger project_invoice_confirmation
  after insert or update of state on public.invoice_deliveries
  for each row when (new.state = 'confirmed') execute function public.project_invoice_confirmation();

-- Reconcile only exact scoped confirmed receipts. Re-running this migration
-- does not alter already-complete records, their timestamps or their revision.
do $backfill$
declare receipt record;
begin
  for receipt in select d.workspace_id,d.customer_id,d.appointment_id,d.invoice_kind
    from public.invoice_deliveries d
    join public.customers c on c.id=d.customer_id and c.workspace_id=d.workspace_id
    left join public.work_checklists w on w.workspace_id=d.workspace_id and w.customer_id=d.customer_id
      and w.appointment_id is not distinct from d.appointment_id
    where d.state = 'confirmed' and (d.appointment_id is null or exists (
      select 1 from public.appointments a where a.id=d.appointment_id and a.customer_id=d.customer_id
        and a.workspace_id=d.workspace_id))
      and ((d.invoice_kind in ('device','combined') and w.amova_invoice is not true)
        or (d.invoice_kind in ('labor','maintenance','combined') and w.alin_invoice is not true))
    order by d.updated_at
  loop
    perform public.reconcile_invoice_checklist(receipt.workspace_id,receipt.customer_id,
      receipt.appointment_id,receipt.invoice_kind);
  end loop;
end;
$backfill$;
commit;
