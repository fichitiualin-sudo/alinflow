import { supabase } from "@/lib/supabase";
import { readAllRows } from "./pagination";
import { listPhoneCalls } from "./phone-calls-client";
import { formatPhoneCallTime } from "./phone-calls";
import type { SpreadsheetSheet } from "./spreadsheet-export";

export type ExportHistoryOptions = { quotes: boolean; calls: boolean };
type ExportCustomer = { id: string; workspace_id?: string; name: string; last_phone_call_at?: string | null };
type ArchivedOffer = {
  id: string; workspace_id: string; customer_id: string; issued_at: string; sent_at: string; recipient: string;
  pricing_mode: string; items: unknown; total_amount: number | string | null;
};

function price(value: unknown): number | null {
  if ((typeof value !== "string" && typeof value !== "number") || !String(value).trim()) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function archivedLines(items: unknown) {
  if (!Array.isArray(items)) throw new Error("Az archivált ajánlat tételei nem olvashatók.");
  return items.map(item => {
    const name = typeof item?.name === "string" ? item.name : "Ismeretlen tétel";
    const unit = price(item?.unitPrice);
    return `${price(item?.quantity) ?? "?"} db × ${name} · ${unit === null ? "ár nélkül" : unit.toLocaleString("hu-HU") + " Ft/db"}`;
  }).join("\n");
}

/** Only the signed-in member's public document fields and existing scoped call RPC.
 * A failed requested sheet aborts this download rather than reporting a false zero. */
export async function exportHistorySheets(workspaceId: string, customers: ExportCustomer[], options: ExportHistoryOptions,
  assertCurrent: () => void): Promise<SpreadsheetSheet[]> {
  assertCurrent();
  if (!workspaceId || customers.some(row => row.workspace_id !== workspaceId || !row.id)) {
    throw new Error("Az előzményekhez érvényes munkaterület szükséges.");
  }
  const customerNames = new Map(customers.map(row => [row.id, row.name]));
  const sheets: SpreadsheetSheet[] = [];
  if (options.quotes) {
    const { data, error } = await readAllRows<ArchivedOffer>((from, to) => {
      assertCurrent();
      return supabase.from("quote_delivery_history")
        .select("id,workspace_id,customer_id,issued_at,sent_at,recipient,pricing_mode,items,total_amount")
        .eq("workspace_id", workspaceId).not("sent_at", "is", null)
        .order("sent_at", { ascending: false }).order("id").range(from, to);
    });
    assertCurrent();
    if (error) throw new Error("Az ajánlatok küldési naplója nem érhető el. Próbáld újra, vagy válaszd az alapexportot.");
    const seen = new Set<string>();
    sheets.push({
      name: "Kiküldött ajánlatok",
      columns: [
        { key: "customer", label: "Ügyfél" }, { key: "recipient", label: "Címzett" },
        { key: "issued", label: "Ajánlat kelte" }, { key: "sent", label: "Átadva a levélküldőnek" },
        { key: "mode", label: "Árazás" }, { key: "items", label: "Küldéskori tételek" },
        { key: "gross", label: "Bruttó összeg (Ft, csak összeadandó tételeknél)" },
      ],
      rows: data.map(row => {
        if (row.workspace_id !== workspaceId || !customerNames.has(row.customer_id) || !row.sent_at || !row.id || seen.has(row.id)) {
          throw new Error("Az ajánlatok előzményei közben megváltoztak. Frissítsd az adatokat, majd próbáld újra.");
        }
        seen.add(row.id);
        const alternatives = row.pricing_mode === "alternatives";
        return { customer: customerNames.get(row.customer_id), recipient: row.recipient,
          issued: formatPhoneCallTime(row.issued_at), sent: formatPhoneCallTime(row.sent_at),
          mode: alternatives ? "Alternatívák" : "Együttes ajánlat", items: archivedLines(row.items),
          gross: alternatives ? null : price(row.total_amount) };
      }),
    });
  }
  if (options.calls) {
    if (customers.some(customer => !Object.hasOwn(customer, "last_phone_call_at"))) {
      throw new Error("A hívásnapló nem érhető el. Válaszd az alapexportot, vagy próbáld később.");
    }
    const sheet: SpreadsheetSheet = {
      name: "Hívásnapló",
      columns: [
        { key: "customer", label: "Ügyfél" }, { key: "kind", label: "Esemény" },
        { key: "occurred", label: "Hívás időpontja" }, { key: "recorded", label: "Rögzítés időpontja" },
        { key: "actor", label: "Hívó munkaterület" },
      ],
      rows: [],
    };
    // Each recorded event updates last_phone_call_at in the same SQL transaction.
    const active = customers.filter(customer => customer.last_phone_call_at);
    for (let offset = 0; offset < active.length; offset += 4) {
      assertCurrent();
      const batch = await Promise.all(active.slice(offset, offset + 4).map(async customer => {
        const calls = await listPhoneCalls({ type: "own", workspaceId, customerId: customer.id });
        return calls.map(call => ({ customer: customer.name, actor: call.actorName,
          occurred: formatPhoneCallTime(call.occurredAt), recorded: formatPhoneCallTime(call.recordedAt),
          kind: call.kind === "initiated" ? "Hívásindítás" : "Kézzel rögzített hívás" }));
      }));
      assertCurrent();
      sheet.rows.push(...batch.flat());
    }
    sheets.push(sheet);
  }
  return sheets;
}

export function appendHistorySheets(sheets: SpreadsheetSheet[], history: SpreadsheetSheet[]) {
  for (const sheet of history) {
    sheets[0].rows.push({
      name: sheet.name === "Hívásnapló" ? "Hívásnapló (ügyfelenként legfeljebb 100 esemény)" : sheet.name,
      count: sheet.rows.length,
    });
    sheets.push(sheet);
  }
}
