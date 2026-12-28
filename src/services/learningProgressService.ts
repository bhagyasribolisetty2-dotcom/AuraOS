
import {
  doc,
  collection,
  getDoc,
  setDoc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

export interface LearningProgressKey {
  subjectId: string;
  moduleId: string;
  topicId: string;
  generatedAt: string;
}

export interface FlashcardProgress {
  mastered: number[];
  totalCards: number;
  percentage: number;
}

export interface QuizAttempt {
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracy: number;
}

export interface QuizStatistics {
  totalAttempts: number;
  highestScore: number;
  latestScore: number;
  averageScore: number;
  totalAccuracy: number;
}

// AUTHENTICATED USER

function getUserId(): string {
  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "Please sign in to access learning progress."
    );
  }

  return user.uid;
}

// UNIQUE TOPIC IDENTIFIER

function getProgressId(
  key: LearningProgressKey
): string {
  return encodeURIComponent(
    JSON.stringify([
      key.subjectId,
      key.moduleId,
      key.topicId,
      key.generatedAt,
    ])
  );
}

// FLASHCARD DOCUMENT

function getFlashcardReference(
  key: LearningProgressKey
) {
  return doc(
    db,
    "users",
    getUserId(),
    "flashcardProgress",
    getProgressId(key)
  );
}

// LOAD FLASHCARD PROGRESS

export async function getFlashcardProgress(
  key: LearningProgressKey
): Promise<FlashcardProgress | null> {
  const reference = getFlashcardReference(key);

  const snapshot = await getDoc(reference);

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  if (
    !Array.isArray(data.mastered) ||
    !Number.isInteger(data.totalCards) ||
    data.totalCards <= 0
  ) {
    return null;
  }

  const totalCards: number = data.totalCards;

  const mastered = [
    ...new Set<number>(
      data.mastered.filter(
        (value: unknown) =>
          typeof value === "number" &&
          Number.isInteger(value) &&
          value >= 0 &&
          value < totalCards
      )
    ),
  ];

  return {
    mastered,
    totalCards,
    percentage: Math.round(
      (mastered.length / totalCards) * 100
    ),
  };
}

// SAVE FLASHCARD PROGRESS

export async function saveFlashcardProgress(
  key: LearningProgressKey,
  mastered: number[],
  totalCards: number
): Promise<void> {
  if (
    !Number.isInteger(totalCards) ||
    totalCards <= 0
  ) {
    throw new Error("Invalid flashcard count.");
  }

  const validMastered = [
    ...new Set(
      mastered.filter(
        (index) =>
          Number.isInteger(index) &&
          index >= 0 &&
          index < totalCards
      )
    ),
  ];

  const percentage = Math.round(
    (validMastered.length / totalCards) * 100
  );

  await setDoc(
    getFlashcardReference(key),
    {
      ...key,
      mastered: validMastered,
      totalCards,
      percentage,
      updatedAt: serverTimestamp(),
    }
  );
}

// RESET FLASHCARD MASTERY

export async function resetFlashcardProgress(
  key: LearningProgressKey,
  totalCards: number
): Promise<void> {
  await saveFlashcardProgress(
    key,
    [],
    totalCards
  );
}

// QUIZ STATISTICS DOCUMENT

function getQuizStatisticsReference(
  key: LearningProgressKey
) {
  return doc(
    db,
    "users",
    getUserId(),
    "quizStatistics",
    getProgressId(key)
  );
}

// LOAD QUIZ STATISTICS

export async function getQuizStatistics(
  key: LearningProgressKey
): Promise<QuizStatistics | null> {
  const snapshot = await getDoc(
    getQuizStatisticsReference(key)
  );

  if (!snapshot.exists()) {
    return null;
  }

  return snapshot.data() as QuizStatistics;
}

// SAVE COMPLETED QUIZ ATTEMPT

export async function saveQuizAttempt(
  key: LearningProgressKey,
  attempt: QuizAttempt,
  attemptId: string
): Promise<void> {
  const {
    score,
    totalQuestions,
    correctAnswers,
    incorrectAnswers,
  } = attempt;

  if (
    !Number.isInteger(totalQuestions) ||
    totalQuestions <= 0 ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > totalQuestions ||
    correctAnswers !== score ||
    incorrectAnswers !== totalQuestions - score
  ) {
    throw new Error("Invalid quiz result.");
  }

  const accuracy = Math.round(
    (score / totalQuestions) * 100
  );

  const uid = getUserId();

  const statisticsReference =
    getQuizStatisticsReference(key);

  const attemptsCollection = collection(
    db,
    "users",
    uid,
    "quizAttempts"
  );

  const attemptReference = doc(
    attemptsCollection,
    attemptId
  );

  await runTransaction(
    db,
    async (transaction) => {
      const existingAttempt =
        await transaction.get(attemptReference);

      // Prevent duplicate attempt records.

      if (existingAttempt.exists()) {
        return;
      }

      const previousSnapshot =
        await transaction.get(
          statisticsReference
        );

      const previous = previousSnapshot.exists()
        ? previousSnapshot.data()
        : {};

      const totalAttempts =
        (previous.totalAttempts || 0) + 1;

      const totalAccuracy =
        (previous.totalAccuracy || 0) +
        accuracy;

      const highestScore = Math.max(
        previous.highestScore || 0,
        accuracy
      );

      const averageScore = Math.round(
        totalAccuracy / totalAttempts
      );

      transaction.set(attemptReference, {
        ...key,
        score,
        totalQuestions,
        correctAnswers,
        incorrectAnswers,
        accuracy,
        completedAt: serverTimestamp(),
      });

      transaction.set(statisticsReference, {
        ...key,
        totalAttempts,
        totalAccuracy,
        highestScore,
        latestScore: accuracy,
        averageScore,
        updatedAt: serverTimestamp(),
      });
    }
  );
}
