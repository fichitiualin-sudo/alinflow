"use client";

import { useState } from "react";

type Status = { label: string; note: string; problem?: boolean };
const delivered = { label: "Kézbesítve", note: "A fogadó levelezőrendszer átvette az üzenetet." };
const accepted = { label: "Átadva a levélküldőnek", note: "A kézbesítés még nincs visszaigazolva." };

export function deliveryStatus(event?: string): Status {
  switch (event) {
    case "delivered": case "opened": case "clicked": return delivered;
    case "bounced": return { label: "Visszapattant", problem: true,
      note: "A címzett levelezőrendszere visszautasította az üzenetet. Egyeztesd a címet, mielőtt új ajánlatot küldesz." };
    case "delivery_delayed": return { label: "Késik a kézbesítés", note: "A szolgáltató még próbálkozik. Várj az újraküldéssel." };
    case "complained": return { label: "Spamként jelentve", problem: true, note: "Egyeztess az ügyféllel, mielőtt új levelet küldenél." };
    case "suppressed": return { label: "Küldés letiltva", problem: true, note: "A cím letiltási listán van. Egyeztess az ügyféllel." };
    case "failed": case "canceled": return { label: "Sikertelen küldés", problem: true, note: "Ellenőrizd a levélküldő naplóját." };
    default: return accepted;
  }
}

export function QuoteDeliveryStatus({ onCheck, onEdit }: {
  onCheck: () => Promise<string>; onEdit?: () => void;
}) {
  const [event, setEvent] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const state = deliveryStatus(event);
  async function check() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try { setEvent(await onCheck()); }
    catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center justify-between gap-2 text-sm print:hidden">
    <div className="min-w-0 flex-1 basis-52" aria-live="polite">
      <strong className={state.problem ? "text-red-300" : "text-cyan-100"}>{state.label}</strong>
      <p className="text-xs text-slate-300">{state.note}</p>
      {failed && <p role="alert" className="mt-1 text-amber-200">Az ellenőrzés nem sikerült. Az utolsó ismert állapotot látod.</p>}
    </div>
    {state.problem && onEdit && <button type="button" className="document-action-button rounded-xl bg-white/10 px-3 py-3 font-bold" onClick={onEdit}>Ügyféladatok</button>}
    <button type="button" className="document-action-button rounded-xl bg-white/10 px-3 py-3 font-bold disabled:opacity-50" onClick={check} disabled={busy}>
      {busy ? "Ellenőrzés…" : "Kézbesítés ellenőrzése"}
    </button>
  </div>;
}
