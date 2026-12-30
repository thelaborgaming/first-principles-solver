"use client";
import { useRef, useState, type ChangeEvent } from "react";
import { Button, ErrorState } from "@/components/ui";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";
import { parseBackup, toBackup } from "@/lib/export/backup";
import type { Snapshot } from "@/lib/validation/schemas";

export function BackupPanel({ data }: { data: Snapshot }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Snapshot | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function download() {
    const url = URL.createObjectURL(new Blob([toBackup(data)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `first-principles-backup-${new Date().toLocaleDateString("en-CA")}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setError(""); setMessage("Backup downloaded. Keep it somewhere private.");
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(""); setMessage(""); setPending(null);
    try {
      setPending(parseBackup(await file.text()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file could not be read.");
    }
  }

  async function restore(snapshot: Snapshot) {
    setBusy(true); setError("");
    try {
      await getRepository().replaceAll(snapshot);
      setPending(null); setMessage("Backup restored.");
    } catch (e) {
      setError(storageMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="backup-heading" className="border-t border-line pt-6">
      <h2 id="backup-heading">Backup</h2>
      <p className="mt-2 text-muted">Your work is saved only in this browser. Download a backup to keep a copy or move it to another device.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="secondary" onClick={download} disabled={busy || data.problems.length === 0}>Download backup</Button>
        <Button variant="secondary" onClick={() => fileInput.current?.click()} disabled={busy}>Restore backup…</Button>
        <input ref={fileInput} type="file" name="backup" accept="application/json,.json" onChange={chooseFile} className="hidden" />
      </div>
      {pending && (
        <div role="group" aria-label="Confirm restore" className="mt-4 rounded-card border border-control bg-surface p-4">
          <p>Restoring replaces everything here (analyses: {data.problems.length}) with the backup (analyses: {pending.problems.length}).</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button onClick={() => restore(pending)} disabled={busy}>Replace with backup</Button>
            <Button variant="quiet" onClick={() => setPending(null)}>Keep current data</Button>
          </div>
        </div>
      )}
      <div aria-live="polite">{message && <p className="mt-3">✓ {message}</p>}</div>
      {error && <div className="mt-3"><ErrorState message={error} /></div>}
    </section>
  );
}
