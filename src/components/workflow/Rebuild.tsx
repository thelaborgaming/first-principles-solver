"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button, ErrorState, Field, Input, StatusBadge } from "@/components/ui";
import { byPosition, claimState, needsAudit, weakDependencies } from "@/lib/analysis";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";
import { newId } from "@/lib/ids";
import { typeLabels } from "@/lib/labels";
import { solutionBlockSchema, type Tables } from "@/lib/validation/schemas";
import { AreaField } from "./fields";
import { NextStep } from "./NextStep";
import { StepPage, type StepData } from "./StepPage";
import { useAutosave } from "./useAutosave";

type Block = Tables["solutionBlocks"];

export function Rebuild() {
  return <StepPage step="rebuild">{(data) => <Blocks {...data} />}</StepPage>;
}

function BlockItem({ block, data, ids, index }: { block: Block; data: StepData; ids: string[]; index: number }) {
  const { draft, errors, status, bind, set } = useAutosave<Block>(block, solutionBlockSchema,
    (value: Block) => getRepository().updateChild("solutionBlocks", value));
  const [confirming, setConfirming] = useState(false);
  const byStatement = new Map(data.audits.map((a) => [a.statementId, a]));
  const weak = weakDependencies(draft, data.statements, data.audits);
  const rejected = weak.some((s) => claimState(s, byStatement.get(s.id)) === "rejected");
  const claims = [...data.statements].sort((a, b) =>
    Number(claimState(a, byStatement.get(a.id)) !== "usable") - Number(claimState(b, byStatement.get(b.id)) !== "usable"));

  function move(by: number) {
    const next = [...ids];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    void getRepository().reorder("solutionBlocks", next);
  }

  return (
    <li className="min-w-0 rounded-card border border-line bg-elevated p-4">
      <h2 className="break-words">{draft.title || "Untitled block"}</h2>
      {draft.reasoning && <p className="mt-2 break-words">{draft.reasoning}</p>}
      <p className="mt-2 text-muted">Built on {draft.dependencyStatementIds.length} claims.</p>
      <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
        {weak.length > 0 && <StatusBadge status={rejected ? "relies_rejected" : "relies_unproven"} />}
      </div>
      {weak.length > 0 && <ul className="mt-2 list-disc pl-5">{weak.map((s) => <li key={s.id} className="break-words">{s.text}</li>)}</ul>}
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold" aria-label={`Edit ${draft.title}`}>Edit</summary>
        <div className="flex flex-col gap-4 pt-2">
          <Field label="Title" error={errors.title}>{(p) => <Input {...p} {...bind("title")} />}</Field>
          <AreaField label="Reasoning" hint="Why this follows from the claims you tick." error={errors.reasoning} bound={bind("reasoning")} />
          <fieldset className="flex min-w-0 flex-col">
            <legend className="font-semibold">Claims this block depends on</legend>
            {claims.length === 0 && <p className="text-muted">Add claims in the Facts step first.</p>}
            {claims.map((s) => {
              const state = claimState(s, byStatement.get(s.id));
              return (
                <label key={s.id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
                  <input type="checkbox" name="dependency" className="mt-1 size-5 shrink-0 accent-primary" checked={draft.dependencyStatementIds.includes(s.id)}
                    onChange={(e) => set("dependencyStatementIds", e.target.checked ? [...draft.dependencyStatementIds, s.id] : draft.dependencyStatementIds.filter((d) => d !== s.id))} />
                  <span className="min-w-0 break-words">{s.text} <span className="text-muted">({typeLabels[s.type]}{state === "usable" ? (needsAudit(s) ? ", validated" : "") : state === "rejected" ? ", rejected" : ", not verified"})</span></span>
                </label>
              );
            })}
          </fieldset>
          <p aria-live="polite" className="text-muted">{status}</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" disabled={index === 0} onClick={() => move(-1)}>Move up</Button>
            <Button variant="secondary" disabled={index === ids.length - 1} onClick={() => move(1)}>Move down</Button>
            <Button variant="quiet" onClick={() => setConfirming(true)}>Delete…</Button>
          </div>
          {confirming && (
            <div role="group" aria-label="Confirm deletion" className="flex flex-wrap items-center gap-3">
              <span>Delete this block?</span>
              <Button onClick={() => getRepository().deleteChild("solutionBlocks", block.id)}>Delete block</Button>
              <Button variant="quiet" onClick={() => setConfirming(false)}>Keep it</Button>
            </div>
          )}
        </div>
      </details>
    </li>
  );
}

function Blocks(data: StepData) {
  const { problem, statements, audits, solutionBlocks } = data;
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [failure, setFailure] = useState("");
  const blocks = byPosition(solutionBlocks);
  const byStatement = new Map(audits.map((a) => [a.statementId, a]));
  const discarded = statements.filter((s) => claimState(s, byStatement.get(s.id)) === "rejected");
  const usable = statements.filter((s) => claimState(s, byStatement.get(s.id)) === "usable");

  async function add(event: FormEvent) {
    event.preventDefault();
    const position = Math.max(-1, ...blocks.map((b) => b.position)) + 1;
    const result = solutionBlockSchema.safeParse({ id: newId(), problemId: problem.id, title, position });
    if (!result.success) return setError(result.error.issues[0].message);
    try {
      await getRepository().addChild("solutionBlocks", result.data);
      setTitle(""); setError(""); setFailure("");
    } catch (e) {
      setFailure(storageMessage(e));
    }
  }

  return (
    <>
      <p><strong>{usable.length} claims are safe to build on.</strong> Verified facts, and assumptions you validated in the Test step.</p>
      <form onSubmit={add} noValidate className="flex flex-col gap-3">
        <Field label="New solution block" error={error}>
          {(p) => <Input {...p} name="title" autoComplete="off" value={title} onChange={(e) => { setTitle(e.target.value); setError(""); }} />}
        </Field>
        <div><Button type="submit">Add block</Button></div>
        {failure && <ErrorState message={failure} />}
      </form>
      {blocks.length === 0
        ? <p className="text-muted">No blocks yet. Add the first part of your rebuilt solution, then tick what it rests on.</p>
        : <ol className="flex flex-col gap-3">{blocks.map((b, i) => <BlockItem key={b.id} block={b} data={data} ids={blocks.map((x) => x.id)} index={i} />)}</ol>}
      <section aria-labelledby="discarded" className="border-t border-line pt-6">
        <h2 id="discarded">Discarded assumptions</h2>
        {discarded.length === 0 ? (
          <p className="mt-2 text-muted">None rejected yet. <Link href={`/analysis/audit/?id=${encodeURIComponent(problem.id)}`} className="underline underline-offset-4">Open the Test step</Link></p>
        ) : (
          <ul className="mt-2 flex flex-col gap-3">
            {discarded.map((s) => (
              <li key={s.id} className="break-words">
                <p>{s.text}</p>
                <p className="text-muted">Why: {byStatement.get(s.id)?.reasoning || "no reason recorded"}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <NextStep id={problem.id} step="compare">Next: compare</NextStep>
    </>
  );
}
