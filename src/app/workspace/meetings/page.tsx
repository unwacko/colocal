"use client";

import { EntityManager, clientOptions } from "@/components/EntityManager";
import { Badge } from "@/components/ui";
import { newId } from "@/lib/store";
import { addDays, todayISO } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { clientName } from "@/lib/selectors";
import { COMMON_TIMEZONES, istToClient } from "@/lib/timezone";

export default function MeetingsPage() {
  return (
    <EntityManager
      collection="meetings"
      title="Meetings"
      singular="Meeting"
      description="Schedule in IST and instantly see the time on your client's side, with a warning when it falls outside their working hours."
      newItem={(d) => ({
        id: newId("m"),
        title: "",
        clientId: d.clients[0]?.id ?? "",
        date: addDays(todayISO(), 1),
        time: "19:30",
        clientTimezone: "America/New_York",
        link: "",
      })}
      sort={(a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)}
      fields={[
        { name: "title", label: "Title", kind: "text", required: true, full: true },
        { name: "clientId", label: "Client", kind: "select", options: clientOptions, required: true },
        {
          name: "clientTimezone",
          label: "Client timezone",
          kind: "select",
          options: COMMON_TIMEZONES.map((z) => ({ value: z, label: z.replace("_", " ") })),
        },
        { name: "date", label: "Date (IST)", kind: "date", required: true },
        { name: "time", label: "Time (IST)", kind: "time", required: true },
        { name: "link", label: "Meeting link", kind: "text", hint: "https:// only", full: true },
      ]}
      columns={[
        {
          header: "Meeting",
          value: (m) => m.title,
          render: (m, d) => (
            <div>
              <p className="font-medium">{m.title}</p>
              <p className="text-xs text-muted">{clientName(d, m.clientId)}</p>
            </div>
          ),
        },
        {
          header: "Your time (IST)",
          value: (m) => `${m.date} ${m.time}`,
          render: (m) => `${formatDate(m.date)}, ${m.time}`,
        },
        {
          header: "Client's time",
          value: (m) => istToClient(m.date, m.time, m.clientTimezone)?.clientLocal ?? "",
          render: (m) => {
            const slot = istToClient(m.date, m.time, m.clientTimezone);
            if (!slot) return "—";
            return (
              <div className="flex flex-wrap items-center gap-2">
                <span>{slot.clientLocal}</span>
                {!slot.withinBusinessHours && <Badge tone="warning">Outside their 9–6</Badge>}
              </div>
            );
          },
        },
        {
          header: "Link",
          value: (m) => m.link,
          render: (m) =>
            m.link ? (
              <a className="text-accent underline" href={m.link} target="_blank" rel="noopener noreferrer">
                Join
              </a>
            ) : (
              "—"
            ),
        },
      ]}
    />
  );
}
