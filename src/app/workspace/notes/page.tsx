"use client";

import { useState } from "react";
import { EntityManager } from "@/components/EntityManager";
import { Button, Card, TextField } from "@/components/ui";
import { newId, useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import type { Objective } from "@/lib/types";

/** Progress toward a key result; handles "lower is better" targets (current above target). */
function krProgress(current: number, target: number): number {
  if (!(target > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

function Okrs() {
  const { data, upsert, remove } = useStore();
  const [title, setTitle] = useState("");
  const [quarter, setQuarter] = useState("Q1");
  const [error, setError] = useState("");
  if (!data) return null;
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const r = upsert("objectives", { id: newId("o"), title, quarter, keyResults: [] });
    if (!r.ok) return setError(Object.values(r.errors)[0] ?? "Invalid objective");
    setTitle("");
    setError("");
  };
  const update = (o: Objective, patch: Partial<Objective>) => upsert("objectives", { ...o, ...patch });
  return (
    <Card title="Objectives & key results" className="mb-8">
      <div className="space-y-4">
        {data.objectives.map((o) => {
          const avg = o.keyResults.length
            ? Math.round(
                o.keyResults.reduce((s, k) => s + krProgress(k.current, k.target), 0) / o.keyResults.length,
              )
            : 0;
          return (
            <div key={o.id} className="rounded-xl border border-line p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">
                  {o.title}{" "}
                  <span className="text-xs text-muted">
                    · {o.quarter} · {avg}%
                  </span>
                </p>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    onClick={() =>
                      update(o, {
                        keyResults: [...o.keyResults, { label: "New key result", target: 10, current: 0 }],
                      })
                    }
                  >
                    Add KR
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-red-700"
                    onClick={() => window.confirm("Delete this objective?") && remove("objectives", o.id)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
              <ul className="mt-3 space-y-3">
                {o.keyResults.map((k, i) => {
                  const setKr = (patch: Partial<typeof k>) =>
                    update(o, { keyResults: o.keyResults.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                  const pct = krProgress(k.current, k.target);
                  return (
                    <li key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_6rem_6rem_8rem]">
                      <TextField label="Key result" value={k.label} onChange={(v) => setKr({ label: v })} />
                      <TextField
                        label="Current"
                        type="number"
                        value={k.current}
                        onChange={(v) => setKr({ current: Math.max(0, Number(v) || 0) })}
                      />
                      <TextField
                        label="Target"
                        type="number"
                        value={k.target}
                        onChange={(v) => setKr({ target: Math.max(1, Number(v) || 1) })}
                      />
                      <div className="pb-2">
                        <div
                          className="h-2 rounded-full bg-paper"
                          role="progressbar"
                          aria-label={`${k.label} progress`}
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div className="h-2 rounded-full bg-accent" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="mt-1 text-right text-xs text-muted">{pct}%</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <form onSubmit={add} className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_8rem_auto]">
        <TextField label="New objective" value={title} onChange={setTitle} error={error} />
        <TextField label="Quarter" value={quarter} onChange={setQuarter} />
        <Button type="submit" disabled={!title.trim()}>
          Add objective
        </Button>
      </form>
    </Card>
  );
}

export default function NotesPage() {
  return (
    <>
      <Okrs />
      <EntityManager
        collection="notes"
        title="Notes"
        singular="Note"
        description="Checklists, call notes and SOPs, searchable and exportable."
        newItem={() => ({ id: newId("n"), title: "", body: "", updatedAt: todayISO() })}
        sort={(a, b) => b.updatedAt.localeCompare(a.updatedAt)}
        fields={[
          { name: "title", label: "Title", kind: "text", required: true, full: true },
          { name: "body", label: "Note", kind: "textarea" },
          { name: "updatedAt", label: "Date", kind: "date", required: true },
        ]}
        columns={[
          {
            header: "Note",
            value: (n) => n.title,
            render: (n) => (
              <div>
                <p className="font-medium">{n.title}</p>
                <p className="line-clamp-2 max-w-xl text-xs text-muted">{n.body}</p>
              </div>
            ),
          },
          { header: "Updated", value: (n) => n.updatedAt },
        ]}
      />
    </>
  );
}
