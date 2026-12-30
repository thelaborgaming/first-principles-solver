import { z } from "zod";

const id = z.string().min(1).max(64);
const short = z.string().trim().max(200, "Keep this under 200 characters.").default("");
const long = z.string().trim().max(5000, "Keep this under 5,000 characters.").default("");
const required = (what: string, max = 200) =>
  z.string().trim().min(1, `Add ${what}.`).max(max, `Keep this under ${max} characters.`);
// Empty form inputs mean "not set".
const blank = (v: unknown) => (v === "" ? undefined : v);
const date = z.preprocess(blank, z.iso.date("Use a valid date.").optional());
const timestamp = z.iso.datetime();
const level = z.enum(["low", "medium", "high"]);
const score = z.number().int().min(1, "Score from 1 to 5.").max(5, "Score from 1 to 5.").optional();
const position = z.number().int().min(0).default(0);

export const problemSchema = z.object({
  id,
  title: required("a title"),
  description: long,
  category: short,
  status: z.enum(["draft", "in_progress", "complete", "archived"]).default("draft"),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  whyItMatters: long,
  desiredOutcome: long,
  constraintTime: long,
  constraintMoney: long,
  constraintPeople: long,
  constraintLegal: long,
  constraintTechnical: long,
  deadline: date,
  stakeholders: long,
  confidentialityLevel: z.enum(["internal", "confidential", "restricted"]).default("confidential"),
  internalNotes: long,
  successMetrics: long,
  conventionalApproach: long,
  recommendation: long,
  isTemplate: z.boolean().default(false),
  reviewDate: date,
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const statementSchema = z.object({
  id, problemId: id,
  text: required("the statement", 1000),
  type: z.enum(["verified_fact", "assumption", "belief", "unknown"]).default("unknown"),
  source: short,
  confidence: level.default("low"),
  verificationNote: long,
});

export const componentSchema = z.object({
  id, problemId: id,
  parentId: id.optional(),
  position,
  name: required("a name"),
  description: long,
  fundamentalTruth: long,
  rootCause: long,
  dependencies: long,
  contradiction: long,
  missingEvidence: long,
});

export const auditSchema = z.object({
  id, problemId: id, statementId: id,
  whyBelieved: long,
  lawOrConvention: long,
  evidenceFor: long,
  evidenceAgainst: long,
  ifRemoved: long,
  status: z.enum(["validated", "weak", "rejected", "unverified"]).default("unverified"),
  reasoning: long,
});

export const solutionBlockSchema = z.object({
  id, problemId: id, position,
  title: required("a title"),
  reasoning: long,
  dependencyStatementIds: z.array(id).default([]),
});

export const comparisonSchema = z.object({
  id, problemId: id,
  dimension: z.enum(["cost", "speed", "risk", "scalability", "complexity", "reversibility", "client_acceptability"]),
  conventionalScore: score,
  rebuiltScore: score,
  notes: long,
});

export const actionItemSchema = z.object({
  id, problemId: id, position,
  title: required("a title"),
  owner: short,
  effort: level.default("medium"),
  cost: short,
  impact: level.default("medium"),
  dependency: short,
  dueDate: date,
  status: z.enum(["todo", "in_progress", "blocked", "done"]).default("todo"),
  isExperiment: z.boolean().default(false),
  testsStatementId: z.preprocess(blank, id.optional()),
});

export const exportRecordSchema = z.object({
  id, problemId: id,
  format: z.enum(["markdown", "pdf"]),
  version: z.number().int().positive(),
  createdAt: timestamp,
});

const contentShape = {
  problems: z.array(problemSchema),
  statements: z.array(statementSchema),
  components: z.array(componentSchema),
  audits: z.array(auditSchema),
  solutionBlocks: z.array(solutionBlockSchema),
  comparisons: z.array(comparisonSchema),
  actionItems: z.array(actionItemSchema),
};

/** A saved copy of one analysis, for restoring later. */
export const versionSchema = z.object({
  id, problemId: id,
  label: required("a name for this version"),
  auto: z.boolean().default(false),
  createdAt: timestamp,
  data: z.object(contentShape),
});

export const tableSchemas = {
  problems: problemSchema,
  statements: statementSchema,
  components: componentSchema,
  audits: auditSchema,
  solutionBlocks: solutionBlockSchema,
  comparisons: comparisonSchema,
  actionItems: actionItemSchema,
  exportRecords: exportRecordSchema,
  versions: versionSchema,
} as const;

export type Tables = { [K in keyof typeof tableSchemas]: z.output<(typeof tableSchemas)[K]> };
export type TableName = keyof Tables;
export type Snapshot = { [K in TableName]: Tables[K][] };
export const tableNames = Object.keys(tableSchemas) as TableName[];
export const contentNames = Object.keys(contentShape) as (keyof typeof contentShape)[];
export type Content = Pick<Snapshot, keyof typeof contentShape>;
