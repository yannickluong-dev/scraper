"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "../Logo";

const LINKS = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/puzzle", label: "Puzzle" },
  { href: "/admin/reglages", label: "Réglages" },
];

export default function AdminShell({ children, title, actions }: { children: React.ReactNode; title: string; actions?: React.ReactNode }) {
  const path = usePathname() ?? "";
  async function logout() {
    await fetch("/api/auth/logout?role=admin", { method: "POST" });
    window.location.replace("/admin/connexion");
  }
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-gold/30 bg-cream/90 backdrop-blur safe-top">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pb-2">
          <Link href="/admin" className="flex items-center gap-2 font-display text-lg italic text-cocoa-dark">
            <Logo size={30} />
            24 jours · Admin
          </Link>
          <button type="button" onClick={logout} className="text-xs text-cocoa/80 underline underline-offset-4">
            Déconnexion
          </button>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 pb-2 text-sm" aria-label="Administration">
          {LINKS.map((l) => {
            const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 ${active ? "bg-cocoa text-ivory" : "bg-ivory gold-border"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6 safe-bottom">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl italic text-cocoa-dark sm:text-3xl">{title}</h1>
          {actions}
        </div>
        {children}
      </main>
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-ivory p-5 gold-border shadow-sm ${className}`}>{children}</section>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-cocoa-dark">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-cocoa/75">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-gold/50 bg-white/70 px-3 py-2.5 text-[16px] text-cocoa-dark outline-none focus:border-cocoa/60 focus:ring-2 focus:ring-champagne/50";

export function Toast({ message, tone = "ok" }: { message: string | null; tone?: "ok" | "error" }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className={`fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[90] mx-auto max-w-sm rounded-2xl px-4 py-3 text-center text-sm shadow-lg ${
        tone === "ok" ? "bg-cocoa text-ivory" : "bg-rose-deep text-ivory"
      }`}
    >
      {message}
    </div>
  );
}
