import Link from "next/link";
import type { Step } from "./StepNav";

export function NextStep({ id, step, children }: { id: string; step: Step; children: string }) {
  return (
    <p className="border-t border-line pt-6">
      <Link href={`/analysis/${step}/?id=${encodeURIComponent(id)}`} className="inline-flex min-h-11 items-center rounded-button border border-control bg-elevated px-5 py-2 font-semibold hover:bg-surface">{children}</Link>
    </p>
  );
}
