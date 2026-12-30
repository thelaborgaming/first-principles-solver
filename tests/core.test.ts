import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createRepository, SolverDb } from "@/lib/db/dexie";
import { buildTree, claimState, countTypes, isUnsupported, riskiest, weakDependencies } from "@/lib/analysis";
import { duplicateAnalysis, fromTemplate, toTemplate } from "@/lib/db/duplicate";
import { defaultQuery, filterProblems } from "@/lib/list";
import { buildReport, toMarkdown, type ReportData } from "@/lib/export/report";
import { parseBackup, toBackup } from "@/lib/export/backup";
import { sampleData } from "@/lib/seed/sample";
import { problemSchema, statementSchema, tableNames, tableSchemas } from "@/lib/validation/schemas";

let n = 0;
const repo = () => createRepository(new SolverDb(`test-${n++}`));

describe("validation", () => {
  it("rejects blank titles and statements", () => {
    expect(problemSchema.safeParse({ ...sampleData.problems[0], title: "   " }).success).toBe(false);
    expect(statementSchema.safeParse({ ...sampleData.statements[0], text: "" }).success).toBe(false);
  });
  it("accepts every sample record", () => {
    for (const name of tableNames)
      for (const row of sampleData[name]) expect(() => tableSchemas[name].parse(row)).not.toThrow();
  });
  it("keeps the sample solution on verified facts only", () => {
    const facts = new Set(sampleData.statements.filter((s) => s.type === "verified_fact").map((s) => s.id));
    for (const b of sampleData.solutionBlocks) expect(b.dependencyStatementIds.every((i) => facts.has(i))).toBe(true);
  });
});

describe("storage", () => {
  it("saving the sample twice makes no duplicates", async () => {
    const r = repo();
    await r.save(sampleData);
    await r.save(sampleData);
    const all = await r.exportAll();
    for (const name of tableNames) expect(all[name]).toHaveLength(sampleData[name].length);
  });
  it("deleting an analysis removes its records", async () => {
    const r = repo();
    await r.save(sampleData);
    await r.deleteProblem(sampleData.problems[0].id);
    const all = await r.exportAll();
    for (const name of tableNames) expect(all[name]).toHaveLength(0);
  });
  it("round-trips a backup", async () => {
    const a = repo();
    await a.save(sampleData);
    const b = repo();
    await b.replaceAll(parseBackup(toBackup(await a.exportAll())));
    expect(await b.exportAll()).toEqual(await a.exportAll());
  });
  it("rejects bad backups", () => {
    expect(() => parseBackup("nope")).toThrow(/JSON/);
    expect(() => parseBackup('{"app":"other"}')).toThrow(/valid backup/);
    expect(() => parseBackup(toBackup({ ...sampleData, problems: [] }))).toThrow(/without an analysis/);
  });
});

describe("dashboard", () => {
  it("duplicates an analysis with its own linked records", async () => {
    let i = 0;
    const r = repo();
    await r.save(sampleData);
    await r.save(duplicateAnalysis(sampleData, "sample-client-a", () => `new-${i++}`, "2026-12-30T00:00:00.000Z"));
    const all = await r.exportAll();
    expect(all.problems).toHaveLength(2);
    const copy = all.problems.find((p) => p.title.startsWith("Copy of"))!;
    const mine = new Set(all.statements.filter((s) => s.problemId === copy.id).map((s) => s.id));
    expect(mine.size).toBe(sampleData.statements.length);
    for (const a of all.audits.filter((a) => a.problemId === copy.id)) expect(mine.has(a.statementId)).toBe(true);
    for (const b of all.solutionBlocks.filter((b) => b.problemId === copy.id))
      expect(b.dependencyStatementIds.every((d) => mine.has(d))).toBe(true);
    const parts = all.components.filter((c) => c.problemId === copy.id);
    for (const c of parts.filter((c) => c.parentId)) expect(parts.some((p) => p.id === c.parentId)).toBe(true);
  });
  it("hides archived analyses unless asked", () => {
    const archived = [{ ...sampleData.problems[0], status: "archived" as const }];
    expect(filterProblems(archived, defaultQuery)).toHaveLength(0);
    expect(filterProblems(archived, { ...defaultQuery, status: "all" })).toHaveLength(1);
    expect(filterProblems(archived, { ...defaultQuery, status: "all", search: "zzz" })).toHaveLength(0);
  });
});

describe("ledger, breakdown and audit", () => {
  it("counts types and unsupported claims", () => {
    expect(countTypes(sampleData.statements)).toEqual({ verified_fact: 3, assumption: 3, belief: 1, unknown: 1 });
    expect(sampleData.statements.filter(isUnsupported)).toHaveLength(1);
  });
  it("builds the component tree", () => {
    const tree = buildTree(sampleData.components);
    expect(tree.map((n) => n.name)).toEqual(["Spending need", "Income sources"]);
    expect(tree[0].children.map((n) => n.name)).toEqual(["Essential spending"]);
  });
  it("deleting a statement removes its audit and solution links", async () => {
    const r = repo();
    await r.save(sampleData);
    await r.deleteStatement("sample-s5");
    await r.deleteStatement("sample-s1");
    const all = await r.exportAll();
    expect(all.audits.map((a) => a.statementId)).toEqual(["sample-s4"]);
    expect(all.solutionBlocks[0].dependencyStatementIds).toEqual(["sample-s2", "sample-s3"]);
  });
  it("a late autosave cannot bring back deleted records", async () => {
    const r = repo();
    await r.save(sampleData);
    await r.deleteComponent("sample-c1");
    await r.deleteStatement("sample-s4");
    await r.updateChild("components", sampleData.components[1]);
    await r.updateChild("statements", sampleData.statements[3]);
    await r.updateChild("audits", sampleData.audits[1]);
    const all = await r.exportAll();
    expect(all.components.map((c) => c.id)).toEqual(["sample-c3"]);
    expect(all.statements.map((s) => s.id)).not.toContain("sample-s4");
    expect(all.audits.map((a) => a.id)).toEqual(["sample-a5"]);
  });
});

const bundle = (): ReportData => ({
  ...structuredClone(sampleData),
  problem: { ...sampleData.problems[0], internalNotes: "SECRET-NOTE", stakeholders: "SECRET-PEOPLE" },
});
const options = { kind: "full", audience: "client", version: 2, date: "30 Dec 2026" } as const;

describe("rebuild, export, templates and history", () => {
  it("only treats verified facts and validated assumptions as safe", () => {
    const by = (id: string) => sampleData.statements.find((s) => s.id === id)!;
    expect(claimState(by("sample-s1"))).toBe("usable");
    expect(claimState(by("sample-s5"), sampleData.audits[0])).toBe("rejected");
    expect(claimState(by("sample-s4"), sampleData.audits[1])).toBe("unproven");
    const block = { ...sampleData.solutionBlocks[0], dependencyStatementIds: ["sample-s1", "sample-s4"] };
    expect(weakDependencies(block, sampleData.statements, sampleData.audits).map((s) => s.id)).toEqual(["sample-s4"]);
    expect(riskiest(sampleData.statements, sampleData.audits, [block])[0].id).toBe("sample-s4");
  });
  it("keeps internal material out of client-ready documents", () => {
    for (const kind of ["summary", "full"] as const) {
      const data = bundle();
      data.statements[0].verificationNote = "SECRET-CHECK";
      data.statements[0].source = "SECRET-SOURCE";
      data.components[0].contradiction = "SECRET-CLASH";
      const client = toMarkdown(buildReport(data, { ...options, kind }));
      expect(client).not.toContain("SECRET");
      expect(client).toContain("Version 2");
      expect(client).toContain("Confidential");
      expect(client).toContain("Assumptions set aside");
      const internal = toMarkdown(buildReport(data, { ...options, kind, audience: "internal" }));
      expect(internal).toContain("SECRET-NOTE");
    }
  });
  it("says when the solution rests on unverified claims", () => {
    const data = bundle();
    data.solutionBlocks[0].dependencyStatementIds.push("sample-s4");
    expect(toMarkdown(buildReport(data, options))).toContain("Not yet verified");
  });
  it("escapes user text in Markdown", () => {
    const data = bundle();
    data.problem.description = "# not a heading <script> [x](y)";
    const md = toMarkdown(buildReport(data, options));
    expect(md).toContain("\\# not a heading \\<script\\> \\[x\\](y)");
  });
  it("makes templates without client particulars", async () => {
    let i = 0;
    const r = repo();
    await r.save(sampleData);
    await r.save(toTemplate(await r.exportAll(), "sample-client-a", () => `t-${i++}`, "2026-12-30T00:00:00.000Z"));
    let all = await r.exportAll();
    const template = all.problems.find((p) => p.isTemplate)!;
    const claims = all.statements.filter((s) => s.problemId === template.id);
    expect(claims.every((s) => !s.source && s.type !== "verified_fact")).toBe(true);
    expect(all.audits.filter((a) => a.problemId === template.id)).toHaveLength(0);
    await r.save(fromTemplate(all, template.id, () => `u-${i++}`, "2026-12-30T00:00:00.000Z"));
    all = await r.exportAll();
    expect(all.problems.filter((p) => !p.isTemplate)).toHaveLength(2);
  });
  it("restores a version and can undo the restore", async () => {
    const r = repo();
    await r.save(sampleData);
    await r.saveVersion("sample-client-a", "start");
    await r.deleteStatement("sample-s5");
    let all = await r.exportAll();
    expect(all.versions.map((v) => v.label)).toContain("Before deleting a statement");
    await r.restoreVersion(all.versions.find((v) => v.label === "start")!.id);
    all = await r.exportAll();
    expect(all.statements).toHaveLength(8);
    expect(all.audits).toHaveLength(2);
    expect(all.versions.map((v) => v.label)).toContain("Before restoring");
  });
  it("accepts a backup made before version history", () => {
    const { versions: _versions, ...older } = sampleData;
    void _versions;
    const file = JSON.stringify({ app: "first-principles-solver", formatVersion: 1, data: older });
    expect(parseBackup(file).versions).toEqual([]);
  });
  it("an open editor cannot undo reordering or the experiment mark", async () => {
    const r = repo();
    await r.save(sampleData);
    await r.reorder("actionItems", ["sample-t3", "sample-t1", "sample-t2"]);
    await r.setExperiment("sample-client-a", "sample-t2");
    await r.updateChild("actionItems", sampleData.actionItems[0]);
    const first = (await r.exportAll()).actionItems.find((a) => a.id === "sample-t1")!;
    expect([first.position, first.isExperiment]).toEqual([1, false]);
  });
});

describe("contrast", () => {
  const css = readFileSync("src/styles/tokens.css", "utf8");
  const [light, dark] = css.split(':root[data-theme="dark"]');
  const vars = (s: string) => Object.fromEntries([...s.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  for (const [theme, block] of [["light", light], ["dark", dark]]) {
    it(`${theme} theme is readable`, () => {
      const v = vars(block);
      for (const bg of [v.bg, v.surface, v.elevated]) {
        expect(ratio(v.text, bg)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(v["text-muted"], bg)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(v["border-strong"], bg)).toBeGreaterThanOrEqual(3);
      }
      for (const bg of [v.primary, v["primary-hover"]]) expect(ratio(v["on-primary"], bg)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
