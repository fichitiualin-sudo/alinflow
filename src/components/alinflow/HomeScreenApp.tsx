"use client";

import { useEffect, useState } from "react";

export function AppLaunch({ message }: { message: string }) {
  return (
    <main className="af-launch">
      <div role="status" aria-atomic="true">
        <h1>Alin<span>Flow</span></h1>
        <p>{message}</p>
      </div>
    </main>
  );
}

export function IPhoneInstallHelp() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (typeof navigator === "undefined" || !/iPhone|iPod/i.test(navigator.userAgent)) return;
    const installed = (navigator as Navigator & { standalone?: boolean }).standalone
      || window.matchMedia("(display-mode: standalone)").matches;
    setVisible(!installed);
  }, []);
  if (!visible) return null;

  return (
    <details className="af-install">
      <summary>
        <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 14V2m-4 4 4-4 4 4M7 10H4v11h16V10h-3" />
        </svg>
        AlinFlow a Főképernyőre
      </summary>
      <ol>
        <li>A Safariban nyisd meg a <b>Megosztás</b> menüt.</li>
        <li>Válaszd a <b>Hozzáadás a Főképernyőhöz</b> lehetőséget.</li>
        <li>Ha látod a <b>Megnyitás webappként</b> kapcsolót, kapcsold be, majd koppints a <b>Hozzáadás</b> gombra.</li>
      </ol>
      <p>Az első indításkor az app újra kérheti a bejelentkezést. A mentéshez internetkapcsolat kell.</p>
    </details>
  );
}
