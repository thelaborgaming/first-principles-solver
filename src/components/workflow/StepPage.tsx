"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { ErrorState, LoadingState } from "@/components/ui";
import type { Snapshot, Tables } from "@/lib/validation/schemas";
import { StepGuide } from "./StepGuide";
import { StepNav, type Step } from "./StepNav";
import { useWorkspace } from "./useWorkspace";

export type StepData = Omit<Snapshot, "problems"> & { problem: Tables["problems"] };

/** Loads the analysis named in the address and shows one step of it. */
export function StepPage({ step, children }: { step: Step; children: (data: StepData) => ReactNode }) {
  const id = useSearchParams().get("id") ?? "";
  const workspace = useWorkspace();
  if (!workspace) return <LoadingState label="Opening analysis…" />;
  if (!workspace.data) return <ErrorState message={workspace.failure} />;
  const problem = workspace.data.problems.find((p) => p.id === id);
  if (!problem)
    return (
      <ErrorState message="That analysis is not in this browser. It may have been deleted, or made on another device.">
        <Link href="/" className="underline underline-offset-4">Back to your analyses</Link>
      </ErrorState>
    );
  const mine = <T extends { problemId: string }>(rows: T[]) => rows.filter((r) => r.problemId === id);
  const data: StepData = {
    problem,
    statements: mine(workspace.data.statements), components: mine(workspace.data.components), audits: mine(workspace.data.audits),
    solutionBlocks: mine(workspace.data.solutionBlocks), comparisons: mine(workspace.data.comparisons),
    actionItems: mine(workspace.data.actionItems), exportRecords: mine(workspace.data.exportRecords), versions: mine(workspace.data.versions),
  };
  // A step with nothing in it yet opens its example.
  const work = { facts: data.statements, decompose: data.components, audit: data.audits, rebuild: data.solutionBlocks,
    compare: data.comparisons, plan: data.actionItems, export: data.exportRecords, framing: [problem], history: data.versions };
  return (
    <div key={id} className="flex flex-col gap-6">
      <StepNav id={id} current={step} />
      <p className="break-words text-muted print:hidden">{problem.title}</p>
      {step !== "history" && <StepGuide step={step} startOpen={work[step].length === 0} />}
      {children(data)}
    </div>
  );
}
