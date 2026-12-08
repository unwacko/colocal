"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui";

/** Route-level error boundary: keeps the shell usable and offers a retry. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[ui] render error", error.digest ?? error.message);
  }, [error]);

  return (
    <main id="main" className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="font-display text-4xl">Something went wrong</h1>
      <p className="mt-3 text-muted">Your data is safe in this browser. Try again, or reload the page.</p>
      <div className="mt-6 flex justify-center">
        <Button onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}
