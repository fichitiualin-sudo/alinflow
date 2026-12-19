import type { QuoteItem, QuotePricingMode } from "./types";

export type AdditionalDraft = {
  items: QuoteItem[];
  mode: QuotePricingMode;
  issuedAt: string;
  pending: boolean;
};

function key(sessionScope: string, customerId: string) {
  return `alinflow:additional-draft:v1:${JSON.stringify([sessionScope, customerId])}`;
}

function validItem(item: QuoteItem) {
  const validNumber = (n: unknown) => n === "" || (typeof n === "number" && Number.isFinite(n) && n >= 0);
  return item && typeof item.productId === "string" && validNumber(item.quantity)
    && (item.customPrice === undefined || validNumber(item.customPrice))
    && (item.customInstallPrice === undefined || validNumber(item.customInstallPrice))
    && (item.customName === undefined || typeof item.customName === "string")
    && (item.productName === undefined || typeof item.productName === "string")
    && (item.isManual === undefined || typeof item.isManual === "boolean")
    && (item.itemType === undefined || item.itemType === "climate" || item.itemType === "extra");
}

// Tab-local recovery, following the customer draft scope. Never store customer contact
// details, authentication data, provider responses or a copy of the outgoing request.
export function readAdditionalDraft(sessionScope: string, customerId: string): AdditionalDraft | undefined {
  if (typeof window === "undefined" || !sessionScope || !customerId) return;
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(key(sessionScope, customerId)) || "null");
    if (draft && Array.isArray(draft.items) && draft.items.length > 0 && draft.items.every(validItem)
      && (draft.mode === "bundle" || draft.mode === "alternatives")
      && typeof draft.issuedAt === "string" && Number.isFinite(Date.parse(draft.issuedAt))
      && typeof draft.pending === "boolean") return draft;
  } catch { /* The editor remains usable if browser storage is disabled. */ }
}

export function saveAdditionalDraft(sessionScope: string, customerId: string, draft: AdditionalDraft) {
  if (typeof window === "undefined" || !sessionScope || !customerId) return false;
  try {
    window.sessionStorage.setItem(key(sessionScope, customerId), JSON.stringify(draft));
    return true;
  } catch { return false; }
}

export function finishAdditionalDraft(sessionScope: string, customerId: string, submitted: AdditionalDraft) {
  if (typeof window === "undefined") return;
  try {
    const storageKey = key(sessionScope, customerId);
    if (window.sessionStorage.getItem(storageKey) === JSON.stringify(submitted)) window.sessionStorage.removeItem(storageKey);
  } catch { /* Never turn a confirmed delivery into another send attempt. */ }
}
