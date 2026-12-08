"use client";

import { useEffect, useState } from "react";
import { EntityManager, projectOptions } from "@/components/EntityManager";
import { Badge, Button, Card, SelectField, TextField } from "@/components/ui";
import { newId, useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { projectName } from "@/lib/selectors";

/** Live timer that writes a validated time entry when stopped. */
function Timer() {
  const { data, upsert } = useStore();
  const [projectId, setProjectId] = useState("");
  const [desc, setDesc] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState("");

  useEffect(() => {
    if (!startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [startedAt]);

  if (!data) return null;
  const pid = projectId || data.projects[0]?.id || "";
  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  const stop = () => {
    const minutes = Math.max(1, Math.round(elapsed / 60));
    const r = upsert("timeEntries", {
      id: newId("te"),
      projectId: pid,
      description: desc,
      date: todayISO(),
      minutes,
      billable: true,
    });
    if (!r.ok) return setError(Object.values(r.errors)[0] ?? "Could not save");
    setStartedAt(null);
    setDesc("");
    setError("");
  };
  return (
    <Card title="Timer" className="mb-6">
      <div className="grid items-end gap-4 sm:grid-cols-4">
        <SelectField label="Project" value={pid} onChange={setProjectId} options={projectOptions(data)} />
        <div className="sm:col-span-2">
          <TextField label="What are you working on?" value={desc} onChange={setDesc} />
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xl tabular-nums" aria-live="off">
            {new Date(elapsed * 1000).toISOString().slice(11, 19)}
          </span>
          {startedAt ? (
            <Button onClick={stop}>Stop & save</Button>
          ) : (
            <Button
              onClick={() => {
                setStartedAt(Date.now());
                setNow(Date.now());
              }}
              disabled={!pid}
            >
              Start
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </Card>
  );
}

export default function TimePage() {
  return (
    <>
      <Timer />
      <EntityManager
        collection="timeEntries"
        title="Time entries"
        singular="Time entry"
        description="Billable hours roll up into project budget burn and effective hourly rate."
        newItem={(d) => ({
          id: newId("te"),
          projectId: d.projects[0]?.id ?? "",
          description: "",
          date: todayISO(),
          minutes: 60,
          billable: true,
        })}
        sort={(a, b) => b.date.localeCompare(a.date)}
        fields={[
          { name: "projectId", label: "Project", kind: "select", options: projectOptions, required: true },
          { name: "date", label: "Date", kind: "date", required: true },
          { name: "minutes", label: "Minutes", kind: "number", required: true },
          { name: "billable", label: "Billable", kind: "checkbox" },
          { name: "description", label: "Description", kind: "text", full: true },
        ]}
        columns={[
          {
            header: "Description",
            value: (t) => t.description || "(no description)",
            render: (t, d) => (
              <div>
                <p className="font-medium">{t.description || "(no description)"}</p>
                <p className="text-xs text-muted">{projectName(d, t.projectId)}</p>
              </div>
            ),
          },
          { header: "Date", value: (t) => t.date },
          {
            header: "Duration",
            value: (t) => t.minutes,
            render: (t) => formatMinutes(t.minutes),
            align: "right",
          },
          {
            header: "Billable",
            value: (t) => (t.billable ? "Yes" : "No"),
            render: (t) => (t.billable ? <Badge tone="ok">Billable</Badge> : <Badge>Internal</Badge>),
          },
        ]}
      />
    </>
  );
}
