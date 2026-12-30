"use client";
import { useRef, useState, type FormEvent } from "react";
import { Button, Card, ErrorState, Field, Input, Select, StatusBadge, Textarea } from "@/components/ui";
import { countTypes, isUnsupported } from "@/lib/analysis";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";
import { newId } from "@/lib/ids";
import { levelLabels, typeHints, typeLabels } from "@/lib/labels";
import { statementSchema, type Tables } from "@/lib/validation/schemas";
import { AreaField, SelectField } from "./fields";
import { NextStep } from "./NextStep";
import { StepPage, type StepData } from "./StepPage";
import { useAutosave } from "./useAutosave";

type Statement = Tables["statements"];

export function FactLedger() {
  return <StepPage step="facts">{(data) => <Ledger {...data} />}</StepPage>;
}

function AddStatement({ problemId }: { problemId: string }) {
  const [text, setText] = useState("");
  const [type, setType] = useState("assumption");
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [failure, setFailure] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);

  async function add(event: FormEvent) {
    event.preventDefault();
    const result = statementSchema.safeParse({ id: newId(), problemId, text, type, source });
    if (!result.success) {
      setError(result.error.issues[0].message);
      input.current?.focus();
      return;
    }
    try {
      await getRepository().addChild("statements", result.data);
      setText(""); setSource(""); setError(""); setFailure("");
      input.current?.focus();
    } catch (e) {
      setFailure(storageMessage(e));
    }
  }

  return (
    <Card>
      <form onSubmit={add} noValidate className="flex flex-col gap-4">
        <Field label="New statement" hint="One claim at a time." error={error}>
          {(p) => <Textarea {...p} ref={input} name="text" rows={2} autoComplete="off" value={text} onChange={(e) => { setText(e.target.value); setError(""); }} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type" hint={typeHints[type as keyof typeof typeHints]}>{(p) => (
            <Select {...p} name="type" value={type} onChange={(e) => setType(e.target.value)}>
              {Object.entries(typeLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>)}</Field>
          <Field label="Source" hint="Where it came from, if anywhere.">{(p) => <Input {...p} name="source" autoComplete="off" maxLength={200} value={source} onChange={(e) => setSource(e.target.value)} />}</Field>
        </div>
        <div><Button type="submit">Add statement</Button></div>
        {failure && <ErrorState message={failure} />}
      </form>
    </Card>
  );
}

function StatementItem({ statement }: { statement: Statement }) {
  const { draft, errors, status, bind } = useAutosave(statement, statementSchema, (value: Statement) => getRepository().updateChild("statements", value));
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="min-w-0 rounded-card border border-line bg-elevated p-4">
      <p className="break-words">{draft.text || "Blank statement"}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <StatusBadge status={draft.type} />
        {isUnsupported(draft) && <StatusBadge status="unsupported" />}
      </div>
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold" aria-label={`Edit: ${draft.text}`}>Edit</summary>
        <div className="flex flex-col gap-4 pt-2">
          <AreaField label="Statement" error={errors.text} bound={bind("text")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Type" options={typeLabels} bound={bind("type")} />
            <SelectField label="Confidence" options={levelLabels} bound={bind("confidence")} />
          </div>
          <Field label="Source" error={errors.source}>{(p) => <Input {...p} {...bind("source")} />}</Field>
          <AreaField label="Verification note" hint="How you checked it, or how you could." error={errors.verificationNote} bound={bind("verificationNote")} />
          <p aria-live="polite" className="text-muted">{status}</p>
          {confirming ? (
            <div role="group" aria-label="Confirm deletion" className="flex flex-wrap items-center gap-3">
              <span>Delete this statement and its audit?</span>
              <Button onClick={() => getRepository().deleteStatement(statement.id)}>Delete statement</Button>
              <Button variant="quiet" onClick={() => setConfirming(false)}>Keep it</Button>
            </div>
          ) : (
            <div><Button variant="quiet" onClick={() => setConfirming(true)}>Delete…</Button></div>
          )}
        </div>
      </details>
    </li>
  );
}

function Ledger({ problem, statements }: StepData) {
  const [show, setShow] = useState("");
  const counts = countTypes(statements);
  const unsupported = statements.filter(isUnsupported).length;
  const visible = statements.filter((s) => !show || (show === "unsupported" ? isUnsupported(s) : s.type === show));

  return (
    <>
      <p>
        <strong>Facts: {counts.verified_fact}. Assumptions: {counts.assumption}.</strong>{" "}
        Beliefs: {counts.belief}. Unknowns: {counts.unknown}. Claims without a source: {unsupported}.
      </p>
      <AddStatement problemId={problem.id} />
      {statements.length === 0 ? (
        <p className="text-muted">Nothing recorded yet. Start with what you think is causing the problem.</p>
      ) : (
        <>
          <Field label="Show">{(p) => (
            <Select {...p} name="show" value={show} onChange={(e) => setShow(e.target.value)}>
              <option value="">All statements</option>
              {Object.entries(typeLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              <option value="unsupported">Without a source</option>
            </Select>)}</Field>
          {visible.length === 0 && <p className="text-muted">No statements match this view.</p>}
          <ul className="flex flex-col gap-3">{visible.map((s) => <StatementItem key={s.id} statement={s} />)}</ul>
        </>
      )}
      <NextStep id={problem.id} step="decompose">Next: break it down</NextStep>
    </>
  );
}
