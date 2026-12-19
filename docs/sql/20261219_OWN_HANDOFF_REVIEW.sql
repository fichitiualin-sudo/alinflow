-- Optional, read-only coordination aid. No change to existing grants, RLS or business data.
-- Install only after a backup and a test restore. Keep this dedicated schema out of the Data API.
begin;

create schema if not exists alinflow_handoff_review;
revoke all on schema alinflow_handoff_review from public, anon, service_role;
grant usage on schema alinflow_handoff_review to authenticated;

-- The existing handoff tables are intentionally not readable by API roles.
-- Only this narrowly scoped predicate sees them. Never read a partner's appointments, customers or reports.
create or replace function alinflow_handoff_review.own_installations(p_workspace_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $review$
begin
  if auth.uid() is null or not public.shared_maintenance_member(p_workspace_id, auth.uid(), true)
    or not exists (
      select 1 from public.workspaces w
      join public.workspace_members m on m.workspace_id = w.id and m.user_id = w.owner_user_id
      where w.id = p_workspace_id and w.active and w.owner_user_id = auth.uid() and m.active and m.role = 'owner'
    ) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(a.id order by a.scheduled_date, a.id) from public.appointments a
    where a.workspace_id = p_workspace_id and a.appointment_type = 'installation'
      and a.status in ('Lezárva','Szerelés kész – admin folyamatban') and a.cancelled_at is null
      and a.maintenance_origin = 'own' and not coalesce(a.maintenance_opt_out, false)
      and a.scheduled_date <= current_date
      and not exists(select 1 from public.shared_maintenance_handoffs mirror
        where mirror.target_workspace_id = p_workspace_id and mirror.target_installation_id = a.id)
      and exists (
        select 1 from public.shared_maintenance_handoffs h
        join public.shared_maintenance_grants g on g.id = h.grant_id
          and g.source_workspace_id = h.source_workspace_id and g.target_workspace_id = h.target_workspace_id
          and g.target_user_id = h.accepted_order_by
        where h.source_workspace_id = p_workspace_id and h.source_installation_id = a.id
          and g.scope = 'historical_installations' and a.scheduled_date <= g.cutoff_date and a.created_at <= g.created_at
          and (g.revoked_at is not null or not public.shared_maintenance_member(g.target_workspace_id,g.target_user_id,false))
      )
  ), '[]'::jsonb);
end;
$review$;
revoke all on function alinflow_handoff_review.own_installations(uuid) from public, anon, authenticated, service_role;
grant execute on function alinflow_handoff_review.own_installations(uuid) to authenticated;

create or replace function public.list_own_handoff_reviews(p_workspace_id uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select alinflow_handoff_review.own_installations(p_workspace_id) $$;
revoke all on function public.list_own_handoff_reviews(uuid) from public, anon, authenticated, service_role;
grant execute on function public.list_own_handoff_reviews(uuid) to authenticated;
commit;
