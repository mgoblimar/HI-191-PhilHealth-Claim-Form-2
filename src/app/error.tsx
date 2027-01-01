"use client";

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-20">
      <h1 className="text-3xl font-extrabold">Something went wrong</h1>
      <p className="mt-2">Nothing was saved from your last action. Try again, or go back and reload.</p>
      <button className="btn btn-primary mt-4" onClick={retry}>
        Try again
      </button>
    </main>
  );
}
