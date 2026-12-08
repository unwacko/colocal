"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { CollectionKey, WorkspaceData } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Button, EmptyState, Loading, PageHeader } from "./ui";
import { downloadFile, toCsv } from "@/lib/csv";
import { EntityForm } from "./entity/EntityForm";
import type { ColumnDef, FieldDef, Item, Option } from "./entity/types";

export type { ColumnDef, FieldDef } from "./entity/types";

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
  const { data, remove } = useStore();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Item<K> | null>(null);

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
            <Button variant="secondary" onClick={exportCsv} disabled={rows.length === 0}>
              Export CSV
            </Button>
            <Button onClick={() => setEditing(props.newItem(data))}>New {props.singular}</Button>
          </>
        }
      />
      {props.headerExtra?.(data)}
      <div className="mb-3">
        <label htmlFor={`search-${props.collection}`} className="sr-only">
          Search {props.title}
        </label>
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
        <EmptyState
          title={`No ${props.title.toLowerCase()} yet`}
          hint={`Create your first ${props.singular.toLowerCase()} to get started.`}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{props.title}</caption>
            <thead className="border-b border-line bg-paper/60 text-xs uppercase tracking-wide text-muted">
              <tr>
                {props.columns.map((c) => (
                  <th
                    key={c.header}
                    scope="col"
                    className={`px-4 py-3 font-medium ${c.align === "right" ? "text-right" : ""}`}
                  >
                    {c.header}
                  </th>
                ))}
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id} className="border-b border-line/70 last:border-0 hover:bg-paper/40">
                  {props.columns.map((c) => (
                    <td
                      key={c.header}
                      className={`px-4 py-3 align-top ${c.align === "right" ? "text-right tabular-nums" : ""}`}
                    >
                      {c.render ? c.render(item, data) : c.value(item, data)}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      {props.rowActions?.(item, data)}
                      <Button
                        variant="ghost"
                        onClick={() => setEditing(item)}
                        aria-label={`Edit ${String(props.columns[0].value(item, data))}`}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        className="text-red-700"
                        aria-label={`Delete ${String(props.columns[0].value(item, data))}`}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete this ${props.singular.toLowerCase()}? This cannot be undone.`,
                            )
                          )
                            remove(props.collection, item.id);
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

      <EntityForm
        collection={props.collection}
        singular={props.singular}
        fields={props.fields}
        data={data}
        item={editing}
        isNew={Boolean(isNew)}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

/** Option helpers for selects that reference other collections. */
export const clientOptions = (d: WorkspaceData): Option[] =>
  d.clients.map((c) => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name }));
export const projectOptions = (d: WorkspaceData): Option[] =>
  d.projects.map((p) => ({ value: p.id, label: p.name }));
export const enumOptions = (values: readonly string[], label: (v: string) => string = (v) => v): Option[] =>
  values.map((v) => ({ value: v, label: label(v) }));
