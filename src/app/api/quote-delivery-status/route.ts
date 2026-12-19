import { createClient } from "@supabase/supabase-js";
import { ApiError, authorizeCustomerRequest, apiErrorResponse } from "@/lib/alinflow/server-auth";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const knownEvents = new Set(["bounced", "delivered", "delivery_delayed", "complained", "suppressed",
  "failed", "opened", "clicked", "sent", "queued", "scheduled", "canceled"]);

// The browser submits an AlinFlow archive ID, never a provider ID. Never return the
// provider message, headers, raw status response, credentials or administrator data.
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const id = body?.deliveryId;
    if (typeof id !== "string" || !uuid.test(id)) throw new ApiError("Hibás küldési azonosító.");
    const { client, workspaceId } = await authorizeCustomerRequest(request, body);
    const customerId = body.customer.id;
    const visible = await client.from("quote_delivery_history").select("id")
      .eq("workspace_id", workspaceId).eq("customer_id", customerId).eq("id", id)
      .not("sent_at", "is", null).maybeSingle();
    if (visible.error || visible.data?.id !== id) throw new ApiError("Az ajánlat nem érhető el.", 403);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const apiKey = process.env.RESEND_API_KEY;
    if (!url || !key || !apiKey) throw new ApiError("A kézbesítés ellenőrzése nincs beállítva.", 503);
    // provider_id is intentionally excluded from the authenticated column grants.
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const archive = await admin.from("quote_delivery_history").select("provider_id,recipient")
      .eq("workspace_id", workspaceId).eq("customer_id", customerId).eq("id", id)
      .not("sent_at", "is", null).maybeSingle();
    const providerId = archive.data?.provider_id;
    const recipient = archive.data?.recipient;
    if (archive.error || typeof providerId !== "string" || !uuid.test(providerId) || typeof recipient !== "string" || !recipient.trim()) {
      throw new ApiError("Ehhez a küldéshez nem ellenőrizhető a kézbesítés.", 409);
    }
    const response = await fetch(`https://api.resend.com/emails/${providerId}`, {
      method: "GET", headers: { Authorization: `Bearer ${apiKey}` }, cache: "no-store",
      redirect: "error", signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new ApiError("A levélküldő most nem igazolta a kézbesítési állapotot.", 502);
    const result = await response.json();
    if (result?.id !== providerId || !Array.isArray(result.to) || result.to.length !== 1
      || typeof result.to[0] !== "string" || result.to[0].trim().toLowerCase() !== recipient.trim().toLowerCase()
      || !knownEvents.has(result.last_event)) {
      throw new ApiError("A kézbesítés nem igazolható egyértelműen.", 502);
    }
    return Response.json({ ok: true, event: result.last_event }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error instanceof ApiError ? error : new ApiError("A kézbesítést most nem sikerült ellenőrizni.", 503));
  }
}
