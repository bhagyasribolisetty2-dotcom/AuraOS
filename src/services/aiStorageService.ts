
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import type { LearningType } from "./aiService";

export interface SavedLearningContent {
  subjectId: string;
  moduleId: string;
  topicId: string;
  type: LearningType;
  content: string;
  generatedAt: string;
  version: number;
}

interface LearningContentKey {
  subjectId: string;
  moduleId: string;
  topicId: string;
  type: LearningType;
}

function getContentReference(
  key: LearningContentKey
) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "Please sign in to access saved learning content."
    );
  }

  const documentId = [
    key.subjectId,
    key.moduleId,
    key.topicId,
    key.type,
  ]
    .map(encodeURIComponent)
    .join("__");

  return doc(
    db,
    "users",
    user.uid,
    "aiLearningContent",
    documentId
  );
}

// LOAD SAVED AI CONTENT

export async function getSavedLearningContent(
  key: LearningContentKey
): Promise<SavedLearningContent | null> {
  const reference = getContentReference(key);

  const snapshot = await getDoc(reference);

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  if (
    data.version !== 1 ||
    typeof data.content !== "string" ||
    !data.content.trim() ||
    typeof data.generatedAt !== "string"
  ) {
    return null;
  }

  return data as SavedLearningContent;
}

// SAVE GENERATED AI CONTENT

export async function saveLearningContent(
  key: LearningContentKey,
  content: string,
  generatedAt: string
): Promise<void> {
  if (!content.trim()) {
    throw new Error(
      "Cannot save empty learning content."
    );
  }

  const reference = getContentReference(key);

  await setDoc(reference, {
    subjectId: key.subjectId,
    moduleId: key.moduleId,
    topicId: key.topicId,
    type: key.type,
    content,
    generatedAt,
    version: 1,
    updatedAt: serverTimestamp(),
  });
}

// DELETE SAVED AI CONTENT

export async function deleteLearningContent(
  key: LearningContentKey
): Promise<void> {
  const reference = getContentReference(key);

  await deleteDoc(reference);
}
