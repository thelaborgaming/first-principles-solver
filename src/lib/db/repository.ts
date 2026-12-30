import type { Snapshot, TableName, Tables } from "@/lib/validation/schemas";

/** All data access goes through this, so a server database can replace the browser one later. */
export type ChildTable = Exclude<TableName, "problems">;

export interface Repository {
  countProblems(): Promise<number>;
  /** Insert or update by id. */
  save(data: Partial<Snapshot>): Promise<void>;
  /** Add one record to an analysis and mark the analysis as updated. */
  addChild<K extends ChildTable>(table: K, row: Tables[K]): Promise<void>;
  /** Save an edit. Does nothing if the record it belongs to has been deleted. */
  updateChild<K extends ChildTable>(table: K, row: Tables[K]): Promise<void>;
  /** Also removes the statement's audit and any solution link to it. */
  deleteStatement(id: string): Promise<void>;
  /** Also removes everything nested under the component. */
  deleteComponent(id: string): Promise<void>;
  deleteProblem(id: string): Promise<void>;
  exportAll(): Promise<Snapshot>;
  replaceAll(data: Snapshot): Promise<void>;
}
