"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ErrorState, Field, Input, LoadingState, Select, Textarea } from "@/components/ui";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";
import { confidentialityLabels, priorityLabels, statusLabels } from "@/lib/labels";
import { problemSchema, type Tables } from "@/lib/validation/schemas";
import { NextStep } from "./NextStep";
import { StepGuide } from "./StepGuide";
import { StepNav } from "./StepNav";

type Problem = Tables["problems"];
type Draft = Record<keyof Problem, string>;
type Errors = Partial<Record<keyof Problem, string>>;

const textKeys = ["title", "description", "category", "whyItMatters", "desiredOutcome", "constraintTime", "constraintMoney",
  "constraintPeople", "constraintLegal", "constraintTechnical", "deadline", "stakeholders", "internalNotes", "successMetrics", "reviewDate"] as const;

function emptyDraft(id: string): Draft {
  const now = new Date().toISOString();
  return {
    ...Object.fromEntries(textKeys.map((k) => [k, ""])),
    id, status: "draft", priority: "medium", confidentialityLevel: "confidential", createdAt: now, updatedAt: now,
  } as Draft;
}

const toDraft = (p: Problem): Draft => ({ ...emptyDraft(p.id), ...(p as unknown as Partial<Draft>) });

function validate(draft: Draft): { value?: Problem; errors: Errors } {
  const result = problemSchema.safeParse({
    ...draft, deadline: draft.deadline || undefined, reviewDate: draft.reviewDate || undefined,
  });
  if (result.success) return { value: result.data, errors: {} };
  return { errors: Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message])) };
}

export function FramingForm() {
  const idFromAddress = useSearchParams().get("id");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saveState, setSaveState] = useState<"idle" | "pending" | "saving" | "saved" | "blocked" | "failed">("idle");
  const [saveError, setSaveError] = useState("");
  const [savedId, setSavedId] = useState("");
  const latest = useRef<Draft | null>(null);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The id this form already owns, so writing it into the address does not reload over newer typing.
  const ownId = useRef("");

  useEffect(() => {
    if (idFromAddress && idFromAddress === ownId.current) return;
    let cancelled = false;
    (async () => {
      try {
        if (!idFromAddress) {
          const fresh = emptyDraft(crypto.randomUUID());
          if (!cancelled) { ownId.current = fresh.id; latest.current = fresh; setDraft(fresh); }
          return;
        }
        const found = (await getRepository().exportAll()).problems.find((p) => p.id === idFromAddress);
        if (cancelled) return;
        if (!found) return setLoadError("That analysis is not in this browser. It may have been deleted, or made on another device.");
        ownId.current = found.id; setSavedId(found.id); latest.current = toDraft(found); setDraft(latest.current);
      } catch (e) {
        if (!cancelled) setLoadError(storageMessage(e));
      }
    })();
    return () => { cancelled = true; };
  }, [idFromAddress]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const current = latest.current;
    if (!current || !dirty.current) return;
    const { value, errors } = validate(current);
    if (!value) { setErrors(errors); setSaveState("blocked"); return; }
    setSaveState("saving");
    try {
      await getRepository().save({ problems: [{ ...value, updatedAt: new Date().toISOString() }] });
      if (latest.current === current) { dirty.current = false; setSaveState("saved"); }
      setSavedId(value.id);
      if (!new URLSearchParams(window.location.search).get("id"))
        window.history.replaceState(null, "", `?id=${encodeURIComponent(value.id)}`);
    } catch (e) {
      setSaveError(storageMessage(e));
      setSaveState("failed");
    }
  }, []);

  useEffect(() => {
    const hide = () => { void flush(); };
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("beforeunload", warn);
      void flush(); // Leaving through an in-app link saves too.
    };
  }, [flush]);

  if (loadError) return <ErrorState message={loadError}><Link href="/" className="underline underline-offset-4">Back to your analyses</Link></ErrorState>;
  if (!draft) return <LoadingState label="Opening analysis…" />;

  function set(key: keyof Problem, value: string) {
    const next = { ...latest.current!, [key]: value };
    latest.current = next;
    dirty.current = true;
    setDraft(next);
    const result = validate(next);
    // Do not nag about the title before it has been typed.
    setErrors(!next.title && key !== "title" ? { ...result.errors, title: undefined } : result.errors);
    setSaveState("pending");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 600);
  }

  const bind = (key: keyof Problem) => ({ name: key, value: draft[key], autoComplete: "off", onBlur: () => void flush(),
    onChange: (e: { target: { value: string } }) => set(key, e.target.value) });

  const area = (key: keyof Problem, label: string, hint?: string) => (
    <Field label={label} hint={hint} error={errors[key]}>{(p) => <Textarea {...p} rows={3} {...bind(key)} />}</Field>
  );
  const choice = (key: keyof Problem, label: string, options: Record<string, string>) => (
    <Field label={label}>{(p) => (
      <Select {...p} {...bind(key)}>{Object.entries(options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>)}</Field>
  );
  const group = (legend: string, children: ReactNode) => (
    <fieldset className="flex min-w-0 flex-col gap-4 border-t border-line pt-6">
      <legend className="pr-3 font-serif text-[1.375rem] font-semibold">{legend}</legend>
      {children}
    </fieldset>
  );

  const status = { idle: "Changes save automatically", pending: "Not saved yet", saving: "Saving…", saved: "✓ Saved in this browser",
    blocked: "▲ Not saved. Fix the highlighted field.", failed: `▲ Not saved. ${saveError}` }[saveState];

  return (
    <form className="flex flex-col gap-8" onSubmit={(e) => { e.preventDefault(); void flush(); }} noValidate>
      <p aria-live="polite" className="sticky top-0 z-10 -mx-4 border-b border-line bg-bg px-4 py-2 sm:-mx-8 sm:px-8">{status}</p>

      {savedId && <StepNav id={savedId} current="framing" />}
      <StepGuide step="framing" startOpen={!idFromAddress} />

      {group("The problem", <>
        <Field label="Title" hint="A short name. Needed before anything is saved." error={errors.title}>
          {(p) => <Input {...p} {...bind("title")} />}
        </Field>
        {area("description", "Description", "What is happening? Describe the situation, not the fix.")}
        <Field label="Category" error={errors.category}>{(p) => <Input {...p} {...bind("category")} placeholder="Retirement planning…" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {choice("priority", "Priority", priorityLabels)}
          {choice("status", "Status", statusLabels)}
        </div>
      </>)}

      {group("Why it matters", <>
        {area("whyItMatters", "Why this problem matters", "What happens if nothing changes?")}
        {area("desiredOutcome", "Desired outcome", "What will be true when it is solved.")}
        {area("successMetrics", "How you will measure success", "For example: no more than 5 orders a month.")}
      </>)}

      {group("Constraints", <>
        <p className="text-muted">Limits your answer has to work within. Leave blank any that do not apply.</p>
        {area("constraintTime", "Time")}
        {area("constraintMoney", "Money")}
        {area("constraintPeople", "People")}
        {area("constraintLegal", "Legal")}
        {area("constraintTechnical", "Technical")}
      </>)}

      {group("Timing and people", <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Decision deadline" error={errors.deadline}>{(p) => <Input {...p} type="date" {...bind("deadline")} />}</Field>
          <Field label="Review date" error={errors.reviewDate}>{(p) => <Input {...p} type="date" {...bind("reviewDate")} />}</Field>
        </div>
        {area("stakeholders", "Stakeholders", "Use roles or aliases, not real names.")}
        {choice("confidentialityLevel", "Confidentiality", confidentialityLabels)}
      </>)}

      {group("Internal notes", area("internalNotes", "Notes for you only", "These will be left out of client-ready exports."))}

      {savedId && <NextStep id={savedId} step="facts">Next: list the facts</NextStep>}
    </form>
  );
}
