export const statusLabels = { draft: "Draft", in_progress: "In progress", complete: "Complete", archived: "Archived" } as const;
export const priorityLabels = { low: "Low", medium: "Medium", high: "High", critical: "Critical" } as const;
export const confidentialityLabels = { internal: "Internal", confidential: "Confidential", restricted: "Restricted" } as const;
export const typeLabels = { verified_fact: "Verified fact", assumption: "Assumption", belief: "Belief", unknown: "Unknown" } as const;
export const levelLabels = { low: "Low", medium: "Medium", high: "High" } as const;
export const auditLabels = { unverified: "Unverified", validated: "Validated", weak: "Weak", rejected: "Rejected" } as const;
export const actionStatusLabels = { todo: "To do", in_progress: "In progress", blocked: "Blocked", done: "Done" } as const;
/** Scores run 1 (poor) to 5 (good) on every row, so a higher number is always better. */
export const dimensionLabels = {
  cost: ["Cost", "5 means cheapest"], speed: ["Speed", "5 means fastest"], risk: ["Risk", "5 means safest"],
  scalability: ["Scalability", "5 means grows easily"], complexity: ["Complexity", "5 means simplest"],
  reversibility: ["Reversibility", "5 means easy to undo"], client_acceptability: ["Client acceptability", "5 means readily accepted"],
} as const;
export const typeHints = {
  verified_fact: "You can show proof.", assumption: "Probably true, not checked yet.",
  belief: "An opinion or preference.", unknown: "Nobody has found out yet.",
} as const;
