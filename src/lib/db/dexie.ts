import type { z } from "zod";
import { newId } from "@/lib/ids";
import Dexie from "dexie";
import { contentNames, tableNames, tableSchemas, type Content, type Snapshot, type TableName, type Tables } from "@/lib/validation/schemas";
import type { ChildTable, Repository } from "./repository";

export class SolverDb extends Dexie {
  constructor(name = "first-principles-solver") {
    super(name);
    this.version(1).stores({
      problems: "id, status, updatedAt",
      statements: "id, problemId",
      components: "id, problemId, parentId",
      audits: "id, problemId, &statementId",
      solutionBlocks: "id, problemId",
      comparisons: "id, problemId, &[problemId+dimension]",
      actionItems: "id, problemId",
      exportRecords: "id, problemId, &[problemId+version]",
    });
    this.version(2).stores({ versions: "id, problemId" });
  }
}

const childTables = tableNames.filter((n) => n !== "problems");

export function createRepository(db: SolverDb): Repository {
  const table = (name: TableName) => db.table<object, string>(name);

  async function put(data: Partial<Snapshot>) {
    for (const name of tableNames) {
      const rows = data[name];
      if (!rows?.length) continue;
      const schema: z.ZodType = tableSchemas[name];
      await table(name).bulkPut((rows as unknown[]).map((row) => schema.parse(row) as object));
    }
  }

  // Wrapping in a plain Promise keeps Dexie's transaction types shallow enough for TypeScript.
  async function atomically<T>(mode: "r" | "rw", work: () => Promise<T>): Promise<T> {
    // Dexie's overloaded signature makes TypeScript recurse, so it is narrowed to the one form used here.
    const transaction = db.transaction.bind(db) as unknown as (m: string, names: string[], w: () => Promise<T>) => PromiseLike<T>;
    return await transaction(mode, [...tableNames], work);
  }

  const touch = (problemId: string) => table("problems").update(problemId, { updatedAt: new Date().toISOString() });
  const parse = (name: TableName, row: unknown) => (tableSchemas[name] as z.ZodType).parse(row) as object;

  async function contentOf(problemId: string): Promise<Content> {
    const entries = await Promise.all(contentNames.map(async (n) =>
      [n, await table(n).where(n === "problems" ? "id" : "problemId").equals(problemId).toArray()] as const));
    return Object.fromEntries(entries) as unknown as Content;
  }

  const AUTO_LIMIT = 20;
  async function snapshot(problemId: string, label: string, auto: boolean) {
    const data = await contentOf(problemId);
    if (!data.problems.length) return;
    await table("versions").add(parse("versions", { id: newId(), problemId, label, auto, createdAt: new Date().toISOString(), data }));
    // Keep every version saved by hand; trim only the oldest automatic ones.
    const old = ((await table("versions").where("problemId").equals(problemId).sortBy("id")) as Tables["versions"][]).filter((v) => v.auto);
    for (const v of old.slice(0, Math.max(0, old.length - AUTO_LIMIT))) await table("versions").delete(v.id);
  }

  async function writeChild<K extends ChildTable>(name: K, row: Tables[K], mustExist: boolean) {
    await atomically("rw", async () => {
      if (!(await table("problems").get(row.problemId))) return;
      // An audit is created on first edit, so it is anchored to its statement instead of itself.
      if (name === "audits") {
        if (!(await table("statements").get((row as Tables["audits"]).statementId))) return;
      }
      let next: object = row;
      // Comparisons and audits are created on first edit, so only their anchor has to exist.
      if (mustExist && name !== "audits" && name !== "comparisons") {
        const stored = (await table(name).get(row.id)) as { position?: number; isExperiment?: boolean } | undefined;
        if (!stored) return;
        // Order and the experiment mark are set by their own actions; an open editor must not undo them.
        if (stored.position !== undefined) next = { ...next, position: stored.position };
        if (name === "actionItems") next = { ...next, isExperiment: stored.isExperiment };
      }
      await table(name).put(parse(name, next));
      await touch(row.problemId);
    });
  }

  return {
    addChild: (name, row) => writeChild(name, row, false),
    updateChild: (name, row) => writeChild(name, row, true),
    deleteStatement: (id) =>
      atomically("rw", async () => {
        const found = (await table("statements").get(id)) as Tables["statements"] | undefined;
        if (!found) return;
        await snapshot(found.problemId, "Before deleting a statement", true);
        const actions = (await table("actionItems").where("problemId").equals(found.problemId).toArray()) as Tables["actionItems"][];
        await table("actionItems").bulkPut(actions.map((a) => (a.testsStatementId === id ? { ...a, testsStatementId: undefined } : a)));
        await table("statements").delete(id);
        await table("audits").where("statementId").equals(id).delete();
        const blocks = (await table("solutionBlocks").where("problemId").equals(found.problemId).toArray()) as Tables["solutionBlocks"][];
        await table("solutionBlocks").bulkPut(blocks.map((b) => ({ ...b, dependencyStatementIds: b.dependencyStatementIds.filter((d) => d !== id) })));
        await touch(found.problemId);
      }),
    deleteComponent: (id) =>
      atomically("rw", async () => {
        const found = (await table("components").get(id)) as Tables["components"] | undefined;
        if (!found) return;
        await snapshot(found.problemId, "Before deleting a component", true);
        const queue = [id];
        for (let next = queue.pop(); next; next = queue.pop()) {
          const children = (await table("components").where("parentId").equals(next).toArray()) as Tables["components"][];
          queue.push(...children.map((c) => c.id));
          await table("components").delete(next);
        }
        await touch(found.problemId);
      }),
    deleteChild: (name, id) =>
      atomically("rw", async () => {
        const found = (await table(name).get(id)) as { problemId: string } | undefined;
        if (!found) return;
        await snapshot(found.problemId, name === "actionItems" ? "Before deleting an action" : "Before deleting a solution block", true);
        await table(name).delete(id);
        await touch(found.problemId);
      }),
    reorder: (name, ids) =>
      atomically("rw", async () => {
        for (const [position, id] of ids.entries()) await table(name).update(id, { position });
      }),
    setExperiment: (problemId, actionId) =>
      atomically("rw", async () => {
        const actions = (await table("actionItems").where("problemId").equals(problemId).toArray()) as Tables["actionItems"][];
        await table("actionItems").bulkPut(actions.map((a) => ({ ...a, isExperiment: a.id === actionId })));
        await touch(problemId);
      }),
    patchProblem: (id, patch) =>
      atomically("rw", async () => {
        const stored = (await table("problems").get(id)) as object | undefined;
        if (stored) await table("problems").put(parse("problems", { ...stored, ...patch, id, updatedAt: new Date().toISOString() }));
      }),
    saveVersion: (problemId, label, auto = false) => atomically("rw", () => snapshot(problemId, label, auto)),
    restoreVersion: (versionId) =>
      atomically("rw", async () => {
        const version = (await table("versions").get(versionId)) as Tables["versions"] | undefined;
        if (!version) return;
        const { problemId } = version;
        await snapshot(problemId, "Before restoring", true);
        for (const n of contentNames) if (n !== "problems") await table(n).where("problemId").equals(problemId).delete();
        await put(version.data);
        await touch(problemId);
      }),
    countProblems: async () => await table("problems").count(),
    save: (data) => atomically("rw", () => put(data)),
    deleteProblem: (id) =>
      atomically("rw", async () => {
        for (const name of childTables) await table(name).where("problemId").equals(id).delete();
        await table("problems").delete(id);
      }),
    exportAll: () =>
      atomically("r", async () => {
        const entries = await Promise.all(tableNames.map(async (n) => [n, await table(n).toArray()] as const));
        return Object.fromEntries(entries) as unknown as Snapshot;
      }),
    replaceAll: (data) =>
      atomically("rw", async () => {
        for (const name of tableNames) await table(name).clear();
        await put(data);
      }),
  };
}

let instance: Repository | undefined;
export function getRepository(): Repository {
  instance ??= createRepository(new SolverDb());
  return instance;
}
