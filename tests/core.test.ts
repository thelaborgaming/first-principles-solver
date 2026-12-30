import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createRepository, SolverDb } from "@/lib/db/dexie";
import { buildTree, countTypes, isUnsupported } from "@/lib/analysis";
import { duplicateAnalysis } from "@/lib/db/duplicate";
import { defaultQuery, filterProblems } from "@/lib/list";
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
