import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { ExportView } from "@/components/workflow/ExportView";

export const metadata: Metadata = { title: "Export" };

export default function Page() {
  return (
    <>
      <p className="mb-2 print:hidden"><Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">All analyses</Link></p>
      <h1 className="mb-6 print:hidden">Export</h1>
      <Suspense fallback={<LoadingState />}>
        <ExportView />
      </Suspense>
    </>
  );
}
