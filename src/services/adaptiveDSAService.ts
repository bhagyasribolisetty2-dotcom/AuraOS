
import {
  dsaModules,
  getDSAConcepts,
  getDSATopics,
} from "../data/dsaRoadmap";

import {
  dsaProblems,
} from "../data/dsaProblems";

import {
  getProblemPrerequisite,
} from "../data/dsaPrerequisites";

import type {
  DSAProgress,
  DSADifficulty,
  DSALevel,
  DSAProblem,
  DSAProblemProgress,
} from "../types/dsa";

import type {
  StudentDSAReadiness,
  EligibleDSAProblem,
  AdaptiveQuestionPurpose,
} from "../types/adaptiveDSA";

// =====================================
// DIFFICULTY READINESS
// =====================================

export function getAllowedDifficulties(
  level: DSALevel
): DSADifficulty[] {

  switch (level) {

    case "foundation":
      return ["easy"];

    case "beginner":
      return ["easy", "medium"];

    case "intermediate":
      return ["easy", "medium"];

    case "advanced":
      return ["easy", "medium", "hard"];

    case "professional":
      return ["easy", "medium", "hard"];

    default:
      return ["easy"];
  }
}

// =====================================
// PREFERRED DAILY DIFFICULTIES
// =====================================

export function getPreferredDifficulties(
  level: DSALevel
): DSADifficulty[] {

  switch (level) {

    case "foundation":
      return ["easy", "easy", "easy"];

    case "beginner":
      return ["easy", "easy", "medium"];

    case "intermediate":
      return ["easy", "medium", "medium"];

    case "advanced":
      return ["easy", "medium", "hard"];

    case "professional":
      return ["medium", "medium", "hard"];

    default:
      return ["easy", "easy", "easy"];
  }
}

// =====================================
// ANALYZE STUDENT LEARNING PROGRESS
// =====================================

export function analyzeStudentReadiness(
  progress: DSAProgress
): StudentDSAReadiness {

  const allConcepts = getDSAConcepts();

  const allTopics = getDSATopics();

  const validConceptIds = new Set(
    allConcepts.map((concept) => concept.id)
  );

  const completedConceptIds = [
    ...new Set(
      progress.completedConceptIds.filter(
        (id) => validConceptIds.has(id)
      )
    ),
  ];

  const completedSet = new Set(
    completedConceptIds
  );

  // IDENTIFY FULLY COMPLETED TOPICS

  const completedTopicIds = allTopics

    .filter(
      (topic) =>
        topic.concepts.length > 0 &&
        topic.concepts.every(
          (concept) =>
            completedSet.has(concept.id)
        )
    )

    .map((topic) => topic.id);

  // IDENTIFY CURRENT LEARNING POSITION

  const firstIncompleteConcept =
    allConcepts.find(
      (concept) =>
        !completedSet.has(concept.id)
    );

  const currentConceptId =
    firstIncompleteConcept?.id ?? null;

  let currentTopicId: string | null = null;

  let currentLevel: DSALevel =
    firstIncompleteConcept
      ? "foundation"
      : "professional";

  for (const module of dsaModules) {

    for (const topic of module.topics) {

      const containsCurrentConcept =
        topic.concepts.some(
          (concept) =>
            concept.id === currentConceptId
        );

      if (containsCurrentConcept) {

        currentTopicId = topic.id;

        currentLevel = module.level;
      }
    }
  }

  const totalConceptCount =
    allConcepts.length;

  const completedConceptCount =
    completedConceptIds.length;

  const progressPercentage =
    totalConceptCount > 0
      ? Math.floor(
          completedConceptCount /
          totalConceptCount *
          100
        )
      : 0;

  return {

    started: progress.started,

    currentConceptId,

    currentTopicId,

    currentLevel,

    completedConceptIds,

    completedTopicIds,

    completedConceptCount,

    totalConceptCount,

    progressPercentage,

    allowedDifficulties:
      getAllowedDifficulties(currentLevel),
  };
}

// =====================================
// CHECK INDIVIDUAL PROBLEM ELIGIBILITY
// =====================================

export function isProblemEligible(
  problem: DSAProblem,
  readiness: StudentDSAReadiness
): boolean {

  if (!readiness.started) {
    return false;
  }

  // DIFFICULTY MUST BE ALLOWED

  if (
    !readiness.allowedDifficulties.includes(
      problem.difficulty
    )
  ) {
    return false;
  }

  const prerequisites =
    getProblemPrerequisite(problem);

  // QUESTIONS WITHOUT LEARNING REQUIREMENTS
  // MUST BE REVIEWED BEFORE ASSIGNMENT

  if (
    prerequisites.requiredTopicIds.length === 0 &&
    prerequisites.requiredConceptIds.length === 0
  ) {
    return false;
  }

  // CHECK REQUIRED TOPICS

  const topicsReady =
    prerequisites.requiredTopicIds.every(
      (topicId) =>
        readiness.completedTopicIds.includes(
          topicId
        )
    );

  // CHECK REQUIRED CONCEPTS

  const conceptsReady =
    prerequisites.requiredConceptIds.every(
      (conceptId) =>
        readiness.completedConceptIds.includes(
          conceptId
        )
    );

  return topicsReady && conceptsReady;
}

// =====================================
// IDENTIFY QUESTION PURPOSE
// =====================================

function getQuestionPurpose(
  problem: DSAProblem,
  readiness: StudentDSAReadiness,
  savedProgress?: DSAProblemProgress
): AdaptiveQuestionPurpose {

  if (savedProgress?.revisionRequired) {
    return "revision";
  }

  if (
    readiness.currentTopicId &&
    problem.topicIds.includes(
      readiness.currentTopicId
    )
  ) {
    return "current-learning";
  }

  if (savedProgress?.solved) {
    return "revision";
  }

  if (problem.difficulty === "hard") {
    return "skill-improvement";
  }

  return "previous-learning";
}

// =====================================
// CALCULATE QUESTION PRIORITY
// =====================================

function getQuestionPriority(
  problem: DSAProblem,
  readiness: StudentDSAReadiness,
  savedProgress?: DSAProblemProgress
): number {

  let priority = 0;

  // PREFER UNSOLVED QUESTIONS

  if (!savedProgress?.solved) {
    priority += 100;
  }

  // PREFER QUESTIONS MARKED FOR REVISION

  if (savedProgress?.revisionRequired) {
    priority += 120;
  }

  // PREFER CURRENT LEARNING TOPIC

  if (
    readiness.currentTopicId &&
    problem.topicIds.includes(
      readiness.currentTopicId
    )
  ) {
    priority += 60;
  }

  // PREFER RECENTLY COMPLETED TOPICS

  for (const topicId of problem.topicIds) {

    const position =
      readiness.completedTopicIds.indexOf(
        topicId
      );

    if (position >= 0) {

      priority += Math.min(
        position + 1,
        30
      );
    }
  }

  return priority;
}

// =====================================
// GET ALL ELIGIBLE QUESTIONS
// =====================================

export function getEligibleDSAProblems(
  readiness: StudentDSAReadiness,
  progress: Record<string, DSAProblemProgress>
): EligibleDSAProblem[] {

  return dsaProblems

    .filter(
      (problem) =>
        isProblemEligible(
          problem,
          readiness
        )
    )

    .map((problem) => {

      const savedProgress =
        progress[problem.id];

      return {

        problem,

        purpose: getQuestionPurpose(
          problem,
          readiness,
          savedProgress
        ),

        solved:
          savedProgress?.solved ?? false,

        revisionRequired:
          savedProgress?.revisionRequired ??
          false,

        priority: getQuestionPriority(
          problem,
          readiness,
          savedProgress
        ),
      };
    })

    .sort(
      (first, second) =>
        second.priority -
        first.priority
    );
}

export function selectAdaptiveQuestions(
  readiness: StudentDSAReadiness,
  progress: Record<string, DSAProblemProgress>,
  limit = 3
): EligibleDSAProblem[] {

  const eligible = getEligibleDSAProblems(
    readiness,
    progress
  );

  const preferred = getPreferredDifficulties(
    readiness.currentLevel
  );

  const selected: EligibleDSAProblem[] = [];
  const selectedIds = new Set<string>();

  for (const difficulty of preferred) {

    if (selected.length >= limit) break;

    const available = eligible.filter(
      (item) =>
        !selectedIds.has(item.problem.id) &&
        item.problem.difficulty === difficulty
    );

    const question = available[0];

    if (question) {

      selected.push(question);
      selectedIds.add(question.problem.id);
    }
  }

  // Fill remaining slots using eligible
  // questions only.

  for (const question of eligible) {

    if (selected.length >= limit) break;

    if (selectedIds.has(question.problem.id)) {
      continue;
    }

    selected.push(question);
    selectedIds.add(question.problem.id);
  }

  return selected;
}
