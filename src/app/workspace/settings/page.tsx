"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import type { BusinessProfile } from "@/lib/types";
import { SERVICE_TYPES } from "@/lib/types";
import { SERVICE_LABELS } from "@/lib/compliance/purposeCode";
import { downloadFile } from "@/lib/csv";
import { todayISO } from "@/lib/dates";
import { Button, Card, Loading, PageHeader, SelectField, TextField } from "@/components/ui";
import { APP_CONFIG } from "@/lib/config";

export default function SettingsPage() {
  const { data } = useStore();
  if (!data) return <Loading />;
  // Re-mount the form whenever the stored profile changes (save, import, demo reset).
  return <SettingsForm key={JSON.stringify(data.profile)} initial={data.profile} />;
}

function SettingsForm({ initial }: { initial: BusinessProfile }) {
  const { updateProfile, exportJson, importJson, resetDemo, clearAll } = useStore();
  const [form, setForm] = useState<BusinessProfile>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const set = (k: keyof BusinessProfile) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const r = updateProfile(form);
    setErrors(r.ok ? {} : r.errors);
    setStatus(r.ok ? "Saved." : "Please fix the highlighted fields.");
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > APP_CONFIG.maxImportBytes) return setStatus("File is too large (max 5 MB).");
    const r = importJson(await file.text());
    setStatus(r.ok ? "Workspace imported." : (r.errors._form ?? "Import failed."));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Your business identity and GST details drive every invoice's tax treatment."
      />
      <Card title="Business profile">
        <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Business name"
            required
            value={form.name}
            onChange={set("name")}
            error={errors.name}
          />
          <TextField
            label="Owner name"
            required
            value={form.ownerName}
            onChange={set("ownerName")}
            error={errors.ownerName}
          />
          <TextField
            label="Billing email"
            type="email"
            value={form.email}
            onChange={set("email")}
            error={errors.email}
          />
          <TextField
            label="State of registration"
            value={form.state}
            onChange={set("state")}
            error={errors.state}
            hint="Decides CGST+SGST vs IGST for domestic clients"
          />
          <TextField
            label="GSTIN"
            value={form.gstin}
            onChange={set("gstin")}
            error={errors.gstin}
            hint="Leave blank if not GST-registered"
          />
          <SelectField
            label="Default service"
            value={form.defaultServiceType}
            onChange={set("defaultServiceType")}
            options={SERVICE_TYPES.map((s) => ({ value: s, label: SERVICE_LABELS[s] }))}
          />
          <TextField
            label="LUT ARN"
            value={form.lutNumber}
            onChange={set("lutNumber")}
            error={errors.lutNumber}
            hint="From GST RFD-11, filed each financial year"
          />
          <TextField
            label="LUT valid until"
            type="date"
            value={form.lutValidUntil}
            onChange={set("lutValidUntil")}
            error={errors.lutValidUntil}
          />
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button type="submit">Save profile</Button>
            <p role="status" aria-live="polite" className="text-sm text-muted">
              {status}
            </p>
          </div>
        </form>
      </Card>
      <Card title="Your data">
        <p className="mb-4 text-sm text-muted">
          CoLocal is local-first: your workspace is stored only in this browser. Export a backup regularly, or
          import one on another device.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() =>
              downloadFile(`colocal-backup-${todayISO()}.json`, exportJson(), "application/json")
            }
          >
            Export backup (JSON)
          </Button>
          <label className="inline-flex cursor-pointer items-center rounded-lg border border-line bg-white px-3.5 py-2 text-sm font-medium hover:bg-paper focus-within:outline focus-within:outline-2 focus-within:outline-accent">
            Import backup
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => onImport(e.target.files?.[0])}
            />
          </label>
          <Button
            variant="secondary"
            onClick={() => window.confirm("Replace everything with the demo workspace?") && resetDemo()}
          >
            Load demo data
          </Button>
          <Button
            variant="danger"
            onClick={() =>
              window.confirm(
                "Delete all clients, projects, invoices and other records? Your profile is kept. This cannot be undone.",
              ) && clearAll()
            }
          >
            Clear workspace
          </Button>
        </div>
      </Card>
    </div>
  );
}
