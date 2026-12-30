"use client";
import Link from "next/link";
import { useState } from "react";
import { EmptyState, StatusBadge } from "@/components/ui";
import { needsAudit } from "@/lib/analysis";
import { getRepository } from "@/lib/db/dexie";
import { newId } from "@/lib/ids";
import { auditLabels } from "@/lib/labels";
import { auditSchema, type Tables } from "@/lib/validation/schemas";
import { AreaField, SelectField } from "./fields";
import { NextStep } from "./NextStep";
import { StepPage, type StepData } from "./StepPage";
import { useAutosave } from "./useAutosave";

type Audit = Tables["audits"];

export function AssumptionAudit() {
  return <StepPage step="audit">{(data) => <AuditList {...data} />}</StepPage>;
}

function AuditItem({ statement, audit }: { statement: Tables["statements"]; audit?: Audit }) {
  const [initial] = useState<Audit>(() => audit ?? auditSchema.parse({ id: newId(), problemId: statement.problemId, statementId: statement.id }));
  const { draft, errors, status, bind } = useAutosave(initial, auditSchema, (value: Audit) => getRepository().updateChild("audits", value));

  return (
    <li className="min-w-0 rounded-card border border-line bg-elevated p-4">
      <p className="break-words">{statement.text}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <StatusBadge status={statement.type} />
        <StatusBadge status={draft.status} />
        {draft.status !== "unverified" && !draft.reasoning.trim() && <StatusBadge status="no_reason" />}
      </div>
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold" aria-label={`Question it: ${statement.text}`}>Question it</summary>
        <div className="flex flex-col gap-4 pt-2">
          <AreaField label="Why do I believe this?" error={errors.whyBelieved} bound={bind("whyBelieved")} />
          <AreaField label="Is it a real limit, or just how it is usually done?" error={errors.lawOrConvention} bound={bind("lawOrConvention")} />
          <AreaField label="What supports it?" error={errors.evidenceFor} bound={bind("evidenceFor")} />
          <AreaField label="What evidence would prove it wrong?" error={errors.evidenceAgainst} bound={bind("evidenceAgainst")} />
          <AreaField label="What changes if it is not true?" error={errors.ifRemoved} bound={bind("ifRemoved")} />
          <SelectField label="Verdict" options={auditLabels} bound={bind("status")} />
          <AreaField label="Reason for this verdict" error={errors.reasoning} bound={bind("reasoning")} />
          <p aria-live="polite" className="text-muted">{status}</p>
        </div>
      </details>
    </li>
  );
}

function AuditList({ problem, statements, audits }: StepData) {
  const items = statements.filter(needsAudit);
  const byStatement = new Map(audits.map((a) => [a.statementId, a]));
  const count = (s: Audit["status"]) => items.filter((i) => (byStatement.get(i.id)?.status ?? "unverified") === s).length;

  if (items.length === 0)
    return (
      <EmptyState title="Nothing to test yet">
        <p>Assumptions and beliefs from the Facts step appear here.</p>
        <Link href={`/analysis/facts/?id=${encodeURIComponent(problem.id)}`} className="inline-flex min-h-11 items-center underline underline-offset-4">Open the Facts step</Link>
      </EmptyState>
    );

  return (
    <>
      <p>
        <strong>Unverified: {count("unverified")}.</strong> Validated: {count("validated")}. Weak: {count("weak")}. Rejected: {count("rejected")}.
      </p>
      <ul className="flex flex-col gap-3">{items.map((s) => <AuditItem key={s.id} statement={s} audit={byStatement.get(s.id)} />)}</ul>
      <NextStep id={problem.id} step="rebuild">Next: build the solution</NextStep>
    </>
  );
}
