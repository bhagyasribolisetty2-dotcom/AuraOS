
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  getProgrammingTopics,
} from "../data/programmingRoadmaps";

import type {
  ProgrammingLanguageId,
  ProgrammingProgress,
} from "../types/programming";

function getProgressReference(
  languageId: ProgrammingLanguageId
) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in first.");
  }

  return doc(
    db,
    "users",
    user.uid,
    "programmingProgress",
    languageId
  );
}

function createInitialProgress(
  languageId: ProgrammingLanguageId
): ProgrammingProgress {
  const topics = getProgrammingTopics(languageId);

  return {
    languageId,
    started: false,
    completedTopicIds: [],
    currentTopicId: topics[0]?.id ?? null,
    startedAt: null,
    updatedAt: null,
    completedAt: null,
  };
}

function normalizeProgress(
  languageId: ProgrammingLanguageId,
  data: Partial<ProgrammingProgress>
): ProgrammingProgress {
  const topics = getProgrammingTopics(languageId);

  const completed = new Set(
    Array.isArray(data.completedTopicIds)
      ? data.completedTopicIds
      : []
  );

  const completedTopicIds = topics
    .filter((topic) => completed.has(topic.id))
    .map((topic) => topic.id);

  const currentTopic = topics.find(
    (topic) => !completed.has(topic.id)
  );

  return {
    languageId,
    started: data.started === true,
    completedTopicIds,
    currentTopicId: currentTopic?.id ?? null,
    startedAt: data.startedAt ?? null,
    updatedAt: data.updatedAt ?? null,
    completedAt: data.completedAt ?? null,
  };
}

// LOAD LEARNING PROGRESS

export async function getProgrammingProgress(
  languageId: ProgrammingLanguageId
): Promise<ProgrammingProgress> {
  const reference =
    getProgressReference(languageId);

  const snapshot = await getDoc(reference);

  if (!snapshot.exists()) {
    return createInitialProgress(languageId);
  }

  return normalizeProgress(
    languageId,
    snapshot.data()
  );
}

// START LEARNING JOURNEY

export async function startProgrammingJourney(
  languageId: ProgrammingLanguageId
): Promise<ProgrammingProgress> {
  const reference =
    getProgressReference(languageId);

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(reference);

    const previous = snapshot.exists()
      ? normalizeProgress(
          languageId,
          snapshot.data()
        )
      : createInitialProgress(languageId);

    if (previous.started) {
      return previous;
    }

    const now = new Date().toISOString();

    const progress: ProgrammingProgress = {
      ...previous,
      started: true,
      startedAt: now,
      updatedAt: now,
    };

    transaction.set(reference, {
      ...progress,
      serverUpdatedAt: serverTimestamp(),
    });

    return progress;
  });
}

// COMPLETE CURRENT TOPIC

export async function completeProgrammingTopic(
  languageId: ProgrammingLanguageId,
  topicId: string
): Promise<ProgrammingProgress> {
  const reference =
    getProgressReference(languageId);

  const topics = getProgrammingTopics(languageId);

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(reference);

    if (!snapshot.exists()) {
      throw new Error(
        "Start your learning journey first."
      );
    }

    const previous = normalizeProgress(
      languageId,
      snapshot.data()
    );

    if (!previous.started) {
      throw new Error(
        "Start your learning journey first."
      );
    }

    if (
      previous.completedTopicIds.includes(topicId)
    ) {
      return previous;
    }

    if (previous.currentTopicId !== topicId) {
      throw new Error(
        "Complete the previous concept first."
      );
    }

    const completedTopicIds = [
      ...previous.completedTopicIds,
      topicId,
    ];

    const nextTopic = topics.find(
      (topic) =>
        !completedTopicIds.includes(topic.id)
    );

    const now = new Date().toISOString();

    const progress: ProgrammingProgress = {
      ...previous,
      completedTopicIds,
      currentTopicId: nextTopic?.id ?? null,
      updatedAt: now,
      completedAt: nextTopic ? null : now,
    };

    transaction.set(reference, {
      ...progress,
      serverUpdatedAt: serverTimestamp(),
    });

    return progress;
  });
}

// CALCULATE COMPLETION PERCENTAGE

export function calculateProgrammingProgress(
  progress: ProgrammingProgress
): number {
  const total = getProgrammingTopics(
    progress.languageId
  ).length;

  if (!total) return 0;

  return Math.round(
    (progress.completedTopicIds.length / total) * 100
  );
}
