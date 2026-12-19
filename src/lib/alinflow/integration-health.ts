import type { SupabaseClient } from "@supabase/supabase-js";

type Source = "google_contacts_links" | "google_calendar_sync_queue" | "facebook_lead_imports";

// Called only after the parent route has verified membership. The date describes
// one successful operation, not a guarantee that every pending record has synced.
// null = no success recorded, undefined = the optional date could not be read.
export async function lastIntegrationSuccess(
  client: SupabaseClient, workspaceId: string, source: Source, pageId?: string,
): Promise<string | null | undefined> {
  if (!workspaceId || (source === "facebook_lead_imports" && !pageId)) return;
  const column = source === "facebook_lead_imports" ? "received_at" : "last_synced_at";
  try {
    let query = client.from(source).select(column).eq("workspace_id", workspaceId);
    if (source === "facebook_lead_imports") query = query.eq("page_id", pageId!);
    const { data, error } = await query.order(column, { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
    if (error) return;
    const value = (data as Record<string, unknown> | null)?.[column];
    if (value == null) return null;
    return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : undefined;
  } catch { return; }
}
