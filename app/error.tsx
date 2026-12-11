"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-[60vh] max-w-md place-items-center px-4 text-center">
      <div>
        <p className="text-3xl">⚠️</p>
        <h1 className="display mt-3 text-2xl font-semibold">Something did not load</h1>
        <p className="mt-2 text-sm text-muted">
          The app could not reach the database. Check your internet, then try again. On Vercel, open{" "}
          <code className="text-text">/api/health</code> to see the database status.
        </p>
        <button type="button" onClick={reset} className="btn btn-accent mt-5">
          Try again
        </button>
      </div>
    </main>
  );
}
