"use client";

import { useEffect, useRef, useState } from "react";
import { newId, useStore } from "@/lib/store";
import { Button, Card, Loading, PageHeader, TextField } from "@/components/ui";

const CHANNELS = ["general", "clients", "billing"];

export default function ChatPage() {
  const { data, upsert, remove } = useStore();
  const [channel, setChannel] = useState("general");
  const [author, setAuthor] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const count = data?.messages.length ?? 0;
  useEffect(() => endRef.current?.scrollIntoView({ block: "nearest" }), [count, channel]);
  if (!data) return <Loading />;
  const name = author || data.profile.ownerName.split(" ")[0];
  const messages = data.messages
    .filter((m) => m.channel === channel)
    .sort((a, b) => a.at.localeCompare(b.at));

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const r = upsert("messages", {
      id: newId("msg"),
      channel,
      author: name,
      text,
      at: new Date().toISOString(),
    });
    if (!r.ok) return setError(r.errors.text ?? "Message could not be sent");
    setText("");
    setError("");
  };

  return (
    <div>
      <PageHeader
        title="Team chat"
        description="Lightweight channels for your team. Messages are stored on this device; export the workspace to share a snapshot."
      />
      <div className="grid gap-6 lg:grid-cols-4">
        <nav aria-label="Channels" className="flex gap-2 lg:flex-col">
          {CHANNELS.map((c) => (
            <Button
              key={c}
              variant={c === channel ? "primary" : "secondary"}
              aria-current={c === channel ? "true" : undefined}
              onClick={() => setChannel(c)}
              className="justify-start"
            >
              # {c}
            </Button>
          ))}
        </nav>
        <Card title={`# ${channel}`} className="lg:col-span-3">
          <div
            className="h-80 space-y-3 overflow-y-auto pr-1"
            role="log"
            aria-live="polite"
            aria-label={`Messages in ${channel}`}
          >
            {messages.length === 0 && <p className="text-sm text-muted">No messages yet.</p>}
            {messages.map((m) => (
              <div key={m.id} className="group rounded-lg bg-paper p-3 text-sm">
                <div className="flex items-center justify-between">
                  <p>
                    <strong>{m.author}</strong>{" "}
                    <span className="text-xs text-muted">
                      {new Date(m.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  </p>
                  <button
                    type="button"
                    className="text-xs text-muted underline opacity-0 focus:opacity-100 group-hover:opacity-100"
                    onClick={() => remove("messages", m.id)}
                  >
                    Delete
                  </button>
                </div>
                <p className="mt-1 whitespace-pre-wrap">{m.text}</p>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          <form onSubmit={send} className="mt-4 grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
            <TextField label="Your name" value={name} onChange={setAuthor} />
            <TextField label="Message" value={text} onChange={setText} error={error} />
            <Button type="submit" disabled={!text.trim()}>
              Send
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
