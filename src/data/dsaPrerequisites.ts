
import type {
  DSAProblem,
} from "../types/dsa";

import type {
  ProblemPrerequisite,
} from "../types/adaptiveDSA";

export const dsaProblemPrerequisites:
  Record<string, ProblemPrerequisite> = {

  // ARRAYS AND HASHING

  "1": {
    problemId: "1",
    requiredTopicIds: ["arrays", "hashing"],
    requiredConceptIds: [],
  },

  "217": {
    problemId: "217",
    requiredTopicIds: ["arrays", "hashing"],
    requiredConceptIds: [],
  },

  "283": {
    problemId: "283",
    requiredTopicIds: ["arrays", "two-pointers"],
    requiredConceptIds: [],
  },

  "88": {
    problemId: "88",
    requiredTopicIds: [
      "arrays",
      "sorting",
      "two-pointers",
    ],
    requiredConceptIds: [],
  },

  // STRINGS AND SLIDING WINDOW

  "3": {
    problemId: "3",
    requiredTopicIds: [
      "strings",
      "hashing",
      "sliding-window",
    ],
    requiredConceptIds: [],
  },

  // ARRAY ALGORITHMS

  "53": {
    problemId: "53",
    requiredTopicIds: [
      "arrays",
      "dynamic-programming",
    ],
    requiredConceptIds: [],
  },

  "238": {
    problemId: "238",
    requiredTopicIds: ["arrays", "prefix-sum"],
    requiredConceptIds: [],
  },

  // ADVANCED ARRAY QUESTIONS

  "42": {
    problemId: "42",
    requiredTopicIds: [
      "arrays",
      "two-pointers",
    ],
    requiredConceptIds: [],
  },

  "41": {
    problemId: "41",
    requiredTopicIds: ["arrays", "hashing"],
    requiredConceptIds: [],
  },

  "4": {
    problemId: "4",
    requiredTopicIds: ["arrays", "searching"],
    requiredConceptIds: [],
  },

  "84": {
    problemId: "84",
    requiredTopicIds: ["arrays", "stacks"],
    requiredConceptIds: [],
  },

};

// GET PREREQUISITES FOR ANY QUESTION

export function getProblemPrerequisite(
  problem: DSAProblem
): ProblemPrerequisite {

  const configured =
    dsaProblemPrerequisites[problem.id];

  if (configured) {
    return configured;
  }

  // Conservative fallback:
  // Require completion of every associated topic.

  return {
    problemId: problem.id,
    requiredTopicIds: [...problem.topicIds],
    requiredConceptIds: [],
  };
}
