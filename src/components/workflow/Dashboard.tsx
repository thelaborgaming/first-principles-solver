"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, Card, EmptyState, ErrorState, Field, Input, LoadingState, Select, StatusBadge } from "@/components/ui";
import { getRepository } from "@/lib/db/dexie";
import { HowItWorks } from "./HowItWorks";
import { duplicateAnalysis, fromTemplate, toTemplate } from "@/lib/db/duplicate";
import { storageMessage } from "@/lib/db/errors";
import { newId } from "@/lib/ids";
import { priorityLabels, statusLabels } from "@/lib/labels";
import { defaultQuery, filterProblems, type ListQuery } from "@/lib/list";
import { sampleData } from "@/lib/seed/sample";
import type { Tables } from "@/lib/validation/schemas";
import { BackupPanel } from "./BackupPanel";
import { useWorkspace } from "./useWorkspace";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const newAnalysis = "/analysis/framing/";
const primaryLink = "inline-flex min-h-11 items-center rounded-button bg-primary px-5 py-2 font-semibold text-on-primary hover:bg-primary-hover";

export function Dashboard() {
  const workspace = useWorkspace();
  const params = useSearchParams();
  const [query, setQuery] = useState<ListQuery>(() => ({
    ...defaultQuery,
    ...Object.fromEntries(Object.keys(defaultQuery).flatMap((k) => (params.get(k) ? [[k, params.get(k)!]] : []))),
  }));
  const [deleting, setDeleting] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!workspace) return <LoadingState label="Opening your workspace…" />;
  if (!workspace.data) return <ErrorState message={workspace.failure} />;
  const { data } = workspace;

  function change(patch: Partial<ListQuery>) {
    const next = { ...query, ...patch };
    setQuery(next);
    // Keep filters in the address so a refresh or Back returns to the same view.
    const search = new URLSearchParams(
      Object.entries(next).filter(([k, v]) => v !== defaultQuery[k as keyof ListQuery])).toString();
    window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
  }

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      await action();
      setMessage(done);
    } catch (e) {
      setError(storageMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const setStatus = (p: Tables["problems"], status: Tables["problems"]["status"], done: string) =>
    run(() => getRepository().save({ problems: [{ ...p, status, updatedAt: new Date().toISOString() }] }), done);

  const analyses = data.problems.filter((p) => !p.isTemplate);
  const templates = data.problems.filter((p) => p.isTemplate);
  const visible = filterProblems(analyses, query);
  const categories = [...new Set(analyses.map((p) => p.category).filter(Boolean))].sort();
  const filtered = JSON.stringify(query) !== JSON.stringify(defaultQuery);

  return (
    <div className="flex flex-col gap-8">
      {analyses.length === 0 ? (
        <EmptyState title="No analyses yet">
          <p>Start with a real problem, or look around the fictional example first.</p>
          <div className="flex flex-wrap gap-3">
            <Link href={newAnalysis} className={primaryLink}>Start a new analysis</Link>
            <Button variant="secondary" disabled={busy}
              onClick={() => run(async () => {
                await navigator.storage?.persist?.().catch(() => false);
                await getRepository().save(sampleData);
              }, "Sample analysis loaded.")}>
              See a worked example
            </Button>
          </div>
        </EmptyState>
      ) : (
        <>
          <div><Link href={newAnalysis} className={primaryLink}>Start a new analysis</Link></div>

          <div className="flex flex-col gap-3">
            <Field label="Search">
              {(p) => <Input {...p} type="search" name="search" autoComplete="off" placeholder="Title or category…"
                value={query.search} onChange={(e) => change({ search: e.target.value })} />}
            </Field>
            <details className="rounded-card border border-line px-4 py-1">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold">Filter and sort{filtered ? " (changed)" : ""}</summary>
              <div className="grid gap-3 pt-2 pb-3 sm:grid-cols-2">
                <Field label="Status">{(p) => (
                  <Select {...p} name="status" value={query.status} onChange={(e) => change({ status: e.target.value })}>
                    <option value="active">All except archived</option>
                    <option value="all">Everything</option>
                    {Object.entries(statusLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </Select>)}</Field>
                <Field label="Priority">{(p) => (
                  <Select {...p} name="priority" value={query.priority} onChange={(e) => change({ priority: e.target.value })}>
                    <option value="">Any priority</option>
                    {Object.entries(priorityLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </Select>)}</Field>
                <Field label="Category">{(p) => (
                  <Select {...p} name="category" value={query.category} onChange={(e) => change({ category: e.target.value })}>
                    <option value="">Any category</option>
                    {categories.map((c) => <option key={c}>{c}</option>)}
                  </Select>)}</Field>
                <Field label="Sort by">{(p) => (
                  <Select {...p} name="sort" value={query.sort} onChange={(e) => change({ sort: e.target.value })}>
                    <option value="updated">Last updated</option>
                    <option value="priority">Priority</option>
                    <option value="deadline">Deadline</option>
                    <option value="title">Title</option>
                  </Select>)}</Field>
              </div>
            </details>
          </div>

          {visible.length === 0 ? (
            <EmptyState title="Nothing matches">
              <p>No analysis fits this search and filter.</p>
              <Button variant="secondary" onClick={() => change(defaultQuery)}>Clear search and filters</Button>
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-4">
              {visible.map((p) => (
                <li key={p.id}>
                  <Card>
                    <h2 className="break-words">
                      <Link href={`${newAnalysis}?id=${encodeURIComponent(p.id)}`} className="underline decoration-line underline-offset-4 hover:decoration-primary">{p.title}</Link>
                    </h2>
                    <p className="mt-1 break-words text-muted">{p.category || "No category"}, updated {dateFormat.format(new Date(p.updatedAt))}</p>
                    <p className="mt-2">{statusLabels[p.status]}. {priorityLabels[p.priority]} priority.</p>
                    {data.statements.some((s) => s.problemId === p.id && !s.source && s.type !== "unknown") &&
                      <p className="mt-2"><StatusBadge status="unsupported" /> <span className="text-muted">on at least one claim</span></p>}
                    <details className="mt-2">
                      <summary className="min-h-11 cursor-pointer py-2 font-semibold" aria-label={`Manage ${p.title}`}>Manage</summary>
                      <div className="flex flex-wrap gap-3 pt-1">
                        <Button variant="secondary" disabled={busy}
                          onClick={() => run(() => getRepository().save(duplicateAnalysis(data, p.id, newId, new Date().toISOString())), "Copy created.")}>
                          Duplicate
                        </Button>
                        <Button variant="secondary" disabled={busy}
                          onClick={() => run(() => getRepository().save(toTemplate(data, p.id, newId, new Date().toISOString())), "Template saved. Open it and remove any client details.")}>
                          Save as template
                        </Button>
                        {p.status === "archived"
                          ? <Button variant="secondary" disabled={busy} onClick={() => setStatus(p, "in_progress", "Analysis restored.")}>Restore from archive</Button>
                          : <Button variant="secondary" disabled={busy} onClick={() => setStatus(p, "archived", "Analysis archived. Change the status filter to see it.")}>Archive</Button>}
                        <Button variant="quiet" onClick={() => setDeleting(p.id)}>Delete…</Button>
                      </div>
                    </details>
                    {deleting === p.id && (
                      <div role="group" aria-label="Confirm deletion" className="mt-3 rounded-card border border-control bg-surface p-4">
                        <p className="break-words">Delete “{p.title}” and everything in it? This cannot be undone.</p>
                        <div className="mt-3 flex flex-wrap gap-3">
                          <Button disabled={busy} onClick={() => run(() => getRepository().deleteProblem(p.id), "Analysis deleted.")}>Delete permanently</Button>
                          <Button variant="quiet" onClick={() => setDeleting("")}>Keep it</Button>
                        </div>
                      </div>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <HowItWorks startOpen={analyses.length === 0} />
      {templates.length > 0 && (
        <section aria-labelledby="templates-heading" className="flex flex-col gap-4 border-t border-line pt-6">
          <h2 id="templates-heading">Templates</h2>
          <ul className="flex flex-col gap-3">
            {templates.map((t) => (
              <li key={t.id}>
                <Card>
                  <h3 className="break-words font-semibold">{t.title}</h3>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <Button variant="secondary" disabled={busy} aria-label={`Use template ${t.title}`}
                      onClick={() => run(() => getRepository().save(fromTemplate(data, t.id, newId, new Date().toISOString())), "New analysis created from the template.")}>
                      Use template
                    </Button>
                    <Link href={`${newAnalysis}?id=${encodeURIComponent(t.id)}`} className="inline-flex min-h-11 items-center px-2 underline underline-offset-4">Edit</Link>
                    <Button variant="quiet" onClick={() => setDeleting(t.id)}>Delete…</Button>
                  </div>
                  {deleting === t.id && (
                    <div role="group" aria-label="Confirm deletion" className="mt-3 flex flex-wrap items-center gap-3">
                      <span>Delete this template?</span>
                      <Button disabled={busy} onClick={() => run(() => getRepository().deleteProblem(t.id), "Template deleted.")}>Delete template</Button>
                      <Button variant="quiet" onClick={() => setDeleting("")}>Keep it</Button>
                    </div>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div aria-live="polite">{message && <p>✓ {message}</p>}</div>
      {error && <ErrorState message={error} />}
      <BackupPanel data={data} />
    </div>
  );
}
