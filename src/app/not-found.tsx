import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="font-display text-4xl">Page not found</h1>
      <p className="mt-3 text-muted">That page doesn’t exist. Head back to your workspace.</p>
      <Link
        href="/workspace"
        className="mt-6 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-paper"
      >
        Open workspace
      </Link>
    </main>
  );
}
