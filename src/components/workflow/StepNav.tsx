import Link from "next/link";
import { stepNames, stepOrder, type GuidedStep } from "@/lib/guide";

export type Step = GuidedStep | "history";

export function StepNav({ id, current }: { id: string; current: Step }) {
  const href = (step: Step) => `/analysis/${step}/?id=${encodeURIComponent(id)}`;
  const link = "inline-flex min-h-11 items-center border-b-2 border-transparent px-2 aria-[current=page]:border-primary aria-[current=page]:font-semibold hover:bg-surface";
  return (
    <nav aria-label="Steps" className="print:hidden">
      <ol className="flex flex-wrap gap-x-1 border-b border-line">
        {stepOrder.map((step, i) => (
          <li key={step}>
            <Link href={href(step)} aria-current={step === current ? "page" : undefined} className={link}>{i + 1}. {stepNames[step]}</Link>
          </li>
        ))}
      </ol>
      <p className="text-right">
        <Link href={href("history")} aria-current={current === "history" ? "page" : undefined} className={`${link} text-muted underline underline-offset-4`}>Version history</Link>
      </p>
    </nav>
  );
}
