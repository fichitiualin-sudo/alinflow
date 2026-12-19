"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { LIST_PAGE_SIZE } from "@/lib/alinflow/customers";
import { displayAddress } from "@/lib/alinflow/format";
import type { Customer } from "@/lib/alinflow/types";

type Props = { workspaceId: string; works: Customer[]; onOpen: (work: Customer) => void };

export function OwnHandoffReview({ workspaceId, works, onOpen }: Props) {
  const [ids, setIds] = useState<string[]>([]);
  const [count, setCount] = useState(LIST_PAGE_SIZE);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    async function read() {
      try {
        const { data, error } = await supabase.rpc("list_own_handoff_reviews", { p_workspace_id: workspaceId });
        if (!current) return;
        // An older installation has no optional handoff review RPC. Its existing map remains available.
        if (error?.code === "PGRST202" || error?.code === "42883") return;
        if (error || !Array.isArray(data) || data.some(id => typeof id !== "string")) throw new Error();
        setIds(data);
      } catch {
        if (current) setError(true);
      }
    }
    void read();
    return () => { current = false; };
  }, [workspaceId, attempt]);
  if (error) return (
    <p role="alert" className="mb-3 text-sm">
      A korábbi átadások nem frissültek.{" "}
      <button type="button" className="font-bold underline" onClick={() => { setError(false); setAttempt(value => value + 1); }}>Újrapróbálás</button>
    </p>
  );
  if (!ids.length) return null;
  const byId = new Map(works.filter(work => work.activeAppointmentId && work.appointmentType === "installation"
    && !work.maintenanceOptOut && work.maintenanceOrigin !== "external" && !work.appointmentCancelledAt
    && (work.status === "Lezárva" || work.status === "Szerelés kész – admin folyamatban"))
    .map(work => [work.activeAppointmentId, work]));
  const matches = ids.map(id => byId.get(id)).filter((work): work is Customer => Boolean(work));
  if (!matches.length) return null;
  return (
    <details className="mb-4 rounded-2xl border border-slate-400/40 p-4">
      <summary className="cursor-pointer font-bold">Korábbi átadások · {matches.length} saját telepítés</summary>
      <p className="my-3 text-sm">A partneri hozzáférés megszűnt. A saját telepítéseidet ellenőrizheted itt. A listából nem állapítható meg, hogy a karbantartást elvégezték-e.</p>
      <ul className="divide-y divide-slate-400/30">
        {matches.slice(0, count).map(work => (
          <li key={work.activeAppointmentId}>
            <button type="button" className="w-full py-3 text-left" onClick={() => onOpen(work)}>
              <strong className="block">{work.name} · {work.date?.replaceAll("-", ".")}</strong>
              <span className="text-sm">{work.workAddress || displayAddress(work)}</span>
            </button>
          </li>
        ))}
      </ul>
      {count < matches.length ? <button type="button" className="py-3 font-bold underline" onClick={() => setCount(value => value + LIST_PAGE_SIZE)}>További telepítések</button> : null}
    </details>
  );
}
