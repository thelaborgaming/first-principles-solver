import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { FramingForm } from "@/components/workflow/FramingForm";

export const metadata: Metadata = { title: "Frame the problem | First Principles Solver" };

export default function Framing() {
  return (
    <>
      <p className="mb-2"><Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">All analyses</Link></p>
      <h1 className="mb-6">Frame the problem</h1>
      <Suspense fallback={<LoadingState />}>
        <FramingForm />
      </Suspense>
    </>
  );
}
