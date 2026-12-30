"use client";
import { useState, type FormEvent } from "react";
import { Button, ErrorState, Field, Input } from "@/components/ui";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";
import { StepPage, type StepData } from "./StepPage";

const stamp = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function History() {
  return <StepPage step="history">{(data) => <Versions {...data} />}</StepPage>;
}

function Versions({ problem, versions }: StepData) {
  const [label, setLabel] = useState("");
  const [confirming, setConfirming] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const sorted = [...versions].sort((a, b) => b.id.localeCompare(a.id));

  async function run(action: () => Promise<void>, done: string) {
    setError(""); setMessage("");
    try {
      await action();
      setMessage(done); setConfirming("");
    } catch (e) {
      setError(storageMessage(e));
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    void run(() => getRepository().saveVersion(problem.id, label.trim() || "Saved by hand").then(() => setLabel("")), "Version saved.");
  }

  return (
    <>
      <form onSubmit={save} className="flex flex-col gap-3">
        <Field label="Name this version" hint="Optional. Versions are also saved before deletions, exports and restores.">
          {(p) => <Input {...p} name="label" autoComplete="off" maxLength={200} value={label} onChange={(e) => setLabel(e.target.value)} />}
        </Field>
        <div><Button type="submit">Save version</Button></div>
      </form>
      <div aria-live="polite">{message && <p>✓ {message}</p>}</div>
      {error && <ErrorState message={error} />}
      {sorted.length === 0 ? <p className="text-muted">No versions yet.</p> : (
        <ul className="flex flex-col gap-3">
          {sorted.map((v) => (
            <li key={v.id} className="min-w-0 rounded-card border border-line bg-elevated p-4">
              <p className="break-words font-semibold">{v.label}</p>
              <p className="text-muted">{stamp.format(new Date(v.createdAt))}{v.auto ? ", saved automatically" : ""}. Claims: {v.data.statements.length}, actions: {v.data.actionItems.length}.</p>
              {confirming === v.id ? (
                <div role="group" aria-label="Confirm restore" className="mt-3 flex flex-wrap items-center gap-3">
                  <span>Replace this analysis with that version? The current state is saved first.</span>
                  <Button onClick={() => run(() => getRepository().restoreVersion(v.id), "Version restored.")}>Restore version</Button>
                  <Button variant="quiet" onClick={() => setConfirming("")}>Keep current</Button>
                </div>
              ) : (
                <div className="mt-3"><Button variant="secondary" aria-label={`Restore ${v.label}`} onClick={() => setConfirming(v.id)}>Restore…</Button></div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
