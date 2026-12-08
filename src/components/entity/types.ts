import type { ReactNode } from "react";
import type { CollectionKey, WorkspaceData } from "@/lib/types";

export type Item<K extends CollectionKey> = WorkspaceData[K][number];
export type Option = { value: string; label: string };
export type FormValues = Record<string, unknown>;

export interface FieldDef {
  name: string;
  label: string;
  kind: "text" | "email" | "number" | "date" | "time" | "select" | "textarea" | "checkbox";
  options?: Option[] | ((data: WorkspaceData) => Option[]);
  required?: boolean;
  /** Empty input is saved as `undefined` rather than "". */
  optional?: boolean;
  hint?: string;
  full?: boolean;
}

export interface ColumnDef<T> {
  header: string;
  value: (item: T, data: WorkspaceData) => string | number;
  render?: (item: T, data: WorkspaceData) => ReactNode;
  align?: "right";
}

/** Copies a record's fields into plain form values (checkboxes as booleans, missing as ""). */
export function toFormValues(item: object, fields: FieldDef[]): FormValues {
  const source: FormValues = Object.fromEntries(Object.entries(item));
  return Object.fromEntries(
    fields.map((f) => [f.name, f.kind === "checkbox" ? Boolean(source[f.name]) : (source[f.name] ?? "")]),
  );
}

/** Merges form values back onto the original record, coercing numbers and optional blanks. */
export function fromFormValues(item: object, values: FormValues, fields: FieldDef[]): FormValues {
  const next: FormValues = Object.fromEntries(Object.entries(item));
  for (const f of fields) {
    const raw = values[f.name];
    if (f.kind === "number") next[f.name] = raw === "" ? Number.NaN : Number(raw);
    else if (f.optional && raw === "") next[f.name] = undefined;
    else next[f.name] = raw;
  }
  return next;
}
