import type { Tables } from "@/lib/validation/schemas";

type Problem = Tables["problems"];
export type ListQuery = { search: string; status: string; priority: string; category: string; sort: string };
export const defaultQuery: ListQuery = { search: "", status: "active", priority: "", category: "", sort: "updated" };

const rank = { critical: 0, high: 1, medium: 2, low: 3 };

export function filterProblems(problems: Problem[], q: ListQuery): Problem[] {
  const needle = q.search.trim().toLowerCase();
  return problems
    .filter((p) =>
      (q.status === "all" || (q.status === "active" ? p.status !== "archived" : p.status === q.status)) &&
      (!q.priority || p.priority === q.priority) &&
      (!q.category || p.category === q.category) &&
      (!needle || `${p.title} ${p.description} ${p.category}`.toLowerCase().includes(needle)))
    .sort((a, b) => {
      if (q.sort === "title") return a.title.localeCompare(b.title);
      if (q.sort === "priority" && rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
      if (q.sort === "deadline") return (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999");
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}
