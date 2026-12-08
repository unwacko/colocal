"use client";

import { EntityManager, enumOptions, projectOptions } from "@/components/EntityManager";
import { Badge, Button } from "@/components/ui";
import { newId, useStore } from "@/lib/store";
import { PRIORITIES, TASK_STATUSES, type Task } from "@/lib/types";
import { addDays, daysBetween, todayISO } from "@/lib/dates";
import { titleCase } from "@/lib/format";
import { projectName } from "@/lib/selectors";

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

export default function TasksPage() {
  const { upsert } = useStore();
  const today = todayISO();
  const advance = (t: Task) => {
    const next = TASK_STATUSES[Math.min(TASK_STATUSES.indexOf(t.status) + 1, TASK_STATUSES.length - 1)];
    upsert("tasks", { ...t, status: next });
  };
  return (
    <EntityManager
      collection="tasks"
      title="Tasks"
      singular="Task"
      description="Sorted by status, then priority, then due date, so the next thing to do is always on top."
      newItem={(d) => ({
        id: newId("t"),
        title: "",
        projectId: d.projects[0]?.id ?? "",
        status: "todo",
        priority: "medium",
        dueDate: addDays(today, 3),
        assignee: "",
      })}
      sort={(a, b) =>
        Number(a.status === "done") - Number(b.status === "done") ||
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        a.dueDate.localeCompare(b.dueDate)
      }
      headerExtra={(d) => (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TASK_STATUSES.map((s) => (
            <div key={s} className="rounded-xl border border-line bg-white p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">{titleCase(s)}</p>
              <p className="mt-1 text-lg font-semibold">{d.tasks.filter((t) => t.status === s).length}</p>
            </div>
          ))}
        </div>
      )}
      fields={[
        { name: "title", label: "Task", kind: "text", required: true, full: true },
        { name: "projectId", label: "Project", kind: "select", options: projectOptions, required: true },
        { name: "assignee", label: "Assignee", kind: "text" },
        { name: "status", label: "Status", kind: "select", options: enumOptions(TASK_STATUSES, titleCase) },
        { name: "priority", label: "Priority", kind: "select", options: enumOptions(PRIORITIES, titleCase) },
        { name: "dueDate", label: "Due date", kind: "date", required: true },
      ]}
      rowActions={(t) =>
        t.status !== "done" ? (
          <Button
            variant="secondary"
            onClick={() => advance(t)}
            aria-label={`Move ${t.title} to next status`}
          >
            Advance
          </Button>
        ) : null
      }
      columns={[
        {
          header: "Task",
          value: (t) => t.title,
          render: (t, d) => (
            <div>
              <p className="font-medium">{t.title}</p>
              <p className="text-xs text-muted">
                {projectName(d, t.projectId)}
                {t.assignee ? ` · ${t.assignee}` : ""}
              </p>
            </div>
          ),
        },
        {
          header: "Status",
          value: (t) => t.status,
          render: (t) => <Badge tone={t.status === "done" ? "ok" : "neutral"}>{titleCase(t.status)}</Badge>,
        },
        {
          header: "Priority",
          value: (t) => t.priority,
          render: (t) => (
            <Badge
              tone={t.priority === "high" ? "critical" : t.priority === "medium" ? "warning" : "neutral"}
            >
              {titleCase(t.priority)}
            </Badge>
          ),
        },
        {
          header: "Due",
          value: (t) => t.dueDate,
          render: (t) =>
            t.status !== "done" && daysBetween(t.dueDate, today) > 0 ? (
              <Badge tone="critical">Overdue · {t.dueDate}</Badge>
            ) : (
              t.dueDate
            ),
        },
      ]}
    />
  );
}
