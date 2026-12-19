"use client";

import { IPhoneInstallHelp } from "./HomeScreenApp";

export function LoginScreen({ email, password, message, loading, onEmail, onPassword, onSubmit }: { email: string; password: string; message: string; loading: boolean; onEmail: (value: string) => void; onPassword: (value: string) => void; onSubmit: () => void }) {
  return (
    <main className="af-login min-h-screen bg-slate-950 px-4 py-6 text-slate-100">
      <div className="mx-auto flex min-h-[85svh] max-w-md items-center">
        <div className="w-full min-w-0 rounded-[2rem] border border-white/10 bg-slate-900/90 p-5 shadow-2xl sm:p-6">
          <div className="mb-6 text-center">
            <p className="af-login-brand">Alin<span>Flow</span></p>
            <h1 className="text-[clamp(1.55rem,7.9vw,2.25rem)] font-black leading-tight">Bejelentkezés</h1>
            <p className="mt-2 text-sm text-slate-400">Csak bejelentkezés után látható az ügyfél- és munkaadatbázis.</p>
          </div>
          <div className="space-y-4">
            <div><label htmlFor="login-email" className="mb-2 block text-sm font-black text-slate-300">Email</label><input id="login-email" autoComplete="username" className="input" type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(event) => onEmail(event.target.value.toLowerCase())} placeholder="email@pelda.hu" /></div>
            <div><label htmlFor="login-password" className="mb-2 block text-sm font-black text-slate-300">Jelszó</label><input id="login-password" autoComplete="current-password" className="input" type="password" value={password} onChange={(event) => onPassword(event.target.value)} placeholder="••••••••" onKeyDown={(event) => { if (event.key === "Enter" && !loading) onSubmit(); }} /></div>
            {message ? <div className="rounded-2xl border border-red-300/30 bg-red-400/10 p-4 text-sm font-bold text-red-100">{message}</div> : null}
            <button onClick={onSubmit} disabled={loading} className="w-full rounded-2xl bg-cyan-300 px-5 py-4 font-black text-slate-950 shadow-xl transition hover:scale-[1.01] disabled:cursor-wait disabled:opacity-60">{loading ? "Beléptetés..." : "Belépés"}</button>
          </div>
          <footer className="mt-4 text-center">
            <IPhoneInstallHelp />
            <a href="/adatvedelem/google-naptar" target="_blank" rel="noopener noreferrer" aria-label="Google Naptár adatkezelési tájékoztató (új lapon)" className="inline-flex min-h-11 items-center rounded-lg py-2 text-sm font-bold text-cyan-200 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300">Google Naptár adatkezelési tájékoztató</a>
          </footer>
        </div>
      </div>
    </main>
  );
}
