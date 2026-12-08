"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { EntityManager, clientOptions } from "@/components/EntityManager";
import { Badge, Button, Checkbox, TextField } from "@/components/ui";
import { newId, useStore } from "@/lib/store";
import type { Contract } from "@/lib/types";
import { sha256Hex } from "@/lib/hash";
import { clientName } from "@/lib/selectors";

/** Shows whether a signed contract's text still matches the fingerprint taken at signing. */
function IntegrityBadge({ contract }: { contract: Contract }) {
  const [check, setCheck] = useState<{ body: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!contract.signature) return;
    let live = true;
    sha256Hex(contract.body).then((h) => {
      if (live) setCheck({ body: contract.body, ok: h === contract.signature?.fingerprint });
    });
    return () => {
      live = false;
    };
  }, [contract]);
  const ok = check && check.body === contract.body ? check.ok : null;
  if (!contract.signature) return <Badge>{contract.status}</Badge>;
  if (ok === null) return <Badge tone="info">Verifying…</Badge>;
  return ok ? (
    <Badge tone="ok">Signed · intact</Badge>
  ) : (
    <Badge tone="critical">Modified after signing</Badge>
  );
}

function SignDialog({ contract, onClose }: { contract: Contract | null; onClose: () => void }) {
  return (
    <Modal open={contract !== null} onClose={onClose} labelledBy="sign-title">
      {contract && <SignForm key={contract.id} contract={contract} onClose={onClose} />}
    </Modal>
  );
}

function SignForm({ contract, onClose }: { contract: Contract; onClose: () => void }) {
  const { upsert } = useStore();
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const sign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agree) return setError("Please confirm you agree to sign electronically.");
    const fingerprint = await sha256Hex(contract.body);
    const r = upsert("contracts", {
      ...contract,
      status: "signed",
      signature: { signerName: name.trim(), signedAt: new Date().toISOString(), fingerprint },
    });
    if (!r.ok) return setError(Object.values(r.errors)[0] ?? "Could not sign");
    onClose();
  };
  return (
    <form onSubmit={sign} className="space-y-4 p-6">
      <h2 id="sign-title" className="font-display text-2xl">
        Sign: {contract.title}
      </h2>
      <div
        className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-paper p-3 text-sm"
        tabIndex={0}
        aria-label="Contract text"
      >
        {contract.body}
      </div>
      <TextField label="Full legal name" required value={name} onChange={setName} />
      <Checkbox
        label="I agree that typing my name is my electronic signature on this document."
        checked={agree}
        onChange={setAgree}
      />
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <p className="text-xs text-muted">
        A SHA-256 fingerprint of the text is stored with the signature, so any later edit is detected.
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={name.trim().length < 2}>
          Sign
        </Button>
      </div>
    </form>
  );
}

export default function ContractsPage() {
  const [signing, setSigning] = useState<Contract | null>(null);
  return (
    <>
      <EntityManager
        collection="contracts"
        title="Contracts & eSign"
        singular="Contract"
        description="Draft agreements, collect a typed electronic signature, and detect any change made after signing."
        newItem={(d) => ({
          id: newId("k"),
          title: "",
          clientId: d.clients[0]?.id ?? "",
          body: "",
          status: "draft",
        })}
        fields={[
          { name: "title", label: "Title", kind: "text", required: true, full: true },
          { name: "clientId", label: "Client", kind: "select", options: clientOptions, required: true },
          {
            name: "status",
            label: "Status",
            kind: "select",
            options: [
              { value: "draft", label: "Draft" },
              { value: "sent", label: "Sent" },
              { value: "signed", label: "Signed" },
            ],
          },
          { name: "body", label: "Contract text", kind: "textarea", required: true },
        ]}
        rowActions={(c) =>
          !c.signature ? (
            <Button variant="secondary" onClick={() => setSigning(c)}>
              Sign
            </Button>
          ) : null
        }
        columns={[
          {
            header: "Contract",
            value: (c) => c.title,
            render: (c, d) => (
              <div>
                <p className="font-medium">{c.title}</p>
                <p className="text-xs text-muted">{clientName(d, c.clientId)}</p>
              </div>
            ),
          },
          { header: "Status", value: (c) => c.status, render: (c) => <IntegrityBadge contract={c} /> },
          {
            header: "Signed by",
            value: (c) =>
              c.signature
                ? `${c.signature.signerName} · ${new Date(c.signature.signedAt).toLocaleString("en-IN")}`
                : "—",
          },
        ]}
      />
      <SignDialog contract={signing} onClose={() => setSigning(null)} />
    </>
  );
}
