import { supabase } from "@/lib/supabase";
import { readAllRows } from "./pagination";
import { quotePricingModeFromNotes } from "./products";

type QuoteLine = {
  name: string;
  quantity: number | null;
  unitPrice: number | null;
  totalPrice: number | null;
  productUrl?: string;
};

export type QuoteDocumentVersion = {
  id: string;
  kind: "sent" | "saved";
  timestamp: string | null;
  issuedAt?: string | null;
  recipient?: string;
  alternatives: boolean;
  items: QuoteLine[];
  total: number | null;
};

export type QuoteDocumentReceipt = { id: string; sentAt: string; appointmentId?: string; quoteId?: string };
type ScopedVersion = QuoteDocumentVersion & { quoteId: string | null; appointmentId: string | null };
type QuoteDocumentRow = ScopedVersion | { kind: "receipt"; id: string; timestamp: string };
type DocumentScope = { appointmentId?: string; activeQuoteId?: string };

function nonnegative(value: unknown) {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function quoteLine(name: unknown, qty: unknown, unit: unknown, total: unknown): QuoteLine {
  const quantity = nonnegative(qty);
  const unitPrice = nonnegative(unit);
  return {
    name: typeof name === "string" && name.trim() ? name : "Tétel megnevezés nélkül",
    quantity, unitPrice,
    totalPrice: nonnegative(total) ?? (quantity !== null && unitPrice !== null ? quantity * unitPrice : null),
  };
}

type SentRow = {
  customer_id: string;
  id: string; quote_id: string | null; appointment_id: string | null; issued_at: string; sent_at: string;
  recipient: string; pricing_mode: string; items: unknown; total_amount: unknown;
};
type SavedRow = {
  customer_id: string;
  id: string; appointment_id: string | null; updated_at: string | null; created_at: string | null;
  notes: string | null; total_amount: unknown;
  quote_items: { product_name: string; quantity: unknown; unit_price: unknown; total_price: unknown }[] | null;
};

const sentFields = "id,customer_id,quote_id,appointment_id,issued_at,sent_at,recipient,pricing_mode,items,total_amount";
const savedFields = "id,customer_id,appointment_id,updated_at,created_at,notes,total_amount,quote_items(product_name,quantity,unit_price,total_price)";

function sentVersion(row: SentRow): ScopedVersion {
  return {
    id: row.id, kind: "sent", quoteId: row.quote_id, appointmentId: row.appointment_id,
    timestamp: row.sent_at, issuedAt: row.issued_at, recipient: row.recipient,
    alternatives: row.pricing_mode === "alternatives", total: nonnegative(row.total_amount),
    items: (Array.isArray(row.items) ? row.items : []).map(item => ({
      ...quoteLine(item?.name, item?.quantity, item?.unitPrice, item?.totalPrice),
      ...(typeof item?.productUrl === "string" ? { productUrl: item.productUrl } : {}),
    })),
  };
}

function savedVersion(row: SavedRow): ScopedVersion {
  return {
    id: row.id, kind: "saved", quoteId: row.id, appointmentId: row.appointment_id,
    timestamp: row.updated_at || row.created_at, alternatives: quotePricingModeFromNotes(row.notes) === "alternatives",
    total: nonnegative(row.total_amount),
    items: (row.quote_items ?? []).map(item => quoteLine(item.product_name, item.quantity, item.unit_price, item.total_price)),
  };
}

export type QuoteSources = { sent: ScopedVersion[]; saved: ScopedVersion[]; failed: boolean };

// Keep server-side pagination limits, even when the API returns fewer than 500 rows.
// Exact counts avoid fetching an extra empty page for each nonempty collection.
async function pageRows<T>(read: (from: number, to: number) => PromiseLike<{
  data: T[] | null; error: unknown; count?: number | null;
}>) {
  const rows: T[] = [];
  for (;;) {
    const result = await read(rows.length, rows.length + 499);
    if (result.error) throw result.error;
    if (!result.data?.length) return rows;
    rows.push(...result.data);
    if (result.count != null && rows.length >= result.count) return rows;
  }
}

export async function loadQuoteDocumentPage(workspaceId: string, customers: string[]) {
  const ids = [...new Set(customers.filter(Boolean))];
  const byCustomer = new Map<string, QuoteSources>();
  if (!workspaceId || !ids.length) return byCustomer;
  const [sent, saved] = await Promise.allSettled([
    pageRows<SentRow>((from, to) => {
      const q = supabase.from("quote_delivery_history").select(sentFields, { count: "exact" })
        .eq("workspace_id", workspaceId).not("sent_at", "is", null);
      return (ids.length === 1 ? q.eq("customer_id", ids[0]) : q.in("customer_id", ids)).order("id").range(from, to);
    }),
    pageRows<SavedRow>((from, to) => {
      const q = supabase.from("quotes").select(savedFields, { count: "exact" })
        .eq("workspace_id", workspaceId).eq("quote_items.workspace_id", workspaceId);
      return (ids.length === 1 ? q.eq("customer_id", ids[0]) : q.in("customer_id", ids)).order("id").range(from, to);
    }),
  ]);
  const failed = sent.status === "rejected" || saved.status === "rejected";
  for (const id of ids) byCustomer.set(id, { sent: [], saved: [], failed });
  const owner = (id: string) => byCustomer.get(id || (ids.length === 1 ? ids[0] : ""));
  if (sent.status === "fulfilled") for (const row of sent.value) owner(row.customer_id)?.sent.push(sentVersion(row));
  if (saved.status === "fulfilled") for (const row of saved.value) owner(row.customer_id)?.saved.push(savedVersion(row));
  return byCustomer;
}

export async function loadQuoteDocuments(workspaceId: string, customerId: string): Promise<QuoteSources> {
  return (await loadQuoteDocumentPage(workspaceId, [customerId])).get(customerId)
    ?? { sent: [], saved: [], failed: true };
}

export async function loadArchivedVersion(workspaceId: string, customerId: string, id: string) {
  const { data, error } = await supabase.from("quote_delivery_history").select(sentFields)
    .eq("workspace_id", workspaceId).eq("customer_id", customerId).eq("id", id).not("sent_at", "is", null).maybeSingle();
  if (error || !data?.sent_at || data.customer_id !== customerId || data.id !== id) {
    throw new Error("Az eredeti ajánlat nem érhető el. Frissítsd az előzményeket.");
  }
  return sentVersion(data);
}

export type OutgoingQuote = Pick<SentRow, "id" | "customer_id" | "sent_at" | "recipient" | "pricing_mode" | "total_amount">;

export async function loadOutgoingQuotes(workspaceId: string) {
  if (!workspaceId) throw new Error("Válassz munkaterületet.");
  // Only metadata is needed for search. Fetch the immutable items when opening that delivery.
  const result = await readAllRows<OutgoingQuote>((from, to) => supabase.from("quote_delivery_history")
    .select("id,customer_id,sent_at,recipient,pricing_mode,total_amount")
    .eq("workspace_id", workspaceId).not("sent_at", "is", null)
    .order("sent_at", { ascending: false }).order("id").range(from, to));
  if (result.error) throw result.error;
  return result.data;
}

function contentKey(document: ScopedVersion, appointmentId: string | null) {
  // Stored line items have no position column. A repeated line still counts twice.
  const lines = document.items.map(line => JSON.stringify([line.name, line.quantity, line.unitPrice, line.totalPrice])).sort();
  return JSON.stringify([document.quoteId, appointmentId, document.alternatives, document.alternatives ? null : document.total, lines]);
}

function timestampKey(value: string | null) {
  if (!value) return "";
  const millis = Date.parse(value);
  if (!Number.isFinite(millis)) return "";
  // The database timestamp can contain microseconds; equal milliseconds alone are insufficient.
  const fraction = value.match(/[T ]\d\d:\d\d:\d\d\.(\d+)/)?.[1] ?? "";
  return new Date(millis).toISOString().slice(0, -1) + fraction.slice(3, 6).padEnd(3, "0") + "Z";
}

export function quoteDocumentRows(
  sources: Awaited<ReturnType<typeof loadQuoteDocuments>>, receipts: QuoteDocumentReceipt[], scope: DocumentScope,
): QuoteDocumentRow[] {
  const appointments = new Map(sources.saved.map(document => [document.id, document.appointmentId]));
  function appointmentFor(document: ScopedVersion) {
    return document.appointmentId || (document.quoteId && appointments.get(document.quoteId))
      || (document.quoteId && document.quoteId === scope.activeQuoteId ? scope.appointmentId : null) || null;
  }
  function inScope(document: ScopedVersion) {
    if (!scope.appointmentId) return true;
    const appointment = appointmentFor(document);
    return appointment ? appointment === scope.appointmentId : !document.quoteId;
  }
  const sent = sources.sent.filter(inScope);
  const sentCopies = new Set<string>();
  const sentByAppointment = new Set<string>();
  const sentByQuote = new Set<string>();
  for (const document of sent) {
    const time = timestampKey(document.timestamp);
    const appointment = appointmentFor(document);
    if (document.quoteId) {
      sentCopies.add(contentKey(document, appointment));
      sentByQuote.add(JSON.stringify([time, document.quoteId]));
    }
    // Independent offers with neither link do not create a legacy sending receipt.
    if (document.quoteId || document.appointmentId) {
      sentByAppointment.add(JSON.stringify([time, document.appointmentId ?? null]));
      if (appointment) sentByAppointment.add(JSON.stringify([time, appointment]));
    }
  }
  // An empty, zero-total work placeholder is not a saved offer. Its quote link above still applies.
  const saved = sources.saved.filter(document => inScope(document) && (document.items.length || (document.total ?? 0) > 0)
    && !sentCopies.has(contentKey(document, appointmentFor(document))));
  const rows: QuoteDocumentRow[] = [...sent, ...saved];
  for (const receipt of receipts) {
    if (scope.appointmentId && receipt.appointmentId && receipt.appointmentId !== scope.appointmentId) continue;
    const time = timestampKey(receipt.sentAt);
    const matched = !receipt.appointmentId && receipt.quoteId
      ? sentByQuote.has(JSON.stringify([time, receipt.quoteId]))
      : sentByAppointment.has(JSON.stringify([time, receipt.appointmentId ?? null]));
    if (!time || !matched) rows.push({ kind: "receipt", id: receipt.id, timestamp: receipt.sentAt });
  }
  return rows.sort((a, b) => timestampKey(b.timestamp).localeCompare(timestampKey(a.timestamp)) || a.id.localeCompare(b.id));
}
