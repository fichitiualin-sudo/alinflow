-- Read-only deployment check, with no customer details in the result.
select
  exists(select 1 from information_schema.columns
    where table_schema='public' and table_name='work_checklists' and column_name='checklist_revision'
      and data_type='bigint' and is_nullable='NO') as revision_present,
  exists(select 1 from pg_trigger where tgrelid='public.work_checklists'::regclass
    and tgname='stamp_work_checklist_revision' and tgfoid=to_regprocedure('public.stamp_work_checklist_revision()')
    and tgenabled in ('O','A')) as revision_trigger_active,
  exists(select 1 from pg_trigger where tgrelid='public.invoice_deliveries'::regclass
    and tgname='project_invoice_confirmation' and tgfoid=to_regprocedure('public.project_invoice_confirmation()')
    and tgenabled in ('O','A')) as receipt_trigger_active,
  has_function_privilege('authenticated','public.patch_work_checklist(uuid,uuid,uuid,jsonb)','execute')
    and not has_function_privilege('anon','public.patch_work_checklist(uuid,uuid,uuid,jsonb)','execute')
    and not (select prosecdef from pg_proc where oid='public.patch_work_checklist(uuid,uuid,uuid,jsonb)'::regprocedure)
    as scoped_patch_access,
  has_function_privilege('service_role','public.reconcile_invoice_checklist(uuid,uuid,uuid,text)','execute')
    and not has_function_privilege('authenticated','public.reconcile_invoice_checklist(uuid,uuid,uuid,text)','execute')
    and not has_function_privilege('anon','public.reconcile_invoice_checklist(uuid,uuid,uuid,text)','execute')
    as service_only_reconciliation,
  (select count(*) from public.invoice_deliveries where state='confirmed') as confirmed_receipts,
  (select count(*) from public.invoice_deliveries d
    join public.customers c on c.id=d.customer_id and c.workspace_id=d.workspace_id
    left join public.work_checklists w on w.workspace_id=d.workspace_id and w.customer_id=d.customer_id
      and w.appointment_id is not distinct from d.appointment_id
    where d.state='confirmed'
      and (d.appointment_id is null or exists(select 1 from public.appointments a where a.id=d.appointment_id
        and a.workspace_id=d.workspace_id and a.customer_id=d.customer_id))
      and ((d.invoice_kind in ('device','combined') and w.amova_invoice is not true)
        or (d.invoice_kind in ('labor','maintenance','combined') and w.alin_invoice is not true))
  ) as open_with_confirmed_receipt;
