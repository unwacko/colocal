"use client";

import { useCallback, useState } from "react";
import type { Currency } from "@/lib/types";
import { fetchLiveRate } from "@/lib/api";

/**
 * Fetches the live ECB rate for a currency and exposes a human-readable status.
 * `onRate` receives the rate on success so callers decide where to store it.
 */
export function useLiveRate(onRate: (rate: number) => void) {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (currency: Currency) => {
      setLoading(true);
      setStatus("Fetching…");
      const result = await fetchLiveRate(currency);
      setLoading(false);
      if (result.ok) {
        onRate(result.value.rate);
        setStatus(result.value.date ? `ECB reference rate for ${result.value.date}` : "");
      } else {
        setStatus(result.error);
      }
    },
    [onRate],
  );

  return { status, loading, load };
}
