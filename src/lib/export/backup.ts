import { z } from "zod";
import { tableNames, tableSchemas, type Snapshot } from "@/lib/validation/schemas";

const APP = "first-principles-solver";
const MAX_BYTES = 50 * 1024 * 1024;

// Backups made before version history existed have no "versions" list.
const shape = Object.fromEntries(tableNames.map((n) => {
  const rows = z.array(tableSchemas[n] as z.ZodType);
  return [n, n === "versions" ? rows.default([]) : rows];
}));
const backupSchema = z.object({ app: z.literal(APP), formatVersion: z.literal(1), data: z.object(shape) });

export function toBackup(data: Snapshot): string {
  return JSON.stringify({ app: APP, formatVersion: 1, data }, null, 2);
}

/** Throws a readable error if the file is not a complete, consistent backup. */
export function parseBackup(text: string): Snapshot {
  if (text.length > MAX_BYTES) throw new Error("That file is larger than 50\u00a0MB, so it is not a backup from this app.");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("That file is not readable JSON. Choose a backup downloaded from this app.");
  }
  const result = backupSchema.safeParse(json);
  if (!result.success) throw new Error("That file is not a valid backup from this app. Nothing was changed.");
  const data = result.data.data as unknown as Snapshot;
  const problems = new Set(data.problems.map((p) => p.id));
  for (const name of tableNames) {
    if (name === "problems") continue;
    const orphan = (data[name] as { problemId: string }[]).some((row) => !problems.has(row.problemId));
    if (orphan) throw new Error("That backup has records without an analysis. Nothing was changed.");
  }
  return data;
}
