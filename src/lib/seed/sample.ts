import type { Snapshot } from "@/lib/validation/schemas";

const P = "sample-client-a";
const at = "2026-12-01T09:00:00.000Z";
const text = {
  description: "", constraintTime: "", constraintMoney: "", constraintPeople: "", constraintLegal: "",
  constraintTechnical: "", internalNotes: "",
};
type S = Snapshot["statements"][number];
const st = (n: number, type: S["type"], body: string, source: string, confidence: S["confidence"], note = ""): S =>
  ({ id: `sample-s${n}`, problemId: P, type, text: body, source, confidence, verificationNote: note });
type C = Snapshot["components"][number];
const co = (n: number, name: string, fundamentalTruth: string, rootCause: string, parentId?: string): C => ({
  id: `sample-c${n}`, problemId: P, position: n, name, fundamentalTruth, rootCause, parentId,
  description: "", dependencies: "", contradiction: "", missingEvidence: "",
});

/** Fictional illustration only. No real client, product or market figure. */
export const sampleData: Snapshot = {
  problems: [{
    ...text,
    id: P,
    title: "Client A: retirement income gap",
    description: "A couple aged 58 and 56 want to stop full-time work at 63. Projected monthly income is S$4,200 against desired spending of S$6,000.",
    category: "Retirement planning",
    status: "in_progress",
    priority: "high",
    whyItMatters: "A plan that runs short late in retirement is very hard to repair.",
    desiredOutcome: "Essential spending covered for life, with a clear choice about the rest.",
    constraintTime: "About five years before full-time work ends.",
    constraintMoney: "Can add up to S$1,500 a month until then (fictional figure).",
    deadline: "2027-03-31",
    stakeholders: "Client A, partner, adviser",
    confidentialityLevel: "confidential",
    conventionalApproach: "Recommend a higher-return product to close the gap.",
    recommendation: "",
    isTemplate: false,
    successMetrics: "Essential spending fully covered by dependable income. Plan still works if work stops a year early.",
    reviewDate: "2027-06-30",
    createdAt: at,
    updatedAt: at,
  }],
  statements: [
    st(1, "verified_fact", "Desired spending in retirement is S$6,000 a month.", "Client fact-find, both partners", "high"),
    st(2, "verified_fact", "Projected retirement income is S$4,200 a month.", "Adviser projection (fictional)", "medium", "Depends on the projection inputs."),
    st(3, "verified_fact", "Both want full-time work to end when the older partner is 63.", "Client meeting notes", "high"),
    st(4, "assumption", "All S$6,000 of spending is essential.", "Client estimate", "low", "No spending breakdown yet."),
    st(5, "belief", "The gap must be closed by buying a higher-return product.", "Common industry convention", "low"),
    st(6, "assumption", "Neither partner will earn anything after 63.", "Implied in the current plan", "low"),
    st(7, "assumption", "Living costs will rise slowly enough to ignore.", "", "low"),
    st(8, "unknown", "How much either partner would accept part-time work.", "", "low"),
  ],
  components: [
    co(1, "Spending need", "Only essential spending has to be dependable.", "Essential and optional spending have never been separated."),
    co(2, "Essential spending", "These costs continue whatever markets do.", "No twelve-month record of actual spending.", "sample-c1"),
    co(3, "Income sources", "Income can come from assets, payouts or work.", "The plan counts assets and payouts only."),
  ],
  audits: [
    {
      id: "sample-a5", problemId: P, statementId: "sample-s5",
      whyBelieved: "Most proposals start from the return needed.",
      lawOrConvention: "A convention.",
      evidenceFor: "A higher return would narrow the gap if it arrived.",
      evidenceAgainst: "Higher expected return brings a wider range of outcomes. Spending and timing can also change.",
      ifRemoved: "Spending, work and timing become levers.",
      status: "rejected",
      reasoning: "Nothing requires the gap to be closed by return alone.",
    },
    {
      id: "sample-a4", problemId: P, statementId: "sample-s4",
      whyBelieved: "It is the figure the couple first gave.",
      lawOrConvention: "Untested estimate.",
      evidenceFor: "",
      evidenceAgainst: "The figure includes travel and gifts.",
      ifRemoved: "The dependable income needed may be much lower.",
      status: "unverified",
      reasoning: "Needs a spending record.",
    },
  ],
  solutionBlocks: [{
    id: "sample-b1", problemId: P, position: 0,
    title: "Measure the gap before choosing how to fill it",
    reasoning: "Confirmed figures show a S$1,800 monthly difference. How much of it is essential is not yet known.",
    dependencyStatementIds: ["sample-s1", "sample-s2", "sample-s3"],
  }],
  comparisons: [],
  actionItems: [
    { id: "sample-t1", problemId: P, position: 0, title: "Record three months of spending, marked essential or optional", owner: "Client A", effort: "low", cost: "S$0", impact: "high", dependency: "", dueDate: "2027-04-30", status: "todo", isExperiment: true },
    { id: "sample-t2", problemId: P, position: 1, title: "Re-run the projection with three spending levels", owner: "Adviser", effort: "medium", cost: "S$0", impact: "high", dependency: "Spending record", dueDate: "2027-05-15", status: "todo", isExperiment: false },
    { id: "sample-t3", problemId: P, position: 2, title: "Discuss part-time work after 63", owner: "Adviser", effort: "low", cost: "S$0", impact: "medium", dependency: "", dueDate: "2027-05-31", status: "todo", isExperiment: false },
  ],
  exportRecords: [],
  versions: [],
};
