import type { z } from "zod";
import Dexie from "dexie";
import { tableNames, tableSchemas, type Snapshot, type TableName, type Tables } from "@/lib/validation/schemas";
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

  async function writeChild<K extends ChildTable>(name: K, row: Tables[K], mustExist: boolean) {
    await atomically("rw", async () => {
      if (!(await table("problems").get(row.problemId))) return;
      // An audit is created on first edit, so it is anchored to its statement instead of itself.
      if (name === "audits") {
        if (!(await table("statements").get((row as Tables["audits"]).statementId))) return;
      } else if (mustExist && !(await table(name).get(row.id))) return;
      await table(name).put(parse(name, row));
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
        const queue = [id];
        for (let next = queue.pop(); next; next = queue.pop()) {
          const children = (await table("components").where("parentId").equals(next).toArray()) as Tables["components"][];
          queue.push(...children.map((c) => c.id));
          await table("components").delete(next);
        }
        await touch(found.problemId);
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
