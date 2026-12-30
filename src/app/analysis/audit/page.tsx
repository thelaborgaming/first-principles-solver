import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { AssumptionAudit } from "@/components/workflow/AssumptionAudit";

export const metadata: Metadata = { title: "Test your assumptions" };

export default function Page() {
  return (
    <>
      <p className="mb-2"><Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">All analyses</Link></p>
      <h1 className="mb-6">Test your assumptions</h1>
      <Suspense fallback={<LoadingState />}>
        <AssumptionAudit />
      </Suspense>
    </>
  );
}
