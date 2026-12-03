export default function LoadingAccount() {
  return <main className="mx-auto max-w-6xl px-4 py-8" aria-busy="true">
    <p role="status" className="mb-5">Loading workspace… / कार्यक्षेत्र लोड हो रहा है…</p>
    <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 motion-safe:animate-pulse">
      {Array.from({length:6},(_,i)=><div key={i} className="h-28 rounded-xl border border-[var(--border)] bg-[var(--selected)]"/>)}
    </div>
  </main>;
}

