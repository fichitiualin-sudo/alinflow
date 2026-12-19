-- Required for the new booking client. No existing bookings or quote items are rewritten on install.
-- One workspace is one calendar in AlinFlow. Half-open intervals allow back-to-back work.
-- Run only after a verified backup and a rehearsal on a disposable restore.
begin;

create or replace function public.guard_appointment_intervals()
returns trigger language plpgsql security invoker set search_path = ''
as $guard$
declare
  candidate public.appointments%rowtype;
  prior_quote uuid;
  prior_duration integer;
  duration integer;
  start_min integer;
  next_min integer;
  occupied record;
  target_quote uuid;
  target_workspace uuid;
  duration_key text;
  blocked boolean := false;
  next_label text;
begin
  if tg_table_name = 'appointments' then
    candidate := new;
    -- Historical imports and accepted shared mirrors describe pre-existing equipment.
    -- Their original time may be absent, or belong to someone else's calendar.
    if candidate.appointment_type = 'installation' and candidate.status = 'Lezárva'
        and (tg_op = 'INSERT' or candidate.maintenance_origin = 'external'
          or coalesce(candidate.legacy_source_key,'') like 'legacy-%'
          or (candidate.stock_deducted_at is null and coalesce(candidate.legacy_source_key,'') not like 'jobs:%')) then
      return new;
    end if;
    if tg_op = 'UPDATE' and old.quote_id is not null and new.quote_id is distinct from old.quote_id
        and pg_trigger_depth() = 1 and current_setting('alinflow_guard.accepting', true) is distinct from old.id::text then
      raise exception 'Az időpont ajánlata közben megváltozott. Frissítsd az adatokat.' using errcode = 'PT409';
    end if;
    if candidate.cancelled_at is not null or candidate.status = 'Lemondva' then return new; end if;
    if tg_op = 'UPDATE' and old.cancelled_at is null and old.status is distinct from 'Lemondva'
        and old.workspace_id is not distinct from new.workspace_id
        and old.scheduled_date is not distinct from new.scheduled_date
        and old.scheduled_time is not distinct from new.scheduled_time
        and old.appointment_type is not distinct from new.appointment_type then
      if old.quote_id is not distinct from new.quote_id or new.appointment_type <> 'installation' then return new; end if;
      prior_quote := old.quote_id;
      prior_duration := 180;
    end if;
  else
    -- save_quote_with_items replaces its rows transactionally. Capture the old
    -- duration BEFORE replacement, so a price-only edit on a legacy overlap succeeds.
    if tg_op = 'DELETE' then
      target_workspace := old.workspace_id;
      target_quote := old.quote_id;
    else
      target_workspace := new.workspace_id;
      target_quote := new.quote_id;
    end if;
    select a.* into candidate from public.appointments a
      where a.workspace_id = target_workspace and a.quote_id = target_quote
        and a.appointment_type = 'installation' and a.cancelled_at is null and a.status is distinct from 'Lemondva'
        and not (a.status is not distinct from 'Lezárva' and (coalesce(a.maintenance_origin,'own') = 'external'
          or coalesce(a.legacy_source_key,'') like 'legacy-%'
          or (a.stock_deducted_at is null and coalesce(a.legacy_source_key,'') not like 'jobs:%')))
      order by a.id limit 1 for update;
    if not found then return coalesce(new,old); end if;
    -- For a move, the appointment trigger validates the final interval in this
    -- same transaction. The new duration need not fit the slot being released.
    if current_setting('alinflow_guard.moving', true) = candidate.id::text then return coalesce(new,old); end if;
    duration_key := 'alinflow_guard.q' || replace(target_quote::text, '-', '');
    prior_duration := nullif(current_setting(duration_key, true), '')::integer;
    if tg_when = 'BEFORE' and prior_duration is not null then return coalesce(new,old); end if;
  end if;

  -- Each SQL statement below gets a fresh READ COMMITTED snapshot after the lock.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'alinflow-booking:' || candidate.workspace_id::text || ':' || (candidate.scheduled_date - date '2000-01-01')::text, 0));
  -- Match appointmentDurationMinutes in src/lib/alinflow/appointments.ts.
  -- Exclude service lines and empty rows. The appointment's linked quote alone counts.
  select case when candidate.appointment_type in ('survey','maintenance','other') then 60
           else 180 * least(3, greatest(1, ceil(sum(qi.quantity) filter (where qi.quote_id = candidate.quote_id))))::integer end,
         case when prior_quote is null then prior_duration
           else 180 * least(3, greatest(1, ceil(sum(qi.quantity) filter (where qi.quote_id = prior_quote))))::integer end
    into duration, prior_duration
    from public.quote_items qi where qi.workspace_id = candidate.workspace_id
      and qi.quote_id in (candidate.quote_id,prior_quote)
      and not ('item_type=extra' = any(string_to_array(coalesce(qi.description, ''), '|')))
      and (nullif(btrim(qi.product_name),'') is not null or nullif(btrim(split_part(qi.description,'|',1)),'') is not null);
  if tg_table_name = 'quote_items' and tg_when = 'BEFORE' then
    perform set_config(duration_key, duration::text, true);
    return coalesce(new,old);
  end if;
  if duration <= prior_duration then return new; end if;

  if candidate.scheduled_date is null or coalesce(candidate.scheduled_time,'') !~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]($|[:+ ])' then
    raise exception 'Adj meg érvényes dátumot és kezdési időpontot.' using errcode = '22007';
  end if;
  start_min := split_part(candidate.scheduled_time, ':', 1)::integer * 60
    + left(split_part(candidate.scheduled_time, ':', 2), 2)::integer;
  if start_min + duration > 1440 then
    raise exception 'A munka nem fér el ezen a napon. Válassz korábbi kezdést vagy másik napot.' using errcode = 'PT409';
  end if;

  next_min := start_min;
  for occupied in
    select split_part(a.scheduled_time, ':', 1)::integer * 60 + left(split_part(a.scheduled_time, ':', 2), 2)::integer as begins,
      case when a.appointment_type in ('survey','maintenance','other') then 60
        else 180 * least(3, greatest(1, ceil(sum(qi.quantity))))::integer end as minutes
    from public.appointments a
      left join public.quote_items qi on qi.workspace_id = a.workspace_id and qi.quote_id = a.quote_id
        and not ('item_type=extra' = any(string_to_array(coalesce(qi.description,''),'|')))
        and (nullif(btrim(qi.product_name),'') is not null or nullif(btrim(split_part(qi.description,'|',1)),'') is not null)
    where a.workspace_id = candidate.workspace_id and a.scheduled_date = candidate.scheduled_date
      and a.id is distinct from candidate.id and a.cancelled_at is null and a.status is distinct from 'Lemondva'
      and not (a.appointment_type = 'installation' and a.status is not distinct from 'Lezárva'
        and (coalesce(a.maintenance_origin,'own') = 'external' or coalesce(a.legacy_source_key,'') like 'legacy-%'
          or (a.stock_deducted_at is null and coalesce(a.legacy_source_key,'') not like 'jobs:%')))
      and a.scheduled_time ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]($|[:+ ])'
    group by a.id, a.scheduled_time, a.appointment_type order by begins
  loop
    exit when next_min + duration <= occupied.begins;
    if next_min < occupied.begins + occupied.minutes then
      blocked := true;
      next_min := occupied.begins + occupied.minutes;
    end if;
  end loop;
  if blocked then
    if next_min + duration <= 1440 then
      next_label := lpad((next_min / 60)::text,2,'0') || ':' || lpad((next_min % 60)::text,2,'0');
      raise exception 'Ez az idősáv közben foglalt lett. A következő szabad kezdés % lehet. Frissítsd a naptárt, majd válassz új időpontot.', next_label using errcode = 'PT409';
    end if;
    raise exception 'Ez az idősáv közben foglalt lett. A munka később már nem fér el ezen a napon. Válassz másik napot.' using errcode = 'PT409';
  end if;
  return new;
end;
$guard$;
revoke all on function public.guard_appointment_intervals() from public, anon, authenticated;

-- A tab opened before another user accepted a variant must not replace the old
-- lines via save_quote_with_items. That RPC locks the appointment first and
-- always updates total_amount before replacing its rows, even at the same price.
create or replace function public.guard_linked_quote_replacement()
returns trigger language plpgsql security invoker set search_path = ''
as $quote$
declare work public.appointments%rowtype;
begin
  if new.appointment_id is null then return new; end if;
  select a.* into work from public.appointments a where a.workspace_id = new.workspace_id
    and a.id = new.appointment_id and a.customer_id = new.customer_id for update;
  if not found or (work.quote_id is not null and work.quote_id <> old.id) then
    raise exception 'Az időpont ajánlata közben megváltozott. Frissítsd az adatokat.' using errcode = 'PT409';
  end if;
  if work.appointment_type = 'installation' and work.quote_id = old.id
    and old.notes in ('alternatives','quote_pricing_mode:alternatives')
    and (select count(*) from public.quote_items qi where qi.quote_id = old.id and qi.workspace_id = old.workspace_id) > 1 then
    raise exception 'Az eredeti ajánlat több változatot tartalmaz. Válaszd ki az elfogadott klímát.' using errcode = 'PT409';
  end if;
  return new;
end;
$quote$;
revoke all on function public.guard_linked_quote_replacement() from public, anon, authenticated;
create or replace trigger alinflow_linked_quote_replacement
  before update of total_amount on public.quotes for each row execute function public.guard_linked_quote_replacement();

create or replace trigger alinflow_booking_interval
  before insert or update of scheduled_date, scheduled_time, appointment_type, workspace_id, quote_id, status, cancelled_at
  on public.appointments for each row execute function public.guard_appointment_intervals();
create or replace trigger alinflow_quote_duration_before
  before insert or delete or update of quantity, product_name, description, quote_id, workspace_id
  on public.quote_items for each row execute function public.guard_appointment_intervals();
create or replace trigger alinflow_quote_duration_after
  after insert or update of quantity, product_name, description, quote_id, workspace_id
  on public.quote_items for each row execute function public.guard_appointment_intervals();

-- The original authenticated RPCs continue to validate workspace membership, quote scope,
-- row locks, immutable signed maintenance and the compatibility jobs mirror.
create or replace function public.save_scheduled_work(
  p_appointment_id uuid, p_customer_id uuid, p_quote_id uuid, p_title text,
  p_scheduled_date date, p_scheduled_time text, p_appointment_type text, p_status text,
  p_address text, p_notes text, p_created_by uuid, p_workspace_id uuid, p_material_usage jsonb,
  p_items jsonb, p_quote_notes text, p_accept_alternative boolean, p_original_items jsonb
)
returns table(appointment_id uuid, job_id uuid, quote_id uuid)
language plpgsql security invoker set search_path = ''
as $schedule$
declare
  prior public.appointments%rowtype;
  final_quote uuid := p_quote_id;
  result record;
begin
  perform public.require_workspace_member(p_workspace_id);
  if auth.uid() is null or auth.uid() is distinct from p_created_by then
    raise exception 'Érvénytelen munkamenet.' using errcode = '42501';
  end if;
  if p_appointment_id is not null then
    select a.* into prior from public.appointments a where a.id = p_appointment_id
      and a.workspace_id = p_workspace_id and a.customer_id = p_customer_id for update;
    if not found or prior.cancelled_at is not null or prior.status = 'Lemondva'
        or prior.appointment_type is distinct from p_appointment_type
        or (prior.quote_id is not null and prior.quote_id is distinct from p_quote_id) then
      raise exception 'A korábbi időpont vagy az ajánlat megváltozott. Frissítsd az adatokat.' using errcode = 'PT409';
    end if;
    if prior.scheduled_date is distinct from p_scheduled_date or prior.scheduled_time is distinct from p_scheduled_time then
      perform set_config('alinflow_guard.moving', p_appointment_id::text, true);
    end if;
  end if;
  if p_quote_id is not null and p_appointment_type = 'installation' then
    perform 1 from public.quotes q where q.id = p_quote_id and q.workspace_id = p_workspace_id
      and q.customer_id = p_customer_id and (q.appointment_id is null or q.appointment_id = p_appointment_id) for update;
    if not found then raise exception 'Az eredeti ajánlat nem érhető el.' using errcode = 'PT409'; end if;
    if not coalesce(p_accept_alternative, false) and exists (
      select 1 from public.quotes q where q.id = p_quote_id and q.workspace_id = p_workspace_id
        and q.notes in ('alternatives','quote_pricing_mode:alternatives')
        and (select count(*) from public.quote_items qi where qi.quote_id = q.id and qi.workspace_id = q.workspace_id) > 1
    ) then
      raise exception 'Az eredeti ajánlat több változatot tartalmaz. Válaszd ki az elfogadott klímát.' using errcode = 'PT409';
    end if;
  end if;
  if p_accept_alternative then
    if p_appointment_type <> 'installation' or p_items is null or jsonb_array_length(p_items) <> 1
        or (p_original_items is null and p_quote_id is null)
        or prior.stock_deducted_at is not null or prior.status in ('Lezárva','Szerelés kész – admin folyamatban') then
      raise exception 'A kiválasztott ajánlat nem rögzíthető.' using errcode = '23514';
    end if;
    if p_original_items is not null then
      perform public.save_quote_with_items(p_workspace_id,null,p_customer_id,null,'Visszahívandó',
        'quote_pricing_mode:alternatives',p_original_items);
    end if;
    final_quote := null;
  end if;
  if p_items is not null then
    final_quote := public.save_quote_with_items(p_workspace_id,final_quote,p_customer_id,p_appointment_id,
      p_status,p_quote_notes,p_items);
  end if;
  perform set_config('alinflow_guard.moving', '', true);
  if p_accept_alternative and p_appointment_id is not null then
    perform set_config('alinflow_guard.accepting', p_appointment_id::text, true);
  end if;
  select * into result from public.save_appointment_with_resources(p_appointment_id,p_customer_id,final_quote,
    p_title,p_scheduled_date,p_scheduled_time,p_appointment_type,p_status,p_address,p_notes,
    auth.uid(),p_workspace_id,p_material_usage);
  perform set_config('alinflow_guard.accepting', '', true);
  if result.appointment_id is null or (p_appointment_id is not null and result.appointment_id <> p_appointment_id) then
    raise exception 'Az időpont mentése nem igazolt.';
  end if;
  update public.customers c set status = p_status where c.id = p_customer_id and c.workspace_id = p_workspace_id;
  if not found then raise exception 'Az ügyfél nem érhető el.' using errcode = '42501'; end if;
  return query select result.appointment_id::uuid,result.job_id::uuid,final_quote;
end;
$schedule$;
revoke all on function public.save_scheduled_work(uuid,uuid,uuid,text,date,text,text,text,text,text,uuid,uuid,jsonb,jsonb,text,boolean,jsonb)
  from public, anon, authenticated;
grant execute on function public.save_scheduled_work(uuid,uuid,uuid,text,date,text,text,text,text,text,uuid,uuid,jsonb,jsonb,text,boolean,jsonb)
  to authenticated;

commit;
