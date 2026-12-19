"use client";

import { useState } from "react";
import type { ExportHistoryOptions } from "@/lib/alinflow/document-history-export";

export function DocumentExportOptions({ busy, canReadHistory, onExport }: {
  busy: boolean;
  canReadHistory: boolean;
  onExport: (options: ExportHistoryOptions) => Promise<void>;
}) {
  const [quotes, setQuotes] = useState(false);
  const [calls, setCalls] = useState(false);
  return <details className="mb-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 print:hidden">
    <summary className="cursor-pointer font-bold">Az Excel-export tartalma és választható előzmények</summary>
    <p className="mt-3 text-sm text-slate-300">A teljes Excel-export a kereséstől függetlenül a munkaterület összes elérhető ügyfelét tartalmazza.
      A tíz munkalap az összefoglalót, az ügyfeleket, az időpontokat, az ajánlatokat és tételeiket, a dokumentumokat, a munkalapokat,
      a nyilatkozatokat, a lezárási lépéseket és a karbantartott klímák kapcsolatait mutatja.</p>
    <p className="mt-2 text-sm text-slate-300">A számlázási pipák a lezárási lépéseknél vannak. A védett számlázási napló, a közvetlenül kiállított számlák és az aláírt fájlok nem részei az Excelnek.</p>
    {canReadHistory ? <fieldset disabled={busy} className="mt-4 min-w-0 space-y-3">
      <legend className="font-bold">Kiegészítő munkalapok</legend>
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={quotes} onChange={event => setQuotes(event.target.checked)} />
        <span>Kiküldött ajánlatok <small className="block text-slate-400">Minden naplózott küldés külön sorban, a küldéskori árakkal. A levélküldő átvétele nem igazolja a kézbesítést.</small></span>
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={calls} onChange={event => setCalls(event.target.checked)} />
        <span>Hívásnapló <small className="block text-slate-400">Saját ügyfelenként a legutóbbi 100 esemény. A hívásindításból nem derül ki, hogy felvették-e a telefont.</small></span>
      </label>
      <button type="button" disabled={busy || (!quotes && !calls)} className="document-action-button rounded-xl bg-emerald-300 px-4 py-3 font-bold text-slate-950 disabled:opacity-50"
        onClick={() => void onExport({ quotes, calls })}>{busy ? "Exportálás…" : "Excel letöltése a kijelölt előzményekkel"}</button>
    </fieldset> : <p className="mt-3 text-sm">Az előzmények külön munkalapjaihoz válassz munkaterületet.</p>}
  </details>;
}
