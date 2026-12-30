"use client";
import { useState } from "react";
import { guides, stepNames, stepOrder } from "@/lib/guide";

const summaries = {
  framing: "Say what you want to achieve.", facts: "Separate what you know from what you guess.", decompose: "Split it into smaller parts.",
  audit: "Challenge your guesses.", rebuild: "Build an answer from what holds up.", compare: "Check it against the usual way.",
  plan: "Decide what to do and test first.", export: "Share a clean summary.",
};

export function HowItWorks({ startOpen }: { startOpen: boolean }) {
  const [initiallyOpen] = useState(startOpen);
  return (
    <details open={initiallyOpen} className="rounded-card border border-line bg-surface px-4">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">New here? How it works</summary>
      <div className="flex flex-col gap-3 pb-4">
        <p>First-principles thinking means not copying what is usually done. You find what you know is true, question the rest, and build your answer from there.</p>
        <p>For example, “I need more willpower to stop shopping online” may really be “buying at midnight is too easy”. Removing your saved card could help more.</p>
        <ol className="list-decimal pl-6">
          {stepOrder.map((s) => <li key={s}><strong>{stepNames[s]}:</strong> {summaries[s]}{guides[s].optional ? " (optional)" : ""}</li>)}
        </ol>
        <p>You do not need to fill in everything. Each step shows an example, and your work saves automatically.</p>
      </div>
    </details>
  );
}
