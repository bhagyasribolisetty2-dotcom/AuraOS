
import type {
  QuestionOccurrence,
  SemanticVerification,
  RepetitionType,
  SimilarityConfidence,
  RepetitionPriority,
  RepeatedQuestionGroup,
} from "../types/repeatedQuestion";

// ========================================
// CONFIGURATION
// ========================================

export const GROUPING_ALGORITHM_VERSION =
  "1.0.0";

const MAX_GROUPING_QUESTIONS = 1000;

// ========================================
// TYPE DEFINITIONS
// ========================================

interface GroupingInput {
  subjectId: string;

  questions: QuestionOccurrence[];

  verifications: SemanticVerification[];
}

interface WorkingGroup {
  questions: QuestionOccurrence[];

  repetitionType: RepetitionType;
}

export interface QuestionGroupingResult {
  groups: RepeatedQuestionGroup[];

  warnings: string[];

  statistics: {
    totalQuestions: number;

    totalGroups: number;

    exactGroups: number;

    semanticGroups: number;

    numericalPatternGroups: number;

    groupedQuestions: number;

    ungroupedQuestions: number;

    groupsRequiringReview: number;
  };

  algorithmVersion: string;
}

// ========================================
// CREATE UNIQUE PAIR KEY
// ========================================

function createPairKey(
  firstId: string,
  secondId: string
): string {
  return JSON.stringify(
    [firstId, secondId].sort()
  );
}

// ========================================
// VALIDATE INPUT QUESTIONS
// ========================================

function validateQuestions(
  input: GroupingInput
): void {
  if (!input.subjectId.trim()) {
    throw new Error(
      "A valid subject is required."
    );
  }

  if (
    input.questions.length >
    MAX_GROUPING_QUESTIONS
  ) {
    throw new Error(
      "The question grouping limit has been exceeded."
    );
  }

  const questionIds =
    new Set<string>();

  for (const question of input.questions) {
    if (
      !question.id ||
      questionIds.has(question.id)
    ) {
      throw new Error(
        "Duplicate or invalid question identifier."
      );
    }

    if (
      question.subjectId !==
      input.subjectId
    ) {
      throw new Error(
        "Questions from different subjects cannot be grouped."
      );
    }

    if (
      !question.questionText.trim() ||
      !question.normalizedText.trim()
    ) {
      throw new Error(
        "A question contains empty text."
      );
    }

    questionIds.add(question.id);
  }
}

// ========================================
// CREATE VERIFICATION LOOKUP
// ========================================

function createVerificationMap(
  questions: QuestionOccurrence[],

  verifications: SemanticVerification[]
): Map<string, SemanticVerification> {
  const validIds = new Set(
    questions.map(
      (question) => question.id
    )
  );

  const verificationMap =
    new Map<string, SemanticVerification>();

  for (const verification of verifications) {
    const firstId =
      verification.firstQuestionId;

    const secondId =
      verification.secondQuestionId;

    if (
      firstId === secondId ||
      !validIds.has(firstId) ||
      !validIds.has(secondId)
    ) {
      throw new Error(
        "A verification references an invalid question."
      );
    }

    const key = createPairKey(
      firstId,
      secondId
    );

    if (verificationMap.has(key)) {
      throw new Error(
        "Duplicate semantic verification detected."
      );
    }

    verificationMap.set(
      key,
      verification
    );
  }

  return verificationMap;
}

// ========================================
// CHECK QUESTION RELATIONSHIP
// ========================================

function getRelationship(
  first: QuestionOccurrence,

  second: QuestionOccurrence,

  verificationMap:
    Map<string, SemanticVerification>
): RepetitionType | null {

  if (
    first.subjectId !==
    second.subjectId
  ) {
    return null;
  }

  // Exact textual matching

  if (
    first.normalizedText ===
    second.normalizedText
  ) {
    return "exact";
  }

  const verification =
    verificationMap.get(
      createPairKey(
        first.id,
        second.id
      )
    );

  if (!verification) {
    return null;
  }

  if (
    !verification.isRepeated ||
    verification.requiresReview ||
    verification.confidence !== "high"
  ) {
    return null;
  }

  if (
    verification.repetitionType ===
      "exact" ||

    verification.repetitionType ===
      "semantic"
  ) {
    return "semantic";
  }

  if (
    verification.repetitionType ===
    "numerical-pattern"
  ) {
    return "numerical-pattern";
  }

  return null;
}

// ========================================
// BUILD INITIAL EXACT GROUPS
// ========================================

function createExactGroups(
  questions: QuestionOccurrence[]
): WorkingGroup[] {
  const groups =
    new Map<string, QuestionOccurrence[]>();

  for (const question of questions) {
    const key = question.normalizedText;

    const existing =
      groups.get(key) || [];

    existing.push(question);

    groups.set(key, existing);
  }

  return [...groups.values()]
    .map((members) => ({
      questions: members,
      repetitionType: "exact" as const,
    }))
    .sort(
      (first, second) =>
        second.questions.length -
        first.questions.length
    );
}

// ========================================
// CHECK WHETHER TWO GROUPS CAN MERGE
// ========================================

function getMergeType(
  firstGroup: WorkingGroup,

  secondGroup: WorkingGroup,

  verificationMap:
    Map<string, SemanticVerification>
): RepetitionType | null {

  const relationships =
    new Set<RepetitionType>();

  for (
    const firstQuestion of firstGroup.questions
  ) {
    for (
      const secondQuestion of secondGroup.questions
    ) {
      const relationship =
        getRelationship(
          firstQuestion,
          secondQuestion,
          verificationMap
        );

      // Complete-link requirement

      if (!relationship) {
        return null;
      }

      relationships.add(
        relationship
      );
    }
  }

  relationships.add(
    firstGroup.repetitionType
  );

  relationships.add(
    secondGroup.repetitionType
  );

  // Do not mix semantic equivalence
  // and numerical-pattern similarity.

  if (
    relationships.has("semantic") &&
    relationships.has("numerical-pattern")
  ) {
    return null;
  }

  if (
    relationships.has("numerical-pattern")
  ) {
    return "numerical-pattern";
  }

  if (relationships.has("semantic")) {
    return "semantic";
  }

  return "exact";
}

// ========================================
// MERGE CONFIRMED QUESTION GROUPS
// ========================================

function mergeConfirmedGroups(
  initialGroups: WorkingGroup[],

  verificationMap:
    Map<string, SemanticVerification>,

  verifications: SemanticVerification[]
): WorkingGroup[] {

  const groups =
    new Map<number, WorkingGroup>();

  const questionGroupIds =
    new Map<string, number>();

  initialGroups.forEach(
    (group, index) => {
      groups.set(index, group);

      for (
        const question of group.questions
      ) {
        questionGroupIds.set(
          question.id,
          index
        );
      }
    }
  );

  const confirmedPairs =
    verifications
      .filter(
        (verification) =>
          verification.isRepeated &&
          !verification.requiresReview &&
          verification.confidence === "high"
      )
      .sort((first, second) => {
        const firstPriority =
          first.repetitionType ===
          "numerical-pattern"
            ? 1
            : 0;

        const secondPriority =
          second.repetitionType ===
          "numerical-pattern"
            ? 1
            : 0;

        return (
          firstPriority -
          secondPriority
        );
      });

  for (const pair of confirmedPairs) {

    const firstId =
      questionGroupIds.get(
        pair.firstQuestionId
      );

    const secondId =
      questionGroupIds.get(
        pair.secondQuestionId
      );

    if (
      firstId === undefined ||
      secondId === undefined ||
      firstId === secondId
    ) {
      continue;
    }

    const firstGroup =
      groups.get(firstId);

    const secondGroup =
      groups.get(secondId);

    if (!firstGroup || !secondGroup) {
      continue;
    }

    const mergeType =
      getMergeType(
        firstGroup,
        secondGroup,
        verificationMap
      );

    if (!mergeType) {
      continue;
    }

    const mergedQuestions = [
      ...firstGroup.questions,
      ...secondGroup.questions,
    ];

    groups.set(firstId, {
      questions: mergedQuestions,

      repetitionType: mergeType,
    });

    groups.delete(secondId);

    for (const question of mergedQuestions) {
      questionGroupIds.set(
        question.id,
        firstId
      );
    }
  }

  return [...groups.values()]
    .filter(
      (group) =>
        group.questions.length > 1
    );
}

// ========================================
// SELECT REPRESENTATIVE QUESTION
// ========================================

function selectRepresentativeQuestion(
  questions: QuestionOccurrence[]
): QuestionOccurrence {

  return [...questions]
    .sort((first, second) => {

      const firstHasMarks =
        Number(first.marks !== null);

      const secondHasMarks =
        Number(second.marks !== null);

      if (
        firstHasMarks !== secondHasMarks
      ) {
        return (
          secondHasMarks -
          firstHasMarks
        );
      }

      if (first.year !== second.year) {
        return second.year - first.year;
      }

      return (
        second.questionText.length -
        first.questionText.length
      );

    })[0];
}

// ========================================
// IDENTIFY COMMON SYLLABUS MAPPING
// ========================================

function getCommonMapping(
  questions: QuestionOccurrence[]
) {

  const first = questions[0];

  const sameModule =
    questions.every(
      (question) =>
        question.moduleId ===
          first.moduleId &&
        question.moduleName ===
          first.moduleName
    );

  const sameTopic =
    sameModule &&
    questions.every(
      (question) =>
        question.topicId ===
          first.topicId &&
        question.topicName ===
          first.topicName
    );

  return {
    moduleId:
      sameModule
        ? first.moduleId
        : null,

    moduleName:
      sameModule
        ? first.moduleName
        : null,

    topicId:
      sameTopic
        ? first.topicId
        : null,

    topicName:
      sameTopic
        ? first.topicName
        : null,

    mappingConflict:
      !sameModule || !sameTopic,
  };
}

// ========================================
// CALCULATE REPETITION PRIORITY
// ========================================

function calculatePriority(
  uniquePaperCount: number
): RepetitionPriority {

  if (uniquePaperCount >= 4) {
    return "high";
  }

  if (uniquePaperCount >= 2) {
    return "medium";
  }

  return "low";
}

// ========================================
// CALCULATE MARKS INFORMATION
// ========================================

function calculateMarks(
  questions: QuestionOccurrence[]
) {

  const knownMarks =
    questions
      .map(
        (question) => question.marks
      )
      .filter(
        (marks): marks is number =>
          typeof marks === "number" &&
          Number.isFinite(marks) &&
          marks >= 0
      );

  if (knownMarks.length === 0) {
    return {
      averageMarks: null,
      highestMarks: null,
      lowestMarks: null,
      totalKnownMarks: 0,
    };
  }

  const totalKnownMarks =
    knownMarks.reduce(
      (total, marks) =>
        total + marks,
      0
    );

  return {
    averageMarks:
      Math.round(
        totalKnownMarks /
          knownMarks.length *
          100
      ) / 100,

    highestMarks:
      Math.max(...knownMarks),

    lowestMarks:
      Math.min(...knownMarks),

    totalKnownMarks,
  };
}

// ========================================
// COUNT UNIQUE EXAMINATIONS
// ========================================

function countUniqueExaminations(
  questions: QuestionOccurrence[]
): number | null {

  if (
    questions.some(
      (question) =>
        !question.examinationSetId
    )
  ) {
    return null;
  }

  return new Set(
    questions.map(
      (question) =>
        JSON.stringify([
          question.paperId,
          question.examinationSetId,
        ])
    )
  ).size;
}

// ========================================
// CHECK FOR MISSING VISUAL CONTEXT
// ========================================

function containsVisualReference(
  text: string
): boolean {

  return /\b(diagram|figure|graph|shown below|shown above|given circuit|following circuit|following table)\b/i
    .test(text);
}

// ========================================
// BUILD FINAL REPEATED QUESTION GROUP
// ========================================

function buildFinalGroup(
  subjectId: string,

  workingGroup: WorkingGroup,

  verificationMap:
    Map<string, SemanticVerification>
): RepeatedQuestionGroup {

  const occurrences =
    [...workingGroup.questions]
      .sort((first, second) => {

        if (first.year !== second.year) {
          return second.year - first.year;
        }

        return first.id.localeCompare(
          second.id
        );
      });

  const representative =
    selectRepresentativeQuestion(
      occurrences
    );

  const uniquePaperCount =
    new Set(
      occurrences.map(
        (question) =>
          question.paperId
      )
    ).size;

  const examinationYears =
    [...new Set(
      occurrences
        .map(
          (question) => question.year
        )
        .filter(
          (year) =>
            Number.isInteger(year) &&
            year > 0
        )
    )].sort(
      (first, second) =>
        first - second
    );

  const mapping =
    getCommonMapping(
      occurrences
    );

  const marks =
    calculateMarks(
      occurrences
    );

  const hasVisualReference =
    occurrences.some(
      (question) =>
        containsVisualReference(
          question.questionText
        )
    );

  let hasConflictingVerification =
    false;

  for (
    let firstIndex = 0;
    firstIndex < occurrences.length;
    firstIndex++
  ) {
    for (
      let secondIndex = firstIndex + 1;
      secondIndex < occurrences.length;
      secondIndex++
    ) {

      const verification =
        verificationMap.get(
          createPairKey(
            occurrences[firstIndex].id,
            occurrences[secondIndex].id
          )
        );

      if (
        verification &&
        (
          !verification.isRepeated ||
          verification.requiresReview
        )
      ) {
        hasConflictingVerification =
          true;
      }
    }
  }

  const requiresReview =
    mapping.mappingConflict ||
    hasVisualReference ||
    hasConflictingVerification;

  const confidence:
    SimilarityConfidence =
      requiresReview
        ? "medium"
        : "high";

  const explanations: string[] = [];

  switch (
    workingGroup.repetitionType
  ) {

    case "exact":
      explanations.push(
        "The questions contain identical normalized text."
      );
      break;

    case "semantic":
      explanations.push(
        "The questions have equivalent examination requirements " +
        "according to confirmed pairwise verification."
      );
      break;

    case "numerical-pattern":
      explanations.push(
        "The questions follow a confirmed similar numerical " +
        "problem-solving pattern."
      );
      break;
  }

  if (mapping.mappingConflict) {
    explanations.push(
      "The syllabus mappings are inconsistent and require review."
    );
  }

  if (hasVisualReference) {
    explanations.push(
      "The questions reference visual material that may need " +
      "manual comparison."
    );
  }

  if (hasConflictingVerification) {
    explanations.push(
      "Some verification results conflict with the textual grouping."
    );
  }

  if (uniquePaperCount === 1) {
    explanations.push(
      "All occurrences are from the same uploaded paper."
    );
  }

  return {
    id: crypto.randomUUID(),

    subjectId,

    representativeQuestion:
      representative.questionText,

    repetitionType:
      workingGroup.repetitionType,

    confidence,

    priority:
      calculatePriority(
        uniquePaperCount
      ),

    occurrences,

    occurrenceCount:
      occurrences.length,

    uniquePaperCount,

    uniqueExaminationCount:
      countUniqueExaminations(
        occurrences
      ),

    examinationYears,

    averageMarks:
      marks.averageMarks,

    highestMarks:
      marks.highestMarks,

    lowestMarks:
      marks.lowestMarks,

    totalKnownMarks:
      marks.totalKnownMarks,

    moduleId:
      mapping.moduleId,

    moduleName:
      mapping.moduleName,

    topicId:
      mapping.topicId,

    topicName:
      mapping.topicName,

    requiresReview,

    explanation:
      explanations.join(" "),
  };
}

// ========================================
// SORT FINAL QUESTION GROUPS
// ========================================

function sortGroups(
  groups: RepeatedQuestionGroup[]
): RepeatedQuestionGroup[] {

  const priorityValues = {
    high: 3,
    medium: 2,
    low: 1,
  };

  return groups.sort(
    (first, second) => {

      // Confirmed groups appear first.

      if (
        first.requiresReview !==
        second.requiresReview
      ) {
        return (
          Number(first.requiresReview) -
          Number(second.requiresReview)
        );
      }

      const priorityDifference =
        priorityValues[second.priority] -
        priorityValues[first.priority];

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      if (
        first.uniquePaperCount !==
        second.uniquePaperCount
      ) {
        return (
          second.uniquePaperCount -
          first.uniquePaperCount
        );
      }

      if (
        first.occurrenceCount !==
        second.occurrenceCount
      ) {
        return (
          second.occurrenceCount -
          first.occurrenceCount
        );
      }

      return (
        (second.averageMarks ?? 0) -
        (first.averageMarks ?? 0)
      );
    }
  );
}

// ========================================
// MAIN QUESTION GROUPING ENGINE
// ========================================

export function groupRepeatedQuestions(
  input: GroupingInput
): QuestionGroupingResult {

  validateQuestions(input);

  const {
    subjectId,
    questions,
    verifications,
  } = input;

  const warnings: string[] = [];

  const verificationMap =
    createVerificationMap(
      questions,
      verifications
    );

  // STEP 1: EXACT TEXTUAL GROUPING

  const exactGroups =
    createExactGroups(
      questions
    );

  // STEP 2: CONSERVATIVE GRAPH MERGING

  const mergedGroups =
    mergeConfirmedGroups(
      exactGroups,
      verificationMap,
      verifications
    );

  // STEP 3: BUILD FINAL GROUP OBJECTS

  const groups =
    sortGroups(
      mergedGroups.map(
        (group) =>
          buildFinalGroup(
            subjectId,
            group,
            verificationMap
          )
      )
    );

  // STEP 4: CALCULATE STATISTICS

  const groupedQuestionIds =
    new Set<string>();

  for (const group of groups) {
    for (
      const occurrence of group.occurrences
    ) {
      groupedQuestionIds.add(
        occurrence.id
      );
    }
  }

  const exactGroupCount =
    groups.filter(
      (group) =>
        group.repetitionType ===
        "exact"
    ).length;

  const semanticGroupCount =
    groups.filter(
      (group) =>
        group.repetitionType ===
        "semantic"
    ).length;

  const numericalPatternGroupCount =
    groups.filter(
      (group) =>
        group.repetitionType ===
        "numerical-pattern"
    ).length;

  const groupsRequiringReview =
    groups.filter(
      (group) =>
        group.requiresReview
    ).length;

  if (groupsRequiringReview > 0) {
    warnings.push(
      `${groupsRequiringReview} repeated question group(s) ` +
      "require manual review."
    );
  }

  if (
    groups.some(
      (group) =>
        group.uniqueExaminationCount === null
    )
  ) {
    warnings.push(
      "Individual examination sets could not be identified " +
      "for some uploaded papers."
    );
  }

  if (
    groups.some(
      (group) =>
        group.uniquePaperCount === 1
    )
  ) {
    warnings.push(
      "Some groups contain repetitions within a single uploaded " +
      "paper rather than across different papers."
    );
  }

  warnings.push(
    "Unverified semantic relationships are not automatically merged."
  );

  return {
    groups,

    warnings,

    statistics: {
      totalQuestions:
        questions.length,

      totalGroups:
        groups.length,

      exactGroups:
        exactGroupCount,

      semanticGroups:
        semanticGroupCount,

      numericalPatternGroups:
        numericalPatternGroupCount,

      groupedQuestions:
        groupedQuestionIds.size,

      ungroupedQuestions:
        questions.length -
        groupedQuestionIds.size,

      groupsRequiringReview,
    },

    algorithmVersion:
      GROUPING_ALGORITHM_VERSION,
  };
}
