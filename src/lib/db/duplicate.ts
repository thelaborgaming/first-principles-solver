import type { Content, Snapshot } from "@/lib/validation/schemas";

/** A full copy of one analysis with new ids. Export history is not carried over. */
export function duplicateAnalysis(all: Snapshot, problemId: string, newId: () => string, now: string): Partial<Snapshot> {
  const source = all.problems.find((p) => p.id === problemId);
  if (!source) throw new Error("That analysis no longer exists.");
  const id = newId();
  const mine = <T extends { problemId: string }>(rows: T[]) => rows.filter((r) => r.problemId === problemId);
  const ids = new Map<string, string>();
  for (const rows of [mine(all.statements), mine(all.components)]) for (const r of rows) ids.set(r.id, newId());
  const moved = (old: string) => ids.get(old) ?? old;
  const fresh = <T extends { problemId: string }>(rows: T[]) => mine(rows).map((r) => ({ ...r, id: newId(), problemId: id }));

  return {
    problems: [{ ...source, id, title: `Copy of ${source.title}`.slice(0, 200).trim(), status: "draft", createdAt: now, updatedAt: now }],
    statements: mine(all.statements).map((s) => ({ ...s, id: moved(s.id), problemId: id })),
    components: mine(all.components).map((c) => ({ ...c, id: moved(c.id), problemId: id, parentId: c.parentId && moved(c.parentId) })),
    audits: fresh(all.audits).map((a) => ({ ...a, statementId: moved(a.statementId) })),
    solutionBlocks: fresh(all.solutionBlocks).map((b) => ({ ...b, dependencyStatementIds: b.dependencyStatementIds.map(moved) })),
    comparisons: fresh(all.comparisons),
    actionItems: fresh(all.actionItems).map((a) => ({ ...a, testsStatementId: a.testsStatementId && moved(a.testsStatementId) })),
  };
}

/** Keeps the shape of an analysis and leaves the client's particulars behind. */
export function toTemplate(all: Snapshot, problemId: string, newId: () => string, now: string): Partial<Content> {
  const copy = duplicateAnalysis(all, problemId, newId, now);
  const p = copy.problems![0];
  return {
    problems: [{ ...p, title: all.problems.find((x) => x.id === problemId)!.title, isTemplate: true, stakeholders: "",
      internalNotes: "", deadline: undefined, reviewDate: undefined, recommendation: "" }],
    statements: copy.statements!.map((s) => ({ ...s, type: s.type === "verified_fact" ? "assumption" : s.type,
      source: "", confidence: "low", verificationNote: "" })),
    components: copy.components!.map((c) => ({ ...c, contradiction: "", missingEvidence: "" })),
    actionItems: copy.actionItems!.map((a) => ({ ...a, owner: "", dueDate: undefined, status: "todo", testsStatementId: undefined })),
  };
}

export function fromTemplate(all: Snapshot, templateId: string, newId: () => string, now: string): Partial<Snapshot> {
  const copy = duplicateAnalysis(all, templateId, newId, now);
  const title = all.problems.find((p) => p.id === templateId)!.title;
  return { ...copy, problems: [{ ...copy.problems![0], title, isTemplate: false }] };
}
