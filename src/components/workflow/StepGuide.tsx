"use client";
import { useState } from "react";
import { guides, stepNames, stepOrder, type GuidedStep } from "@/lib/guide";

/** What to do on this step. The example starts open while the step is still empty. */
export function StepGuide({ step, startOpen = false }: { step: GuidedStep; startOpen?: boolean }) {
  const [initiallyOpen] = useState(startOpen);
  const guide = guides[step];
  return (
    <section aria-label={`How to do the ${stepNames[step]} step`} className="rounded-card border border-line bg-surface px-4 pt-4 print:hidden">
      <p className="text-[0.9375rem] text-muted">Step {stepOrder.indexOf(step) + 1} of {stepOrder.length}{guide.optional ? ", optional" : ""}</p>
      <p className="mt-1 font-semibold">{guide.task}</p>
      <details open={initiallyOpen}>
        <summary className="min-h-11 cursor-pointer py-2 underline underline-offset-4">Example and tips</summary>
        <div className="flex flex-col gap-2 pb-4">
          <p>{guide.why}</p>
          <p className="font-semibold">Example: late-night impulse shopping</p>
          <ul className="list-disc pl-5">{guide.example.map((line) => <li key={line}>{line}</li>)}</ul>
          <p><strong>You’re done when:</strong> {guide.done}</p>
        </div>
      </details>
    </section>
  );
}
