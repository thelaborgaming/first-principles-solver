import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { FactLedger } from "@/components/workflow/FactLedger";

export const metadata: Metadata = { title: "Fact ledger | First Principles Solver" };

export default function Page() {
  return (
    <>
      <p className="mb-2"><Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">All analyses</Link></p>
      <h1 className="mb-6">Fact ledger</h1>
      <Suspense fallback={<LoadingState />}>
        <FactLedger />
      </Suspense>
    </>
  );
}
