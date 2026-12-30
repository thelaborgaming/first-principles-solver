import Link from "next/link";

const steps = { framing: "Frame", facts: "Facts", decompose: "Break down", audit: "Audit", rebuild: "Rebuild", compare: "Compare", plan: "Plan", export: "Export", history: "History" } as const;
export type Step = keyof typeof steps;

export function StepNav({ id, current }: { id: string; current: Step }) {
  return (
    <nav aria-label="Steps" className="print:hidden">
      <ul className="flex flex-wrap gap-x-1 border-b border-line">
        {Object.entries(steps).map(([key, label]) => (
          <li key={key}>
            <Link href={`/analysis/${key}/?id=${encodeURIComponent(id)}`} aria-current={key === current ? "page" : undefined}
              className="inline-flex min-h-11 items-center border-b-2 border-transparent px-3 aria-[current=page]:border-primary aria-[current=page]:font-semibold hover:bg-surface">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
