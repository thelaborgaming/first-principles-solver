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
