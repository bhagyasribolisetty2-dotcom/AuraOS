
import {
  collection,
  addDoc,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  runTransaction,
} from "firebase/firestore";

import { db, auth } from "./firebase";

import type {
  Subject,
  SubjectInput,
  SubjectModule,
} from "../types/subject";

function requireUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("You must sign in first.");
  }

  return user.uid;
}

function subjectsCollection() {
  const uid = requireUser();

  return collection(db, "users", uid, "subjects");
}

function subjectDocument(subjectId: string) {
  const uid = requireUser();

  return doc(
    db,
    "users",
    uid,
    "subjects",
    subjectId
  );
}

// CREATE SUBJECT

export async function createSubject(
  data: SubjectInput
): Promise<string> {
  const now = new Date().toISOString();

  const document = await addDoc(
    subjectsCollection(),
    {
      ...data,
      createdAt: now,
      updatedAt: now,
    }
  );

  return document.id;
}

// GET ALL SUBJECTS

export async function getSubjects(): Promise<Subject[]> {
  const subjectQuery = query(
    subjectsCollection(),
    orderBy("createdAt", "desc")
  );

  const snapshot = await getDocs(subjectQuery);

  return snapshot.docs.map(
    (document) =>
      ({
        ...document.data(),
        id: document.id,
      }) as Subject
  );
}

// REAL-TIME SUBJECT UPDATES

export function subscribeToSubjects(
  callback: (subjects: Subject[]) => void,
  onError: (error: Error) => void
) {
  const subjectQuery = query(
    subjectsCollection(),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    subjectQuery,
    (snapshot) => {
      const subjects = snapshot.docs.map(
        (document) =>
          ({
            ...document.data(),
            id: document.id,
          }) as Subject
      );

      callback(subjects);
    },
    onError
  );
}

// GET ONE SUBJECT

export async function getSubject(
  subjectId: string
): Promise<Subject | null> {
  const snapshot = await getDoc(
    subjectDocument(subjectId)
  );

  if (!snapshot.exists()) {
    return null;
  }

  return {
    ...snapshot.data(),
    id: snapshot.id,
  } as Subject;
}

// UPDATE SUBJECT

export async function updateSubject(
  subjectId: string,
  data: Partial<SubjectInput>
) {
  await updateDoc(
    subjectDocument(subjectId),
    {
      ...data,
      updatedAt: new Date().toISOString(),
    }
  );
}

// DELETE SUBJECT

export async function deleteSubject(
  subjectId: string
) {
  await deleteDoc(
    subjectDocument(subjectId)
  );
}

// UPDATE MODULES

export async function updateModules(
  subjectId: string,
  modules: SubjectModule[]
) {
  await updateSubject(subjectId, {
    modules,
  });
}

// MARK TOPIC COMPLETE OR INCOMPLETE

export async function setTopicCompletion(
  subjectId: string,
  moduleId: string,
  topicId: string,
  completed: boolean
) {
  const reference = subjectDocument(subjectId);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(reference);

    if (!snapshot.exists()) {
      throw new Error("Subject not found.");
    }

    const subject = snapshot.data() as Subject;

    const modules = subject.modules.map((module) => {
      if (module.id !== moduleId) {
        return module;
      }

      return {
        ...module,
        topics: module.topics.map((topic) => {
          if (topic.id !== topicId) {
            return topic;
          }

          return {
            ...topic,
            completed,
            completedAt: completed
              ? new Date().toISOString()
              : "",
          };
        }),
      };
    });

    transaction.update(reference, {
      modules,
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function updateTopicNotes(
  subjectId: string,
  moduleId: string,
  topicId: string,
  notes: string
) {
  const reference = subjectDocument(subjectId);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(reference);

    if (!snapshot.exists()) {
      throw new Error("Subject not found.");
    }

    const subject = snapshot.data() as Subject;

    const module = subject.modules.find(
      (item) => item.id === moduleId
    );

    if (!module?.topics.some((item) => item.id === topicId)) {
      throw new Error("Topic not found.");
    }

    const modules = subject.modules.map((module) => {
      if (module.id !== moduleId) return module;

      return {
        ...module,
        topics: module.topics.map((topic) =>
          topic.id === topicId
            ? { ...topic, notes }
            : topic
        ),
      };
    });

    transaction.update(reference, {
      modules,
      updatedAt: new Date().toISOString(),
    });
  });
}
