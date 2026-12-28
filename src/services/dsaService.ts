
import {
  doc,
  getDoc,
  getDocs,
  collection,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  getDSAConcepts,
} from "../data/dsaRoadmap";

import type {
  DSAProgress,
  DSAProblemProgress,
} from "../types/dsa";

// FIREBASE REFERENCE

function getProgressReference() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in first.");
  }

  return doc(
    db,
    "users",
    user.uid,
    "dsaProgress",
    "roadmap"
  );
}

// INITIAL PROGRESS

function createInitialProgress(): DSAProgress {
  const concepts = getDSAConcepts();

  return {
    started: false,
    completedConceptIds: [],
    currentConceptId: concepts[0]?.id ?? null,
    startedAt: null,
    updatedAt: null,
    completedAt: null,
  };
}

// NORMALIZE SAVED PROGRESS

function normalizeProgress(
  data: Partial<DSAProgress>
): DSAProgress {

  const concepts = getDSAConcepts();

  const completed = new Set(
    Array.isArray(data.completedConceptIds)
      ? data.completedConceptIds
      : []
  );

  const completedConceptIds = concepts
    .filter((concept) =>
      completed.has(concept.id)
    )
    .map((concept) => concept.id);

  const currentConcept = concepts.find(
    (concept) =>
      !completed.has(concept.id)
  );

  return {
    started: data.started === true,
    completedConceptIds,
    currentConceptId:
      currentConcept?.id ?? null,
    startedAt: data.startedAt ?? null,
    updatedAt: data.updatedAt ?? null,
    completedAt: data.completedAt ?? null,
  };
}

// GET SAVED DSA PROGRESS

export async function getDSAProgress():
  Promise<DSAProgress> {

  const reference = getProgressReference();

  const snapshot = await getDoc(reference);

  if (!snapshot.exists()) {
    return createInitialProgress();
  }

  return normalizeProgress(snapshot.data());
}

// START DSA JOURNEY

export async function startDSAJourney():
  Promise<DSAProgress> {

  const reference = getProgressReference();

  return runTransaction(
    db,
    async (transaction) => {

      const snapshot =
        await transaction.get(reference);

      const previous = snapshot.exists()
        ? normalizeProgress(snapshot.data())
        : createInitialProgress();

      if (previous.started) {
        return previous;
      }

      const now = new Date().toISOString();

      const progress: DSAProgress = {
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
    }
  );
}

// COMPLETE CURRENT CONCEPT

export async function completeDSAConcept(
  conceptId: string
): Promise<DSAProgress> {

  const reference = getProgressReference();

  const concepts = getDSAConcepts();

  return runTransaction(
    db,
    async (transaction) => {

      const snapshot =
        await transaction.get(reference);

      if (!snapshot.exists()) {
        throw new Error(
          "Start your DSA journey first."
        );
      }

      const previous =
        normalizeProgress(snapshot.data());

      if (!previous.started) {
        throw new Error(
          "Start your DSA journey first."
        );
      }

      if (
        previous.completedConceptIds.includes(
          conceptId
        )
      ) {
        return previous;
      }

      if (
        previous.currentConceptId !== conceptId
      ) {
        throw new Error(
          "Complete the previous concept first."
        );
      }

      const completedConceptIds = [
        ...previous.completedConceptIds,
        conceptId,
      ];

      const nextConcept = concepts.find(
        (concept) =>
          !completedConceptIds.includes(concept.id)
      );

      const now = new Date().toISOString();

      const progress: DSAProgress = {
        ...previous,

        completedConceptIds,

        currentConceptId:
          nextConcept?.id ?? null,

        updatedAt: now,

        completedAt:
          nextConcept ? null : now,
      };

      transaction.set(reference, {
        ...progress,
        serverUpdatedAt: serverTimestamp(),
      });

      return progress;
    }
  );
}

// CALCULATE ROADMAP PERCENTAGE

export function calculateDSAProgress(
  progress: DSAProgress
): number {

  const total = getDSAConcepts().length;

  if (!total) return 0;

  return Math.round(
    progress.completedConceptIds.length /
    total * 100
  );
}

// =====================================
// DSA PROBLEM PROGRESS
// =====================================

type ProblemProgressPatch = Partial<
  Pick<
    DSAProblemProgress,
    "solved" |
    "bookmarked" |
    "revisionRequired"
  >
>;

function getProblemProgressCollection() {

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in first.");
  }

  return collection(
    db,
    "users",
    user.uid,
    "dsaProblemProgress"
  );
}

function initialProblemProgress(
  problemId: string
): DSAProblemProgress {

  return {
    problemId,
    solved: false,
    bookmarked: false,
    revisionRequired: false,
    attempts: 0,
    solvedAt: null,
    updatedAt: new Date().toISOString(),
  };
}

// LOAD ALL SAVED PROBLEM PROGRESS

export async function getDSAProblemProgress():
  Promise<Record<string, DSAProblemProgress>> {

  const snapshot = await getDocs(
    getProblemProgressCollection()
  );

  const result:
    Record<string, DSAProblemProgress> = {};

  snapshot.forEach((item) => {

    result[item.id] = {
      ...initialProblemProgress(item.id),
      ...item.data(),
      problemId: item.id,
    };

  });

  return result;
}

// UPDATE INDIVIDUAL PROBLEM PROGRESS

export async function updateDSAProblemProgress(
  problemId: string,
  patch: ProblemProgressPatch
): Promise<DSAProblemProgress> {

  const reference = doc(
    getProblemProgressCollection(),
    problemId
  );

  return runTransaction(
    db,
    async (transaction) => {

      const snapshot =
        await transaction.get(reference);

      const previous: DSAProblemProgress =
        snapshot.exists()
          ? {
              ...initialProblemProgress(problemId),
              ...snapshot.data(),
              problemId,
            }
          : initialProblemProgress(problemId);

      const now = new Date().toISOString();

      const solved =
        patch.solved ?? previous.solved;

      const newlySolved =
        solved && !previous.solved;

      const updated: DSAProblemProgress = {
        ...previous,
        ...patch,

        problemId,

        solved,

        solvedAt:
          newlySolved
            ? now
            : solved
              ? previous.solvedAt
              : null,

        updatedAt: now,
      };

      transaction.set(
        reference,
        {
          ...updated,
          serverUpdatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      return updated;
    }
  );
}
