-- Check new transitions only. No existing records, completed history or signed content are changed.
-- Test on a disposable restore before any release. The function uses the caller's workspace RLS.
begin;
create or replace function public.guard_signed_installation_closure()
returns trigger language plpgsql security invoker set search_path = ''
as $guard$
begin
  if new.appointment_type <> 'installation' or new.status is distinct from 'Lezárva'
    or old.status = 'Lezárva' then return new; end if;
  perform 1 from public.work_reports r
    join public.purchase_declarations d on d.work_report_id = r.id
      and d.workspace_id = r.workspace_id and d.customer_id = r.customer_id
      and d.appointment_id = r.appointment_id
      and d.signed_at = r.signed_at and d.signature_data_url = r.signature_data_url
    where r.workspace_id = new.workspace_id and r.customer_id = new.customer_id
      and r.appointment_id = new.id and r.appointment_type = 'installation'
      and r.signed_at is not null and nullif(btrim(r.signature_data_url), '') is not null
    for share of r,d;
  if not found then
    raise exception 'A lezáráshoz hiányzik az egyező, aláírt munkalap vagy vásárlási nyilatkozat. Ellenőrizd a munka dokumentumait.' using errcode = 'PT409';
  end if;
  return new;
end;
$guard$;
revoke all on function public.guard_signed_installation_closure() from public, anon, authenticated;
create or replace trigger alinflow_signed_installation_closure
  before update of status on public.appointments
  for each row execute function public.guard_signed_installation_closure();
commit;
