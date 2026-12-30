/**
 * Plain-language help for people new to first-principles thinking.
 * One everyday example (getting to a new job) runs through every step.
 */
export const stepOrder = ["framing", "facts", "decompose", "audit", "rebuild", "compare", "plan", "export"] as const;
export type GuidedStep = (typeof stepOrder)[number];

export const stepNames: Record<GuidedStep, string> = {
  framing: "Problem", facts: "Facts", decompose: "Break down", audit: "Test", rebuild: "Solution", compare: "Compare", plan: "Plan", export: "Export",
};

type Guide = { task: string; why: string; example: string[]; done: string; optional?: boolean };

export const guides: Record<GuidedStep, Guide> = {
  framing: {
    task: "Write down the problem and what a good result looks like. A title is enough to start.",
    why: "If you name a solution too early, you stop looking for others.",
    example: ["Weak: “I need to buy a car.” That is already a solution.", "Better: “I need to get to my new job by 9am without spending too much.”"],
    done: "Someone else could read it and know what you are trying to achieve.",
  },
  facts: {
    task: "List what you think you know, one claim per line, and say what kind of claim each one is.",
    why: "Most plans go wrong because a guess is treated as a fact.",
    example: [
      "Verified fact (you can show proof): “The office is 12 km away.” Source: map.",
      "Assumption (likely, not checked): “Public transport takes over an hour.”",
      "Belief (opinion or preference): “Adults should own a car.”",
      "Unknown (nobody has found out): “Whether I can work from home on Fridays.”",
    ],
    done: "Every claim you are relying on is listed, and you have not dressed up guesses as facts.",
  },
  decompose: {
    task: "Split the problem into its smaller parts. Under each, write what must be true however you solve it.",
    why: "Small parts are easier to check and solve than one big problem.",
    example: ["Part: Travel time. Must be true: I arrive by 9am.", "Part: Cost. Must be true: I can pay it every month.", "Part: Reliability. Must be true: one breakdown does not make me miss work."],
    done: "Each part is something you could check or change on its own.",
  },
  audit: {
    task: "Challenge each assumption and belief, then give a verdict with a reason.",
    why: "This is where old habits get separated from real limits.",
    example: [
      "Claim: “Public transport takes over an hour.”",
      "Proof it is wrong: a timed trip at 8am takes 40 minutes.",
      "Verdict: Rejected. Other verdicts: Validated (holds up), Weak (little support), Unverified (not tested yet).",
    ],
    done: "The claims that matter most have a verdict and a reason.",
  },
  rebuild: {
    task: "Build your answer in small blocks. Tick the claims each block depends on.",
    why: "If a block depends on something unproven, you will see the warning before you act.",
    example: ["Block: “Take the train and walk the last stretch.”", "Depends on: “The office is 12 km away” and your timed 40-minute trip."],
    done: "Every block says why it works and what it depends on.",
  },
  compare: {
    task: "Score your answer against what people usually do, from 1 (poor) to 5 (good).",
    why: "A new answer is only worth it if it beats the usual one where it matters.",
    example: ["Usual: buy a car. Cost 2.", "Yours: take the train. Cost 4."],
    done: "You can say which you would choose, and what you give up.",
    optional: true,
  },
  plan: {
    task: "List what to do next, most important first. Mark one quick, cheap test of your riskiest guess.",
    why: "A small test now can save an expensive mistake later.",
    example: ["Test: ride the train at 8am for one week before deciding about a car.", "Success: on time on at least 4 of 5 days."],
    done: "Each action has an owner and a date, and you know how you will judge success.",
  },
  export: {
    task: "Choose a summary or the full analysis, then save it as PDF or Markdown.",
    why: "Client-ready copies leave out your private notes and sources.",
    example: ["Executive summary: for a short client discussion.", "Full analysis, internal: your own record of the reasoning."],
    done: "You have read the preview and are happy for its reader to see every line.",
  },
};
