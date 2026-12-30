import { formatDate } from "@/lib/dates";
import { byPosition, buildTree, claimState, isUnsupported, riskiest, weakDependencies, type Node } from "@/lib/analysis";
import { actionStatusLabels, auditLabels, confidentialityLabels, dimensionLabels, levelLabels, priorityLabels, statusLabels, typeLabels } from "@/lib/labels";
import type { Snapshot, Tables } from "@/lib/validation/schemas";

export type ReportOptions = { kind: "summary" | "full"; audience: "client" | "internal"; version: number; date: string };
export type Block =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "list"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] };
export type Report = { title: string; blocks: Block[]; footer: string };
export type ReportData = Omit<Snapshot, "problems" | "versions" | "exportRecords"> & { problem: Tables["problems"] };

/**
 * Client-ready output is built from an allow-list: internal notes, verification notes, sources,
 * stakeholders, contradictions and missing evidence are only ever added for the internal audience.
 */
export function buildReport(data: ReportData, { kind, audience, version, date }: ReportOptions): Report {
  const { problem: p, statements, audits } = data;
  const internal = audience === "internal";
  const full = kind === "full";
  const blocks: Block[] = [];
  const section = (title: string, ...content: (Block | false)[]) => {
    const kept = content.filter((b): b is Block =>
      Boolean(b) && (b as Block).type !== "heading" &&
      !((b as { text?: string }).text === "") && !((b as { items?: string[] }).items?.length === 0) && !((b as { rows?: string[][] }).rows?.length === 0));
    if (kept.length) blocks.push({ type: "heading", text: title }, ...kept);
  };
  const text = (t: string): Block => ({ type: "text", text: t });
  const list = (items: string[]): Block => ({ type: "list", items });
  const labelled = (pairs: [string, string | undefined][]) => list(pairs.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`));
  const byStatement = new Map(audits.map((a) => [a.statementId, a]));
  const solution = byPosition(data.solutionBlocks);
  const actions = byPosition(data.actionItems);

  section("The problem", text(p.description), labelled([
    ["Category", p.category], ["Priority", priorityLabels[p.priority]], ["Decision deadline", formatDate(p.deadline)],
    ...(internal ? [["Status", statusLabels[p.status]], ["Stakeholders", p.stakeholders]] as [string, string][] : []),
  ]));
  section("Desired outcome", text(p.desiredOutcome));
  if (full) {
    section("Why it matters", text(p.whyItMatters));
    section("Constraints", labelled([["Time", p.constraintTime], ["Money", p.constraintMoney], ["People", p.constraintPeople], ["Legal", p.constraintLegal], ["Technical", p.constraintTechnical]]));
  }
  section("Recommendation", text(p.recommendation ?? ""));
  section("Rebuilt solution", list(solution.map((b) => (b.reasoning ? `${b.title}: ${b.reasoning}` : b.title))));
  const unproven = [...new Set(solution.flatMap((b) => weakDependencies(b, statements, audits)).map((s) => s.text))];
  section("Not yet verified", unproven.length > 0 && text("The solution above relies on these claims, which have not been verified."), list(unproven));

  const rejected = statements.filter((s) => claimState(s, byStatement.get(s.id)) === "rejected");
  section("Assumptions set aside", list(rejected.map((s) => {
    const why = byStatement.get(s.id)?.reasoning;
    return why ? `${s.text} Reason: ${why}` : s.text;
  })));

  if (full) {
    section("Verified facts", list(statements.filter((s) => s.type === "verified_fact").map((s) => (internal && s.source ? `${s.text} (Source: ${s.source})` : s.text))));
    const parts: string[] = [];
    const walk = (nodes: Node[], trail: string) => nodes.forEach((n) => {
      const name = trail ? `${trail} > ${n.name}` : n.name;
      parts.push([name, n.fundamentalTruth && `Truth: ${n.fundamentalTruth}`, n.rootCause && `Root cause: ${n.rootCause}`,
        internal && n.dependencies && `Depends on: ${n.dependencies}`, internal && n.contradiction && `Contradiction: ${n.contradiction}`,
        internal && n.missingEvidence && `Missing evidence: ${n.missingEvidence}`].filter(Boolean).join(". "));
      walk(n.children, name);
    });
    walk(buildTree(data.components), "");
    section("Fundamental components", list(parts));
    section("Conventional approach", text(p.conventionalApproach ?? ""));
    const order = Object.keys(dimensionLabels);
    const rows = [...data.comparisons].filter((c) => c.conventionalScore || c.rebuiltScore || c.notes)
      .sort((a, b) => order.indexOf(a.dimension) - order.indexOf(b.dimension))
      .map((c) => [dimensionLabels[c.dimension][0], String(c.conventionalScore ?? "–"), String(c.rebuiltScore ?? "–"), c.notes]);
    section("Comparison (1 poor, 5 good)", { type: "table", head: ["Dimension", "Conventional", "Rebuilt", "Trade-off"], rows });
  }

  const shown = full ? actions : actions.slice(0, 3);
  section(full ? "Action plan" : "Next steps", {
    type: "table", head: ["Action", "Owner", "Due", "Status"],
    rows: shown.map((a) => [a.title, a.owner, formatDate(a.dueDate), actionStatusLabels[a.status]]),
  });
  if (full) section("Effort and impact", list(actions.map((a) =>
    `${a.title}: effort ${levelLabels[a.effort].toLowerCase()}, impact ${levelLabels[a.impact].toLowerCase()}${a.cost ? `, cost ${a.cost}` : ""}${a.dependency ? `, after ${a.dependency}` : ""}`)));
  const experiment = actions.find((a) => a.isExperiment);
  const tested = statements.find((s) => s.id === experiment?.testsStatementId) ?? riskiest(statements, audits, solution)[0];
  section("First experiment", text(experiment ? `${experiment.title}.${tested ? ` It tests: ${tested.text}` : ""}` : ""));
  section("Success and review", text(p.successMetrics), labelled([["Review date", formatDate(p.reviewDate)]]));

  if (internal) {
    section("Internal: notes", text(p.internalNotes));
    if (full) {
      section("Internal: all claims", list(statements.map((s) =>
        `${s.text} [${typeLabels[s.type]}${byStatement.get(s.id) ? `, ${auditLabels[byStatement.get(s.id)!.status]}` : ""}${isUnsupported(s) ? ", no source" : ""}]${s.verificationNote ? ` Check: ${s.verificationNote}` : ""}`)));
    }
  }

  const footer = `${confidentialityLabels[p.confidentialityLevel]}. ${internal ? "Internal copy, not for the client. " : ""}Version ${version}, ${date}.`;
  return { title: `${p.title}: ${full ? "full analysis" : "executive summary"}`, blocks, footer };
}

/** User text is escaped so that it cannot turn into headings, links, lists or HTML. */
export function escapeMarkdown(value: string): string {
  return value
    .replace(/[\\`*_[\]<>|]/g, "\\$&")
    .replace(/^(\s*)([#+-]|=)/gm, "$1\\$2")
    .replace(/^(\s*\d+)([.)])/gm, "$1\\$2");
}

export function toMarkdown(report: Report): string {
  const cell = (v: string) => escapeMarkdown(v).replace(/\s*\n\s*/g, " ");
  const body = report.blocks.map((b) => {
    if (b.type === "heading") return `## ${escapeMarkdown(b.text)}`;
    if (b.type === "text") return escapeMarkdown(b.text);
    if (b.type === "list") return b.items.map((i) => `- ${cell(i)}`).join("\n");
    return [`| ${b.head.map(cell).join(" | ")} |`, `|${b.head.map(() => " --- |").join("")}`, ...b.rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n");
  });
  return [`# ${cell(report.title)}`, ...body, "---", `_${escapeMarkdown(report.footer)}_`].join("\n\n") + "\n";
}
