-- Local release candidate. No backfill. Apply only after a restore rehearsal.
-- Store a previous signed row on genuine content changes, never as an active
-- second work report. No API read path. Retain under the signed document policy.
begin;
create schema if not exists alinflow_report_archive;
revoke all on schema alinflow_report_archive from public, anon, authenticated;
create table if not exists alinflow_report_archive.signed_revisions (
  revision_id uuid primary key default gen_random_uuid(),
  workspace_id uuid,
  report_id uuid not null,
  recorded_at timestamptz not null default clock_timestamp(),
  replaced_by uuid,
  previous_row jsonb not null
);
alter table alinflow_report_archive.signed_revisions enable row level security;
revoke all on table alinflow_report_archive.signed_revisions from public, anon, authenticated;
create index if not exists signed_revisions_report_lookup
  on alinflow_report_archive.signed_revisions (workspace_id,report_id,recorded_at);

-- No direct write grant to application users. Only an RLS-authorized UPDATE
-- of the source row can invoke the archive writer. It accepts no SQL arguments.
create or replace function alinflow_report_archive.keep_signed_revision()
returns trigger language plpgsql security definer set search_path = ''
as $archive$
declare
  actor uuid := auth.uid();
begin
  if tg_relid <> 'public.work_reports'::regclass or tg_op <> 'UPDATE' or tg_when <> 'AFTER' then
    raise exception 'Érvénytelen munkalapművelet.' using errcode = '42501';
  end if;
  if old.signed_at is null or nullif(btrim(old.signature_data_url),'') is null then return new; end if;
  if old.workspace_id is distinct from new.workspace_id or old.id is distinct from new.id
    or old.customer_id is distinct from new.customer_id then
    raise exception 'Aláírt munkalap másik ügyfélhez vagy céghez nem vihető át.' using errcode = '23514';
  end if;
  if actor is not null and old.workspace_id is not null and not exists (
    select 1 from public.workspace_members m where m.workspace_id = old.workspace_id and m.user_id = actor and m.active
  ) then raise exception 'Nincs jogosultság a munkalaphoz.' using errcode = '42501'; end if;
  if (to_jsonb(old) - 'updated_at') is distinct from (to_jsonb(new) - 'updated_at') then
    insert into alinflow_report_archive.signed_revisions (workspace_id,report_id,replaced_by,previous_row)
    values (old.workspace_id,old.id,actor,to_jsonb(old));
  end if;
  return new;
end;
$archive$;
revoke all on function alinflow_report_archive.keep_signed_revision() from public,anon,authenticated;
create or replace trigger alinflow_keep_signed_revision after update on public.work_reports
  for each row execute function alinflow_report_archive.keep_signed_revision();
commit;
