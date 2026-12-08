"use client";

import { useState, type ReactNode } from "react";
import type { CollectionKey, WorkspaceData } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Modal } from "../Modal";
import { Button, Checkbox, SelectField, TextArea, TextField } from "../ui";
import { fromFormValues, toFormValues, type FieldDef, type FormValues } from "./types";

interface Props {
  collection: CollectionKey;
  singular: string;
  fields: FieldDef[];
  data: WorkspaceData;
  item: { id: string } | null;
  isNew: boolean;
  onClose: () => void;
}

/** Modal create/edit form; the store validates input with the collection's zod schema. */
export function EntityForm({ item, onClose, collection, ...rest }: Props) {
  const titleId = `dlg-${collection}`;
  return (
    <Modal open={item !== null} onClose={onClose} labelledBy={titleId}>
      {item && (
        <FormBody
          key={item.id}
          item={item}
          onClose={onClose}
          collection={collection}
          titleId={titleId}
          {...rest}
        />
      )}
    </Modal>
  );
}

function FormBody({
  item,
  onClose,
  collection,
  singular,
  fields,
  data,
  isNew,
  titleId,
}: Omit<Props, "item"> & { item: { id: string }; titleId: string }) {
  const { upsertUnknown } = useStore();
  const [values, setValues] = useState<FormValues>(() => toFormValues(item, fields));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const result = upsertUnknown(collection, fromFormValues(item, values, fields));
    if (result.ok) onClose();
    else setErrors(result.errors);
  };

  const renderField = (f: FieldDef): ReactNode => {
    const value = values[f.name];
    const set = (v: unknown) => setValues((p) => ({ ...p, [f.name]: v }));
    const common = { label: f.label, required: f.required, error: errors[f.name] };
    switch (f.kind) {
      case "checkbox":
        return <Checkbox label={f.label} checked={Boolean(value)} onChange={set} />;
      case "textarea":
        return <TextArea {...common} value={String(value ?? "")} onChange={set} hint={f.hint} />;
      case "select": {
        const opts = typeof f.options === "function" ? f.options(data) : (f.options ?? []);
        const options = f.optional ? [{ value: "", label: "None" }, ...opts] : opts;
        return <SelectField {...common} value={String(value ?? "")} onChange={set} options={options} />;
      }
      default:
        return (
          <TextField
            {...common}
            type={f.kind}
            step={f.kind === "number" ? "any" : undefined}
            value={String(value ?? "")}
            onChange={set}
            hint={f.hint}
          />
        );
    }
  };

  return (
    <form onSubmit={save} noValidate className="p-6">
      <h2 id={titleId} className="font-display text-2xl text-ink">
        {isNew ? "New" : "Edit"} {singular.toLowerCase()}
      </h2>
      {errors._form && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {errors._form}
        </p>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name} className={f.full || f.kind === "textarea" ? "sm:col-span-2" : ""}>
            {renderField(f)}
          </div>
        ))}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </div>
    </form>
  );
}
