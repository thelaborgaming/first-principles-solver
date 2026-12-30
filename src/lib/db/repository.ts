import type { Snapshot } from "@/lib/validation/schemas";

/** All data access goes through this, so a server database can replace the browser one later. */
export interface Repository {
  countProblems(): Promise<number>;
  /** Insert or update by id. */
  save(data: Partial<Snapshot>): Promise<void>;
  deleteProblem(id: string): Promise<void>;
  exportAll(): Promise<Snapshot>;
  replaceAll(data: Snapshot): Promise<void>;
}
