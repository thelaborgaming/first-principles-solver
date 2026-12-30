"use client";
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { getRepository } from "@/lib/db/dexie";
import { newId } from "@/lib/ids";
import { dimensionLabels } from "@/lib/labels";
import { comparisonSchema, problemSchema, type Tables } from "@/lib/validation/schemas";
import { AreaField } from "./fields";
import { NextStep } from "./NextStep";
import { StepPage, type StepData } from "./StepPage";
import { useAutosave } from "./useAutosave";

type Row = Tables["comparisons"];
type Dimension = keyof typeof dimensionLabels;
const summarySchema = problemSchema.pick({ conventionalApproach: true, recommendation: true });
type Summary = { conventionalApproach: string; recommendation: string };

export function Comparison() {
  return <StepPage step="compare">{(data) => <Compare {...data} />}</StepPage>;
}

const verdict = (row?: Row) =>
  !row?.conventionalScore || !row.rebuiltScore ? "Not scored"
    : row.rebuiltScore > row.conventionalScore ? "Rebuilt is better"
    : row.rebuiltScore < row.conventionalScore ? "Conventional is better" : "Even";

function DimensionItem({ problemId, dimension, row }: { problemId: string; dimension: Dimension; row?: Row }) {
  const [initial] = useState<Row>(() => row ?? comparisonSchema.parse({ id: newId(), problemId, dimension }));
  const { draft, errors, status, bind, set } = useAutosave<Row>(initial, comparisonSchema,
    (value: Row) => getRepository().updateChild("comparisons", value));
  const [label, hint] = dimensionLabels[dimension];

  const score = (key: "conventionalScore" | "rebuiltScore", name: string) => (
    <Field label={name}>{(p) => (
      <Select {...p} name={key} value={draft[key] ?? ""} onChange={(e) => set(key, e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">Not scored</option>
        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
      </Select>)}</Field>
  );

  return (
    <fieldset className="min-w-0 rounded-card border border-line bg-elevated p-4">
      <legend className="px-1 font-semibold">{label}</legend>
      <p className="text-muted">{hint}.</p>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {score("conventionalScore", "Conventional")}
        {score("rebuiltScore", "Rebuilt")}
      </div>
      <div className="mt-3"><AreaField label="Trade-off note" error={errors.notes} bound={bind("notes")} /></div>
      <p aria-live="polite" className="text-muted empty:hidden">{status}</p>
    </fieldset>
  );
}

function Compare({ problem, comparisons }: StepData) {
  const { errors, status, bind } = useAutosave<Summary>(
    { conventionalApproach: problem.conventionalApproach ?? "", recommendation: problem.recommendation ?? "" },
    summarySchema, (value: Summary) => getRepository().patchProblem(problem.id, value));
  const rows = new Map(comparisons.map((c) => [c.dimension, c]));
  const dimensions = Object.keys(dimensionLabels) as Dimension[];

  return (
    <>
      <AreaField label="The conventional approach" hint="What would usually be done here." error={errors.conventionalApproach} bound={bind("conventionalApproach")} />
      <div className="flex flex-col gap-3">
        {dimensions.map((d) => <DimensionItem key={d} problemId={problem.id} dimension={d} row={rows.get(d)} />)}
      </div>
      <table className="w-full border-collapse text-left tabular-nums">
        <caption className="mb-2 text-left font-semibold">Trade-offs, scored 1 (poor) to 5 (good)</caption>
        <thead>
          <tr className="border-b border-control">
            <th scope="col" className="py-2 pr-2">Dimension</th><th scope="col" className="px-1">Usual</th>
            <th scope="col" className="px-1">Rebuilt</th><th scope="col" className="pl-2">Result</th>
          </tr>
        </thead>
        <tbody>
          {dimensions.map((d) => (
            <tr key={d} className="border-b border-line align-top">
              <th scope="row" className="py-2 pr-2 font-normal break-words">{dimensionLabels[d][0]}</th>
              <td className="px-1 py-2">{rows.get(d)?.conventionalScore ?? "–"}</td>
              <td className="px-1 py-2">{rows.get(d)?.rebuiltScore ?? "–"}</td>
              <td className="py-2 pl-2">{verdict(rows.get(d))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <AreaField label="Recommendation and reasoning" error={errors.recommendation} bound={bind("recommendation")} />
      <p aria-live="polite" className="text-muted empty:hidden">{status}</p>
      <NextStep id={problem.id} step="plan">Next: plan the actions</NextStep>
    </>
  );
}
