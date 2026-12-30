"use client";
import { useState, type FormEvent } from "react";
import { Button, ErrorState, Field, Input, Select, StatusBadge } from "@/components/ui";
import { byPosition, needsAudit, riskiest } from "@/lib/analysis";
import { formatDate } from "@/lib/dates";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";
import { newId } from "@/lib/ids";
import { actionStatusLabels, levelLabels } from "@/lib/labels";
import { actionItemSchema, problemSchema, type Tables } from "@/lib/validation/schemas";
import { AreaField, SelectField } from "./fields";
import { NextStep } from "./NextStep";
import { StepPage, type StepData } from "./StepPage";
import { useAutosave } from "./useAutosave";

type Action = Tables["actionItems"];
const reviewSchema = problemSchema.pick({ successMetrics: true, reviewDate: true });
type Review = { successMetrics: string; reviewDate: string };

export function ActionPlan() {
  return <StepPage step="plan">{(data) => <Plan {...data} />}</StepPage>;
}

function ActionRow({ action, statements, ids, index }: { action: Action; statements: Tables["statements"][]; ids: string[]; index: number }) {
  const { draft, errors, status, bind } = useAutosave<Action>(action, actionItemSchema,
    (value: Action) => getRepository().updateChild("actionItems", value));
  const [confirming, setConfirming] = useState(false);
  const tested = statements.find((s) => s.id === draft.testsStatementId);

  function move(by: number) {
    const next = [...ids];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    void getRepository().reorder("actionItems", next);
  }

  return (
    <li className="min-w-0 rounded-card border border-line bg-elevated p-4">
      <h2 className="break-words">{index + 1}. {draft.title || "Untitled action"}</h2>
      <p className="mt-1 break-words text-muted">
        {actionStatusLabels[draft.status]}. Impact {levelLabels[draft.impact].toLowerCase()}, effort {levelLabels[draft.effort].toLowerCase()}.
        {draft.owner && ` Owner: ${draft.owner}.`}{draft.dueDate && ` Due ${formatDate(draft.dueDate)}.`}
      </p>
      {action.isExperiment && (
        <div className="mt-2 flex flex-col items-start gap-1">
          <StatusBadge status="experiment" />
          {tested && <p className="break-words">Tests: {tested.text}</p>}
        </div>
      )}
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold" aria-label={`Edit ${draft.title}`}>Edit</summary>
        <div className="flex flex-col gap-4 pt-2">
          <Field label="Title" error={errors.title}>{(p) => <Input {...p} {...bind("title")} />}</Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner" error={errors.owner}>{(p) => <Input {...p} {...bind("owner")} />}</Field>
            <Field label="Cost" error={errors.cost}>{(p) => <Input {...p} {...bind("cost")} />}</Field>
            <SelectField label="Effort" options={levelLabels} bound={bind("effort")} />
            <SelectField label="Impact" options={levelLabels} bound={bind("impact")} />
            <Field label="Due date" error={errors.dueDate}>{(p) => <Input {...p} type="date" {...bind("dueDate")} />}</Field>
            <SelectField label="Status" options={actionStatusLabels} bound={bind("status")} />
          </div>
          <Field label="Depends on" error={errors.dependency}>{(p) => <Input {...p} {...bind("dependency")} />}</Field>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" name="experiment" className="size-5 accent-primary" checked={action.isExperiment}
              onChange={(e) => getRepository().setExperiment(action.problemId, e.target.checked ? action.id : null)} />
            This is the cheapest experiment
          </label>
          {action.isExperiment && (
            <Field label="Assumption it tests">{(p) => (
              <Select {...p} {...bind("testsStatementId")}>
                <option value="">Choose an assumption</option>
                {statements.filter(needsAudit).map((s) => <option key={s.id} value={s.id}>{s.text.slice(0, 80)}</option>)}
              </Select>)}</Field>
          )}
          <p aria-live="polite" className="text-muted">{status}</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" disabled={index === 0} onClick={() => move(-1)}>Raise priority</Button>
            <Button variant="secondary" disabled={index === ids.length - 1} onClick={() => move(1)}>Lower priority</Button>
            <Button variant="quiet" onClick={() => setConfirming(true)}>Delete…</Button>
          </div>
          {confirming && (
            <div role="group" aria-label="Confirm deletion" className="flex flex-wrap items-center gap-3">
              <span>Delete this action?</span>
              <Button onClick={() => getRepository().deleteChild("actionItems", action.id)}>Delete action</Button>
              <Button variant="quiet" onClick={() => setConfirming(false)}>Keep it</Button>
            </div>
          )}
        </div>
      </details>
    </li>
  );
}

function Plan({ problem, statements, audits, solutionBlocks, actionItems }: StepData) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [failure, setFailure] = useState("");
  const review = useAutosave<Review>({ successMetrics: problem.successMetrics, reviewDate: problem.reviewDate ?? "" },
    reviewSchema, (value: Review) => getRepository().patchProblem(problem.id, value));
  const actions = byPosition(actionItems);
  const risk = riskiest(statements, audits, solutionBlocks)[0];

  async function add(event: FormEvent) {
    event.preventDefault();
    const position = Math.max(-1, ...actions.map((a) => a.position)) + 1;
    const result = actionItemSchema.safeParse({ id: newId(), problemId: problem.id, title, position });
    if (!result.success) return setError(result.error.issues[0].message);
    try {
      await getRepository().addChild("actionItems", result.data);
      setTitle(""); setError(""); setFailure("");
    } catch (e) {
      setFailure(storageMessage(e));
    }
  }

  return (
    <>
      <div className="rounded-card border border-control bg-surface p-4">
        <p className="font-semibold">Riskiest open assumption</p>
        <p className="break-words">{risk ? risk.text : "None open. Every assumption has been validated or rejected."}</p>
        {risk && !actions.some((a) => a.isExperiment) && <p className="mt-1 text-muted">Add the cheapest action that could prove it wrong, then mark it as the experiment.</p>}
      </div>
      <form onSubmit={add} noValidate className="flex flex-col gap-3">
        <Field label="New action" error={error}>
          {(p) => <Input {...p} name="title" autoComplete="off" value={title} onChange={(e) => { setTitle(e.target.value); setError(""); }} />}
        </Field>
        <div><Button type="submit">Add action</Button></div>
        {failure && <ErrorState message={failure} />}
      </form>
      {actions.length === 0
        ? <p className="text-muted">No actions yet. List them in the order you would do them.</p>
        : <ol className="flex flex-col gap-3">{actions.map((a, i) => <ActionRow key={a.id} action={a} statements={statements} ids={actions.map((x) => x.id)} index={i} />)}</ol>}
      <AreaField label="Success metrics" error={review.errors.successMetrics} bound={review.bind("successMetrics")} />
      <Field label="Review date" error={review.errors.reviewDate}>{(p) => <Input {...p} type="date" {...review.bind("reviewDate")} />}</Field>
      <p aria-live="polite" className="text-muted empty:hidden">{review.status}</p>
      <NextStep id={problem.id} step="export">Next: export</NextStep>
    </>
  );
}
