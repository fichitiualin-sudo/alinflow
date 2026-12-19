"use client";

import { useRef, useState } from "react";
import { QuoteBuilderPanel } from "./QuoteBuilderPanel";
import { QuotePreviewPanel } from "./QuotePreviewPanel";
import { cleanQuoteItems, isQuoteItemFilled, quoteInstallTotal, total } from "@/lib/alinflow/products";
import { quoteEditorActions } from "@/lib/alinflow/quote-editor";
import { manualQuoteAttemptIdentity, finishManualQuoteAttempt } from "@/lib/alinflow/manual-quote-attempt";
import { readAdditionalDraft, saveAdditionalDraft, finishAdditionalDraft, type AdditionalDraft } from "@/lib/alinflow/additional-quote-draft";
import type { ClimateProduct, Customer, QuoteItem, QuotePricingMode } from "@/lib/alinflow/types";
import type { WorkspaceSettings } from "@/lib/alinflow/workspace-settings";

type Props = {
  customer: Customer;
  sessionScope: string;
  products: ClimateProduct[];
  settings: WorkspaceSettings;
  onBack: () => void;
  onSend: (items: QuoteItem[], mode: QuotePricingMode, issuedAt: string, id: string) => Promise<void>;
  onSent: () => void;
};

export function AdditionalQuotePanel({ customer, sessionScope, products, settings, onBack, onSend, onSent }: Props) {
  const [restored] = useState(() => readAdditionalDraft(sessionScope, customer.id));
  const [draft, setDraft] = useState<AdditionalDraft>(() => restored ?? {
    items: [{ productId: "", quantity: 1 }], mode: "bundle", issuedAt: new Date().toISOString(), pending: false,
  });
  const latest = useRef(draft);
  const [storageFailed, setStorageFailed] = useState(false);
  const { items, mode, issuedAt } = draft;
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; signature: string } | null>(null);
  const sending = useRef(false);
  const [uncertainAttempt, setUncertainAttempt] = useState<{ signature: string; scope: string; id: string; issuedAt: string } | null>(null);
  function remember(next: AdditionalDraft) {
    latest.current = next;
    setDraft(next);
    setStorageFailed(!saveAdditionalDraft(sessionScope, customer.id, next));
  }
  const editor = quoteEditorActions(update => {
    if (sending.current) return;
    const current = latest.current;
    remember({ ...current, items: typeof update === "function" ? update(current.items) : update, pending: false });
  });
  const customerForQuote = { ...customer, quotePricingMode: mode };
  const lines = cleanQuoteItems(items);
  const signature = JSON.stringify([customer.email, mode, lines]);
  const deliveryStep = draft.pending || uncertainAttempt?.signature === signature ? "retry" as const : undefined;
  function validItems() {
    if (items.length && items.every(isQuoteItemFilled)) return true;
    setError({ message: "Válassz klímát vagy add meg az egyedi tétel nevét minden sorban.", signature });
    return false;
  }
  async function send() {
    if (sending.current || !validItems()) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    let attempt = uncertainAttempt?.signature === signature ? uncertainAttempt : null;
    try {
      if (!attempt) {
        // The retry token is separate from the editable draft and includes a recipient/content digest.
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(signature));
        const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
        const scope = JSON.stringify(["additional", sessionScope, customer.id, hash]);
        attempt = { signature, scope, ...manualQuoteAttemptIdentity(scope, issuedAt) };
      }
      const submitted = { ...draft, issuedAt: attempt.issuedAt, pending: true };
      remember(submitted);
      await onSend(lines, mode, attempt.issuedAt, attempt.id);
      finishManualQuoteAttempt(attempt.scope);
      finishAdditionalDraft(sessionScope, customer.id, submitted);
      setUncertainAttempt(null);
      onSent();
    } catch (reason) {
      if (attempt) setUncertainAttempt(attempt);
      setError({ message: reason instanceof Error ? reason.message : "Az ajánlat küldése nem sikerült.", signature });
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  const common = { selected: customerForQuote, quoteItems: items, totalAmount: total(items),
    quoteEmailBusy: busy, deliveryStep, onQuotePricingModeChange: (next: QuotePricingMode) => {
      if (!sending.current && next !== latest.current.mode) remember({ ...latest.current, mode: next, pending: false });
    } };
  return <>
    {storageFailed ? <p role="status" className="mx-auto max-w-3xl rounded-2xl bg-amber-100 p-3 text-amber-950">
      A böngésző nem tudja megőrizni a piszkozatot. A lap frissítése előtt mentsd el a tételeket.
    </p> : restored && !preview ? <p role="status" className="mx-auto max-w-3xl rounded-2xl bg-cyan-50 p-3 text-cyan-950">
      Az ezen a lapon félbehagyott ajánlatot folytatod. Küldés előtt ellenőrizd a címzettet és az árakat.
    </p> : null}
    {restored?.pending && !busy && <p role="status" className="mx-auto max-w-3xl rounded-2xl bg-amber-100 p-3 text-amber-950">
      Az előző küldés eredménye bizonytalan. Mielőtt újra küldesz, ellenőrizd a Dokumentumok között.
    </p>}
    {error?.signature === signature && <p role="alert" className="mx-auto max-w-3xl rounded-2xl bg-amber-100 p-4 font-bold text-amber-950">{error.message}</p>}
    {preview ? <QuotePreviewPanel {...common} workspaceSettings={settings} quoteIssuedAt={issuedAt}
      onBack={() => setPreview(false)} onPrint={() => window.print()} onSendQuote={send} />
      : <QuoteBuilderPanel {...common} products={products} canEditWorkResources quotePricingMode={mode}
        title={`Új árajánlat · ${customer.name}`}
        installerAmount={quoteInstallTotal(items)} materialAmount={Math.max(0, total(items) - quoteInstallTotal(items))}
        onBack={onBack} onPreview={() => { if (validItems()) { setError(null); setPreview(true); } }}
        onUpdateQuoteItem={editor.updateQuoteItem} onUpdateQuoteProduct={editor.updateQuoteProduct}
        onRemoveQuoteItem={editor.removeQuoteItem} onSyncQuoteItemPrice={editor.syncQuoteItemPrice}
        onAddQuoteItem={editor.addQuoteItem} onAddManualQuoteItem={editor.addManualQuoteItem} />}
  </>;
}
