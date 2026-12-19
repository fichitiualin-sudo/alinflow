"use client";

import { useEffect, useRef, useState } from "react";
import { ft } from "@/lib/alinflow/format";
import type { Customer } from "@/lib/alinflow/types";
import { loadArchivedVersion, loadOutgoingQuotes, type OutgoingQuote, type QuoteDocumentVersion } from "@/lib/alinflow/quote-documents";
import { QuoteDeliveryStatus } from "./QuoteDeliveryStatus";

export type QuoteHistoryFilter = { search: string; page: number; workspaceId: string; userId: string };

type Props = {
  filter: QuoteHistoryFilter;
  onFilter: (filter: QuoteHistoryFilter) => void;
  customers: Customer[];
  onPreview: (customer: Customer, document: QuoteDocumentVersion) => void;
  onCheck: (customerId: string, deliveryId: string) => Promise<string>;
  onCustomer: (customer: Customer) => void;
};

const button = "document-action-button rounded-xl bg-white/10 px-4 py-3 text-sm font-bold disabled:opacity-50";
const date = new Intl.DateTimeFormat("hu-HU", { timeZone: "Europe/Budapest", dateStyle: "short", timeStyle: "short" });
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function filterOutgoingQuotes(entries: OutgoingQuote[], customers: Customer[], search: string) {
  const people = new Map(customers.map(customer => [customer.id, customer]));
  const query = normalize(search);
  return entries.flatMap(row => {
    const customer = people.get(row.customer_id);
    if (!customer || !row.sent_at) return [];
    const key = normalize([customer.name, customer.phone, customer.city, customer.address, row.recipient].join(" "));
    return key.includes(query) ? [{ row, customer }] : [];
  });
}

export function QuoteHistory({ filter, onFilter, customers, onPreview, onCheck, onCustomer }: Props) {
  const { workspaceId, search, page } = filter;
  const [entries, setEntries] = useState<OutgoingQuote[]>();
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [opening, setOpening] = useState("");
  const [previewError, setPreviewError] = useState("");
  const current = useRef(false);

  useEffect(() => {
    current.current = true;
    return () => { current.current = false; };
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    void loadOutgoingQuotes(workspaceId).then(rows => {
      if (active) setEntries(rows);
    }).catch(() => {
      if (active) setFailed(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [workspaceId, refresh]);

  const results = filterOutgoingQuotes(entries ?? [], customers, search);
  const total = new Set(results.map(entry => entry.customer.id)).size;
  const pages = Math.max(1, Math.ceil(results.length / 10));
  const activePage = Math.min(page, pages);
  async function preview(row: OutgoingQuote, customer: Customer) {
    if (opening) return;
    setOpening(row.id);
    setPreviewError("");
    try {
      const version = await loadArchivedVersion(workspaceId, customer.id, row.id);
      if (current.current) onPreview(customer, version);
    } catch {
      if (current.current) setPreviewError(row.id);
    } finally { if (current.current) setOpening(""); }
  }
  return <section className="space-y-4" aria-label="Kiküldött árajánlatok">
    <div className="flex flex-wrap gap-2">
      <input type="search" aria-label="Keresés a kiküldött árajánlatokban" className="input min-w-0 flex-1 basis-64"
        placeholder="Név, cím, telefon vagy korábbi email-cím" value={search}
        onChange={event => onFilter({ ...filter, search: event.target.value, page: 1 })} />
      <button type="button" className={button} disabled={loading} onClick={() => setRefresh(n => n + 1)}>Frissítés</button>
    </div>
    <p className="text-sm text-slate-300">A küldéskor archivált ajánlatok. A régi, tételek nélküli nyugták az ügyfél dokumentumai között maradtak.</p>
    {loading && <p role="status">Előzmények betöltése…</p>}
    {failed && <p role="alert" className="text-amber-200">Az előzmények nem frissültek. {entries ? "Az utolsó ismert listát látod." : "Próbáld újra a frissítést."}</p>}
    {entries && <p className="text-lg font-black">{results.length} küldés · {total} ügyfél</p>}
    {entries && !search && results.length < entries.length && <p role="status" className="text-amber-200">
      Néhány küldés ügyféladata nem található a betöltött listán. Frissítsd az ügyfeleket.
    </p>}
    {results.slice((activePage - 1) * 10, activePage * 10).map(({ row, customer }) => {
      const time = Date.parse(row.sent_at);
      const amount = row.total_amount == null ? NaN : Number(row.total_amount);
      return <article key={row.id} className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="break-words font-black">{customer.name || "Névtelen ügyfél"}</h3>
            <p className="break-all text-sm text-slate-300">{row.recipient}</p>
            <p className="mt-1 text-sm">{Number.isFinite(time) ? date.format(time) : "Hiányzó dátum"}
              {row.pricing_mode === "alternatives" ? " · Választható ajánlatok" : Number.isFinite(amount) ? ` · ${ft(amount)}` : ""}</p>
          </div>
          <button type="button" className={button} disabled={Boolean(opening)} onClick={() => void preview(row, customer)}>
            {opening === row.id ? "Betöltés…" : "Megtekintés"}
          </button>
        </div>
        {previewError === row.id && <p role="alert" className="text-amber-200">Az eredeti ajánlatot nem sikerült megnyitni. Próbáld újra.</p>}
        <QuoteDeliveryStatus onEdit={() => onCustomer(customer)} onCheck={() => onCheck(customer.id, row.id)} />
      </article>;
    })}
    {pages > 1 && <div className="flex flex-wrap items-center gap-3">
      <button className={button} type="button" disabled={activePage <= 1} onClick={() => onFilter({ ...filter, page: activePage - 1 })}>Előző</button>
      <span>{activePage} / {pages}</span>
      <button className={button} type="button" disabled={activePage >= pages} onClick={() => onFilter({ ...filter, page: activePage + 1 })}>Következő</button>
    </div>}
  </section>;
}
