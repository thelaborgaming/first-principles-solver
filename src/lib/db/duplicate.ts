import type { Snapshot } from "@/lib/validation/schemas";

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
    actionItems: fresh(all.actionItems),
  };
}
