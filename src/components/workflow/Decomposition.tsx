"use client";
import { useState, type FormEvent } from "react";
import { Button, ErrorState, Field, Input, StatusBadge } from "@/components/ui";
import { buildTree, countDescendants, type Node } from "@/lib/analysis";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";
import { newId } from "@/lib/ids";
import { componentSchema, type Tables } from "@/lib/validation/schemas";
import { AreaField } from "./fields";
import { NextStep } from "./NextStep";
import { StepPage, type StepData } from "./StepPage";
import { useAutosave } from "./useAutosave";

type Component = Tables["components"];

export function Decomposition() {
  return <StepPage step="decompose">{(data) => <Tree {...data} />}</StepPage>;
}

function AddComponent({ problemId, parentId, siblings, label, action }:
  { problemId: string; parentId?: string; siblings: Node[]; label: string; action: string }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [failure, setFailure] = useState("");

  async function add(event: FormEvent) {
    event.preventDefault();
    const position = Math.max(-1, ...siblings.map((s) => s.position)) + 1;
    const result = componentSchema.safeParse({ id: newId(), problemId, parentId, name, position });
    if (!result.success) return setError(result.error.issues[0].message);
    try {
      await getRepository().addChild("components", result.data);
      setName(""); setError(""); setFailure("");
    } catch (e) {
      setFailure(storageMessage(e));
    }
  }

  return (
    <form onSubmit={add} noValidate className="flex flex-col gap-3">
      <Field label={label} error={error}>
        {(p) => <Input {...p} name="name" autoComplete="off" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} />}
      </Field>
      <div><Button type="submit" variant={parentId ? "secondary" : "primary"}>{action}</Button></div>
      {failure && <ErrorState message={failure} />}
    </form>
  );
}

function ComponentItem({ node, siblings, index }: { node: Node; siblings: Node[]; index: number }) {
  const { children, ...record } = node;
  const { draft, errors, status, bind, flush } = useAutosave<Component>(record, componentSchema,
    // Position is owned by the move buttons, so an open editor must not write an old one back.
    async (value: Component) => {
      const current = (await getRepository().exportAll()).components.find((c) => c.id === value.id);
      if (current) await getRepository().updateChild("components", { ...value, position: current.position });
    });
  const [confirming, setConfirming] = useState(false);
  const nested = countDescendants(node);

  async function move(by: number) {
    await flush();
    const order = [...siblings];
    [order[index], order[index + by]] = [order[index + by], order[index]];
    for (const [position, { children: _children, ...row }] of order.entries()) {
      void _children;
      await getRepository().updateChild("components", { ...row, position });
    }
  }

  return (
    <li className="min-w-0">
      <div className="rounded-card border border-line bg-elevated p-4">
        <h2 className="break-words">{draft.name || "Unnamed component"}</h2>
        {draft.fundamentalTruth && <p className="mt-2 break-words">Truth: {draft.fundamentalTruth}</p>}
        {draft.rootCause && <p className="mt-1 break-words text-muted">Root cause: {draft.rootCause}</p>}
        <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
          {draft.contradiction && <StatusBadge status="contradiction" />}
          {draft.missingEvidence && <StatusBadge status="missing_evidence" />}
          {draft.dependencies && <StatusBadge status="dependency" />}
          {(!draft.fundamentalTruth || !draft.rootCause) && <StatusBadge status="incomplete" />}
        </div>
        <details className="mt-2">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold" aria-label={`Edit ${draft.name}`}>Edit</summary>
          <div className="flex flex-col gap-4 pt-2">
            <Field label="Name" error={errors.name}>{(p) => <Input {...p} {...bind("name")} />}</Field>
            <AreaField label="Description" error={errors.description} bound={bind("description")} />
            <AreaField label="Fundamental truth" hint="What stays true however this is solved." error={errors.fundamentalTruth} bound={bind("fundamentalTruth")} />
            <AreaField label="Root cause" error={errors.rootCause} bound={bind("rootCause")} />
            <AreaField label="Dependencies" error={errors.dependencies} bound={bind("dependencies")} />
            <AreaField label="Contradiction" hint="Leave blank if there is none." error={errors.contradiction} bound={bind("contradiction")} />
            <AreaField label="Missing evidence" hint="Leave blank if there is none." error={errors.missingEvidence} bound={bind("missingEvidence")} />
            <p aria-live="polite" className="text-muted">{status}</p>
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" disabled={index === 0} onClick={() => move(-1)}>Move up</Button>
              <Button variant="secondary" disabled={index === siblings.length - 1} onClick={() => move(1)}>Move down</Button>
              <Button variant="quiet" onClick={() => setConfirming(true)}>Delete…</Button>
            </div>
            {confirming && (
              <div role="group" aria-label="Confirm deletion" className="rounded-card border border-control bg-surface p-4">
                <p>Delete this component{nested ? ` and the ${nested} nested under it` : ""}?</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Button onClick={() => getRepository().deleteComponent(node.id)}>Delete component</Button>
                  <Button variant="quiet" onClick={() => setConfirming(false)}>Keep it</Button>
                </div>
              </div>
            )}
          </div>
        </details>
        <details className="mt-1">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold" aria-label={`Add a part under ${draft.name}`}>Add a part</summary>
          <div className="pt-2">
            <AddComponent problemId={node.problemId} parentId={node.id} siblings={children} label="Part name" action="Add part" />
          </div>
        </details>
      </div>
      {children.length > 0 && <Branch nodes={children} className="mt-3 border-l-2 border-line pl-3 sm:pl-6" />}
    </li>
  );
}

function Branch({ nodes, className }: { nodes: Node[]; className?: string }) {
  return (
    <ol className={`flex flex-col gap-3 ${className ?? ""}`}>
      {nodes.map((n, i) => <ComponentItem key={n.id} node={n} siblings={nodes} index={i} />)}
    </ol>
  );
}

function Tree({ problem, components }: StepData) {
  const roots = buildTree(components);
  return (
    <>
      <AddComponent problemId={problem.id} siblings={roots} label="New component" action="Add component" />
      {roots.length === 0
        ? <p className="text-muted">No components yet. Name the few parts the problem cannot exist without.</p>
        : <Branch nodes={roots} />}
      <NextStep id={problem.id} step="audit">Next: audit assumptions</NextStep>
    </>
  );
}
