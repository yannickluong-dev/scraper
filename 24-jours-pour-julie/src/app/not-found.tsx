import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-6">
      <div className="paper max-w-sm rounded-3xl p-8 text-center gold-border">
        <h1 className="font-display text-2xl italic">Cette page n&apos;existe pas</h1>
        <Link href="/" className="btn-primary mt-6 inline-block rounded-full px-6 py-3 text-sm">
          Retour au calendrier
        </Link>
      </div>
    </main>
  );
}
