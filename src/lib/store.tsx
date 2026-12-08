"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import type { BusinessProfile, CollectionKey, WorkspaceData } from "./types";
import { collectionSchemas, profileSchema, workspaceSchema, fieldErrors } from "./schemas";
import { createSeedData } from "./seed";
import { APP_CONFIG } from "./config";

const STORAGE_KEY = "colocal.workspace.v1";

type Item<K extends CollectionKey> = WorkspaceData[K][number];
export type SaveResult = { ok: true } | { ok: false; errors: Record<string, string> };

interface StoreValue {
  data: WorkspaceData | null;
  upsert: <K extends CollectionKey>(key: K, item: Item<K>) => SaveResult;
  /** Validates untyped form input against the collection schema, then saves it. */
  upsertUnknown: (key: CollectionKey, input: unknown) => SaveResult;
  remove: (key: CollectionKey, id: string) => void;
  updateProfile: (profile: BusinessProfile) => SaveResult;
  importJson: (json: string) => SaveResult;
  exportJson: () => string;
  resetDemo: () => void;
  clearAll: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function newId(prefix = "id"): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

function load(): WorkspaceData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = workspaceSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data as WorkspaceData;
    }
  } catch {
    /* corrupted storage falls through to demo data */
  }
  return createSeedData();
}

function emptyWorkspace(profile: BusinessProfile): WorkspaceData {
  return {
    version: 1,
    profile,
    clients: [],
    deals: [],
    meetings: [],
    proposals: [],
    contracts: [],
    projects: [],
    tasks: [],
    timeEntries: [],
    invoices: [],
    expenses: [],
    messages: [],
    notes: [],
    objectives: [],
    automations: createSeedData().automations,
  };
}

/**
 * External store holding the workspace. React reads it through
 * useSyncExternalStore, which renders `null` on the server and during
 * hydration, then the browser's saved data: no hydration mismatch.
 */
let current: WorkspaceData | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function snapshot(): WorkspaceData | null {
  if (current === null && typeof window !== "undefined") current = load();
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setData(update: (prev: WorkspaceData | null) => WorkspaceData | null): void {
  const next = update(snapshot());
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      /* quota exceeded: keep working in memory */
    }
  }, APP_CONFIG.persistDebounceMs);
}

/**
 * Local-first workspace store. Data lives in the browser (localStorage), so
 * client and financial records never leave the user's device unless they
 * export them. Every write is validated with zod before it is applied.
 */
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const data = useSyncExternalStore(subscribe, snapshot, () => null);

  const upsertUnknown = useCallback((key: CollectionKey, input: unknown): SaveResult => {
    const parsed = collectionSchemas[key].safeParse(input);
    if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
    const clean = parsed.data as { id: string };
    setData((prev) => {
      if (!prev) return prev;
      const list = prev[key] as { id: string }[];
      const idx = list.findIndex((x) => x.id === clean.id);
      const next = idx === -1 ? [...list, clean] : list.map((x, i) => (i === idx ? clean : x));
      return { ...prev, [key]: next };
    });
    return { ok: true };
  }, []);

  const upsert = useCallback(
    <K extends CollectionKey>(key: K, item: Item<K>): SaveResult => upsertUnknown(key, item),
    [upsertUnknown],
  );

  const remove = useCallback((key: CollectionKey, id: string) => {
    setData((prev) =>
      prev ? { ...prev, [key]: (prev[key] as { id: string }[]).filter((x) => x.id !== id) } : prev,
    );
  }, []);

  const updateProfile = useCallback((profile: BusinessProfile): SaveResult => {
    const parsed = profileSchema.safeParse(profile);
    if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
    setData((prev) => (prev ? { ...prev, profile: parsed.data } : prev));
    return { ok: true };
  }, []);

  const importJson = useCallback((json: string): SaveResult => {
    try {
      const parsed = workspaceSchema.safeParse(JSON.parse(json));
      if (!parsed.success)
        return { ok: false, errors: { _form: "This file is not a valid CoLocal export." } };
      setData(() => parsed.data as WorkspaceData);
      return { ok: true };
    } catch {
      return { ok: false, errors: { _form: "Could not read the file as JSON." } };
    }
  }, []);

  const exportJson = useCallback(() => JSON.stringify(data, null, 2), [data]);
  const resetDemo = useCallback(() => setData(() => createSeedData()), []);
  const clearAll = useCallback(
    () => setData((prev) => emptyWorkspace(prev?.profile ?? createSeedData().profile)),
    [],
  );

  const value = useMemo(
    () => ({
      data,
      upsert,
      upsertUnknown,
      remove,
      updateProfile,
      importJson,
      exportJson,
      resetDemo,
      clearAll,
    }),
    [data, upsert, upsertUnknown, remove, updateProfile, importJson, exportJson, resetDemo, clearAll],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

/** Convenience hook for pages that only render once data has loaded. */
export function useWorkspace(): WorkspaceData | null {
  return useStore().data;
}
