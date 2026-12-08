"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import type { CollectionKey, WorkspaceData } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Button, Checkbox, EmptyState, Loading, PageHeader, SelectField, TextArea, TextField } from "./ui";
import { downloadFile, toCsv } from "@/lib/csv";

type Item<K extends CollectionKey> = WorkspaceData[K][number];
type Option = { value: string; label: string };

export interface FieldDef {
  name: string;
  label: string;
  kind: "text" | "email" | "number" | "date" | "time" | "select" | "textarea" | "checkbox";
  options?: Option[] | ((data: WorkspaceData) => Option[]);
  required?: boolean;
  optional?: boolean; // empty string is saved as undefined
  hint?: string;
  full?: boolean;
}

export interface ColumnDef<T> {
  header: string;
  value: (item: T, data: WorkspaceData) => string | number;
  render?: (item: T, data: WorkspaceData) => ReactNode;
  align?: "right";
}

export interface EntityManagerProps<K extends CollectionKey> {
  collection: K;
  title: string;
  singular: string;
  description?: string;
  fields: FieldDef[];
  columns: ColumnDef<Item<K>>[];
  newItem: (data: WorkspaceData) => Item<K>;
  rowActions?: (item: Item<K>, data: WorkspaceData) => ReactNode;
  headerExtra?: (data: WorkspaceData) => ReactNode;
  sort?: (a: Item<K>, b: Item<K>) => number;
}

/**
 * Generic, accessible CRUD screen: searchable table, CSV export, and a modal
 * form validated by the collection's zod schema in the store.
 */
export function EntityManager<K extends CollectionKey>(props: EntityManagerProps<K>) {
  const { data, upsert, remove } = useStore();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Item<K> | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const dialogRef = useRef<HTMLDialogElement>(null);

  const rows = useMemo(() => {
    if (!data) return [];
    const list = [...(data[props.collection] as Item<K>[])];
    if (props.sort) list.sort(props.sort);
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) =>
      props.columns.some((c) => String(c.value(item, data)).toLowerCase().includes(q)),
    );
  }, [data, props, query]);

  if (!data) return <Loading />;

  const open = (item: Item<K>) => {
    setEditing(item);
    const initial: Record<string, unknown> = {};
    for (const f of props.fields) {
      const v = (item as unknown as Record<string, unknown>)[f.name];
      initial[f.name] = f.kind === "checkbox" ? Boolean(v) : v ?? "";
    }
    setForm(initial);
    setErrors({});
    dialogRef.current?.showModal();
  };

  const close = () => {
    dialogRef.current?.close();
    setEditing(null);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const next: Record<string, unknown> = { ...(editing as unknown as Record<string, unknown>) };
    for (const f of props.fields) {
      const raw = form[f.name];
      if (f.kind === "number") next[f.name] = raw === "" ? Number.NaN : Number(raw);
      else if (f.optional && raw === "") next[f.name] = undefined;
      else next[f.name] = raw;
    }
    const result = upsert(props.collection, next as unknown as Item<K>);
    if (result.ok) close();
    else setErrors(result.errors);
  };

  const exportCsv = () => {
    const csv = toCsv(
      props.columns.map((c) => c.header),
      rows.map((r) => props.columns.map((c) => c.value(r, data))),
    );
    downloadFile(`${props.collection}.csv`, csv, "text/csv");
  };

  const isNew = editing && !(data[props.collection] as Item<K>[]).some((x) => x.id === editing.id);

  return (
    <div>
      <PageHeader
        title={props.title}
        description={props.description}
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv} disabled={rows.length === 0}>Export CSV</Button>
            <Button onClick={() => open(props.newItem(data))}>New {props.singular}</Button>
          </>
        }
      />
      {props.headerExtra?.(data)}
      <div className="mb-3">
        <label htmlFor={`search-${props.collection}`} className="sr-only">Search {props.title}</label>
        <input
          id={`search-${props.collection}`}
          type="search"
          placeholder={`Search ${props.title.toLowerCase()}…`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full max-w-sm rounded-lg border border-line bg-white px-3 py-2 text-sm"
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState title={`No ${props.title.toLowerCase()} yet`} hint={`Create your first ${props.singular.toLowerCase()} to get started.`} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{props.title}</caption>
            <thead className="border-b border-line bg-paper/60 text-xs uppercase tracking-wide text-muted">
              <tr>
                {props.columns.map((c) => (
                  <th key={c.header} scope="col" className={`px-4 py-3 font-medium ${c.align === "right" ? "text-right" : ""}`}>{c.header}</th>
                ))}
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id} className="border-b border-line/70 last:border-0 hover:bg-paper/40">
                  {props.columns.map((c) => (
                    <td key={c.header} className={`px-4 py-3 align-top ${c.align === "right" ? "text-right tabular-nums" : ""}`}>
                      {c.render ? c.render(item, data) : c.value(item, data)}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      {props.rowActions?.(item, data)}
                      <Button variant="ghost" onClick={() => open(item)} aria-label={`Edit ${String(props.columns[0].value(item, data))}`}>Edit</Button>
                      <Button
                        variant="ghost"
                        className="text-red-700"
                        aria-label={`Delete ${String(props.columns[0].value(item, data))}`}
                        onClick={() => {
                          if (window.confirm(`Delete this ${props.singular.toLowerCase()}? This cannot be undone.`)) remove(props.collection, item.id);
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <dialog ref={dialogRef} onClose={() => setEditing(null)} aria-labelledby={`dlg-${props.collection}`} className="m-auto w-[min(640px,92vw)] rounded-2xl border border-line p-0 backdrop:bg-ink/40">
        {editing && (
          <form onSubmit={save} noValidate className="p-6">
            <h2 id={`dlg-${props.collection}`} className="font-display text-2xl text-ink">
              {isNew ? `New ${props.singular.toLowerCase()}` : `Edit ${props.singular.toLowerCase()}`}
            </h2>
            {errors._form && <p role="alert" className="mt-2 text-sm text-red-700">{errors._form}</p>}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {props.fields.map((f) => {
                const value = form[f.name];
                const set = (v: unknown) => setForm((p) => ({ ...p, [f.name]: v }));
                const wrap = (node: ReactNode) => (
                  <div key={f.name} className={f.full || f.kind === "textarea" ? "sm:col-span-2" : ""}>{node}</div>
                );
                if (f.kind === "checkbox") return wrap(<Checkbox label={f.label} checked={Boolean(value)} onChange={set} />);
                if (f.kind === "textarea")
                  return wrap(<TextArea label={f.label} value={String(value ?? "")} onChange={set} required={f.required} error={errors[f.name]} hint={f.hint} />);
                if (f.kind === "select") {
                  const opts = typeof f.options === "function" ? f.options(data) : f.options ?? [];
                  const withEmpty = f.optional ? [{ value: "", label: "None" }, ...opts] : opts;
                  return wrap(<SelectField label={f.label} value={String(value ?? "")} onChange={set} options={withEmpty} required={f.required} error={errors[f.name]} />);
                }
                return wrap(
                  <TextField
                    label={f.label}
                    type={f.kind}
                    step={f.kind === "number" ? "any" : undefined}
                    value={String(value ?? "")}
                    onChange={set}
                    required={f.required}
                    error={errors[f.name]}
                    hint={f.hint}
                  />,
                );
              })}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={close}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}

/** Option helpers for selects that reference other collections. */
export const clientOptions = (d: WorkspaceData): Option[] =>
  d.clients.map((c) => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name }));
export const projectOptions = (d: WorkspaceData): Option[] => d.projects.map((p) => ({ value: p.id, label: p.name }));
export const enumOptions = (values: readonly string[], label: (v: string) => string = (v) => v): Option[] =>
  values.map((v) => ({ value: v, label: label(v) }));
