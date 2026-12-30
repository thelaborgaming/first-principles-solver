import type { Tables } from "@/lib/validation/schemas";

type Statement = Tables["statements"];
type Component = Tables["components"];

export const isUnsupported = (s: Statement) => s.type !== "unknown" && !s.source;
export const needsAudit = (s: Statement) => s.type === "assumption" || s.type === "belief";

export function countTypes(statements: Statement[]) {
  const counts = { verified_fact: 0, assumption: 0, belief: 0, unknown: 0 };
  for (const s of statements) counts[s.type] += 1;
  return counts;
}

export type Node = Component & { children: Node[] };

export function buildTree(components: Component[]): Node[] {
  const nodes = new Map(components.map((c) => [c.id, { ...c, children: [] as Node[] }]));
  const roots: Node[] = [];
  for (const node of nodes.values()) (nodes.get(node.parentId ?? "")?.children ?? roots).push(node);
  const sort = (list: Node[]) => {
    list.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    list.forEach((n) => sort(n.children));
    return list;
  };
  return sort(roots);
}

export const countDescendants = (node: Node): number => node.children.reduce((n, c) => n + 1 + countDescendants(c), 0);

type Audit = Tables["audits"];
type Block = Tables["solutionBlocks"];

/** A claim can be built on if it is a verified fact, or an assumption or belief the audit validated. */
export function claimState(s: Statement, audit?: Audit): "usable" | "unproven" | "rejected" {
  if (s.type === "verified_fact") return "usable";
  if (needsAudit(s) && audit?.status === "validated") return "usable";
  if (needsAudit(s) && audit?.status === "rejected") return "rejected";
  return "unproven";
}

export function weakDependencies(block: Block, statements: Statement[], audits: Audit[]) {
  const byStatement = new Map(audits.map((a) => [a.statementId, a]));
  return statements.filter((s) => block.dependencyStatementIds.includes(s.id) && claimState(s, byStatement.get(s.id)) !== "usable");
}

/** Open assumptions, those the solution leans on first, then weak before unverified. */
export function riskiest(statements: Statement[], audits: Audit[], blocks: Block[]) {
  const byStatement = new Map(audits.map((a) => [a.statementId, a]));
  const used = new Set(blocks.flatMap((b) => b.dependencyStatementIds));
  const score = (s: Statement) => (used.has(s.id) ? 2 : 0) + (byStatement.get(s.id)?.status === "weak" ? 1 : 0);
  return statements
    .filter((s) => needsAudit(s) && claimState(s, byStatement.get(s.id)) === "unproven")
    .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
}

export const byPosition = <T extends { position: number; id: string }>(rows: T[]) =>
  [...rows].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
