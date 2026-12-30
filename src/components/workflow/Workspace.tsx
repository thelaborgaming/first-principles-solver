"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState, type ChangeEvent } from "react";
import { Button, Card, EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";
import { parseBackup, toBackup } from "@/lib/export/backup";
import { sampleData } from "@/lib/seed/sample";
import type { Snapshot } from "@/lib/validation/schemas";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function Workspace() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Snapshot | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const query = useLiveQuery(async () => {
    try {
      return { data: await getRepository().exportAll() };
    } catch (e) {
      return { failure: storageMessage(e) };
    }
  }, []);

  if (!query) return <LoadingState label="Opening your workspace…" />;
  if (!query.data) return <ErrorState message={query.failure} />;
  const { data } = query;

  async function run(action: () => Promise<string>) {
    setBusy(true); setError(""); setMessage("");
    try {
      setMessage(await action());
    } catch (e) {
      setError(storageMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const loadSample = () => run(async () => {
    if (data.problems.some((p) => p.id === sampleData.problems[0].id)) return "The sample is already loaded.";
    // Ask the browser not to clear this data when space runs low. It may say no.
    await navigator.storage?.persist?.().catch(() => false);
    await getRepository().save(sampleData);
    return "Sample analysis loaded.";
  });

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

  return (
    <div className="flex flex-col gap-8">
      {data.problems.length === 0 ? (
        <EmptyState title="No analyses yet">
          <p>Load the fictional example to see how facts, assumptions and unknowns are kept apart.</p>
          <Button onClick={loadSample} disabled={busy}>{busy ? "Loading…" : "Load sample analysis"}</Button>
        </EmptyState>
      ) : (
        data.problems.map((problem) => {
          const statements = data.statements.filter((s) => s.problemId === problem.id);
          return (
            <Card key={problem.id}>
              <h2 className="break-words">{problem.title}</h2>
              <p className="mt-1 text-muted">
                {problem.category || "No category"}, updated {dateFormat.format(new Date(problem.updatedAt))}
              </p>
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {statements.map((s) => (
                  <li key={s.id} className="flex flex-col items-start gap-2 py-4">
                    <p className="min-w-0 break-words">{s.text}</p>
                    <div className="flex flex-wrap gap-2">
                      <StatusBadge status={s.type} />
                      {!s.source && s.type !== "unknown" && <StatusBadge status="unsupported" />}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })
      )}

      <div aria-live="polite">{message && <p>✓ {message}</p>}</div>
      {error && <ErrorState message={error} />}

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
            <p>Restoring replaces everything here ({data.problems.length} analyses) with the backup ({pending.problems.length} analyses).</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Button onClick={() => run(async () => { await getRepository().replaceAll(pending); setPending(null); return "Backup restored."; })} disabled={busy}>
                Replace with backup
              </Button>
              <Button variant="quiet" onClick={() => setPending(null)}>Keep current data</Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
