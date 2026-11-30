"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-6">
      <div className="paper max-w-sm rounded-3xl p-8 text-center gold-border">
        <h1 className="font-display text-2xl italic">Un petit flocon s&apos;est égaré…</h1>
        <p className="mt-3 text-sm">Quelque chose n&apos;a pas fonctionné. Réessaie dans un instant.</p>
        <button type="button" onClick={reset} className="btn-primary mt-6 rounded-full px-6 py-3 text-sm">
          Réessayer
        </button>
      </div>
    </main>
  );
}
