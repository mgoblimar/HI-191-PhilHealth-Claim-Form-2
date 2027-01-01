import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-20">
      <h1 className="text-3xl font-extrabold">Page not found</h1>
      <p className="mt-2">The page or claim does not exist, or your account cannot open it.</p>
      <Link href="/" className="link mt-4 inline-block">
        Go to your portal
      </Link>
    </main>
  );
}
