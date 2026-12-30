import type { z } from "zod";
import Dexie from "dexie";
import { tableNames, tableSchemas, type Snapshot, type TableName } from "@/lib/validation/schemas";
import type { Repository } from "./repository";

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

  return {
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
