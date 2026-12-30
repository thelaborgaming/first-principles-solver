"use client";
import { useState } from "react";
import { flushSync } from "react-dom";
import { Button, ErrorState, Field, Select, StatusBadge } from "@/components/ui";
import { weakDependencies } from "@/lib/analysis";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";
import { buildReport, toMarkdown, type ReportOptions } from "@/lib/export/report";
import { newId } from "@/lib/ids";
import { StepPage, type StepData } from "./StepPage";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function ExportView() {
  return <StepPage step="export">{(data) => <Exporter {...data} />}</StepPage>;
}

function Exporter(data: StepData) {
  const [kind, setKind] = useState<ReportOptions["kind"]>("summary");
  const [audience, setAudience] = useState<ReportOptions["audience"]>("client");
  const [exported, setExported] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const next = Math.max(0, ...data.exportRecords.map((r) => r.version)) + 1;
  // Keep showing the number just used, so a PDF printed a moment later matches its record.
  const report = buildReport(data, { kind, audience, version: exported ?? next, date: dateFormat.format(new Date()) });
  const unproven = data.solutionBlocks.some((b) => weakDependencies(b, data.statements, data.audits).length);

  async function record(format: "markdown" | "pdf", version: number) {
    const repository = getRepository();
    await repository.addChild("exportRecords", { id: newId(), problemId: data.problem.id, format, version, createdAt: new Date().toISOString() });
    await repository.saveVersion(data.problem.id, `Exported version ${version}`, true);
  }

  async function run(format: "markdown" | "pdf") {
    setError(""); setMessage("");
    try {
      flushSync(() => setExported(next));
      const current = buildReport(data, { kind, audience, version: next, date: dateFormat.format(new Date()) });
      if (format === "pdf") window.print();
      else {
        const url = URL.createObjectURL(new Blob([toMarkdown(current)], { type: "text/markdown" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `${data.problem.title.replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 60) || "analysis"} ${kind} ${audience} v${next}.md`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      await record(format, next);
      setMessage(format === "pdf" ? `Version ${next} sent to print. Choose Save as PDF.` : `Version ${next} downloaded.`);
    } catch (e) {
      setError(storageMessage(e));
    }
  }

  const choose = <T,>(set: (v: T) => void) => (e: { target: { value: string } }) => { set(e.target.value as T); setExported(null); };

  return (
    <>
      <div className="flex flex-col gap-4 print:hidden">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Document">{(p) => (
            <Select {...p} name="kind" value={kind} onChange={choose(setKind)}>
              <option value="summary">Executive summary</option>
              <option value="full">Full analysis</option>
            </Select>)}</Field>
          <Field label="Reader">{(p) => (
            <Select {...p} name="audience" value={audience} onChange={choose(setAudience)}>
              <option value="client">Client-ready</option>
              <option value="internal">Internal, with notes</option>
            </Select>)}</Field>
        </div>
        {unproven && <p><StatusBadge status="relies_unproven" /> The document says so.</p>}
        {audience === "client" && <p className="text-muted">Internal notes and sources are left out. Read the reasons for rejected assumptions before sharing, since they appear as you wrote them.</p>}
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => run("pdf")}>Print or save as PDF</Button>
          <Button variant="secondary" onClick={() => run("markdown")}>Download Markdown</Button>
        </div>
        <div aria-live="polite">{message && <p>✓ {message}</p>}</div>
        {error && <ErrorState message={error} />}
      </div>

      <article aria-label="Preview" className="min-w-0 rounded-card border border-line bg-elevated p-4 sm:p-6 print:border-0 print:p-0">
        {/* A table footer repeats on every printed page. */}
        <table className="w-full table-fixed">
          <tfoot className="print:table-footer-group"><tr><td className="pt-6 text-[0.875rem] text-muted">{report.footer}</td></tr></tfoot>
          <tbody><tr><td className="align-top">
            <h2 className="break-words !text-[1.75rem]">{report.title}</h2>
            {report.blocks.map((b, i) => {
              if (b.type === "heading") return <h3 key={i} className="mt-6 break-after-avoid font-serif text-[1.25rem] font-semibold">{b.text}</h3>;
              if (b.type === "text") return <p key={i} className="mt-2 whitespace-pre-line break-words">{b.text}</p>;
              if (b.type === "list") return <ul key={i} className="mt-2 list-disc pl-5">{b.items.map((t, j) => <li key={j} className="break-words">{t}</li>)}</ul>;
              return (
                <table key={i} className="mt-2 w-full table-fixed border-collapse text-left text-[0.9375rem]">
                  <thead><tr className="border-b border-control">{b.head.map((h) => <th key={h} scope="col" className="break-words py-1 pr-2 align-bottom">{h}</th>)}</tr></thead>
                  <tbody>{b.rows.map((r, j) => <tr key={j} className="break-inside-avoid border-b border-line align-top">{r.map((c, k) => <td key={k} className="break-words py-1 pr-2">{c}</td>)}</tr>)}</tbody>
                </table>
              );
            })}
          </td></tr></tbody>
        </table>
      </article>
    </>
  );
}
