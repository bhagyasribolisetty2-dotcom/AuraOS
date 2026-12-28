
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
} from "firebase/firestore";


import {
  auth,
  db,
  
} from "./firebase";
import {
  supabase,
  DOCUMENT_BUCKET,
} from "./supabase";

import type {
  QuestionPaper,
  QuestionPaperInput,
} from "../types/questionPaper";

const MAX_FILE_SIZE = 20 * 1024 * 1024;

// REQUIRE AUTHENTICATED USER

function requireUserId(): string {
  const userId = auth.currentUser?.uid;

  if (!userId) {
    throw new Error("Please sign in first.");
  }

  return userId;
}

// CHECK ACCOUNT

function checkAccount(userId: string) {
  if (auth.currentUser?.uid !== userId) {
    throw new Error("Your account has changed.");
  }
}

// QUESTION PAPER COLLECTION

function getPaperCollection(userId: string) {
  return collection(
    db,
    "users",
    userId,
    "questionPapers"
  );
}

// VALIDATE PDF

async function validatePDF(file: File) {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("Please upload a PDF document.");
  }

  if (file.size === 0) {
    throw new Error("The selected PDF is empty.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("The maximum PDF size is 20 MB.");
  }

  const header = await file.slice(0, 5).text();

  if (header !== "%PDF-") {
    throw new Error("The selected file is not a valid PDF.");
  }
}

// VALIDATE QUESTION PAPER DETAILS

function validateInput(input: QuestionPaperInput) {
  if (!input.title.trim()) {
    throw new Error("Please enter a question paper title.");
  }

  if (!input.subjectId || !input.subjectName.trim()) {
    throw new Error("Please select a subject.");
  }

  const currentYear = new Date().getFullYear();

  if (
    !Number.isInteger(input.year) ||
    input.year < 1900 ||
    input.year > currentYear
  ) {
    throw new Error("Please enter a valid examination year.");
  }

  if (
    !Number.isInteger(input.semester) ||
    input.semester < 1 ||
    input.semester > 20
  ) {
    throw new Error("Please enter a valid semester.");
  }

  if (
    input.totalMarks !== null &&
    (
      !Number.isFinite(input.totalMarks) ||
      input.totalMarks <= 0
    )
  ) {
    throw new Error("Total marks must be greater than zero.");
  }

  if (
    input.durationMinutes !== null &&
    (
      !Number.isInteger(input.durationMinutes) ||
      input.durationMinutes <= 0
    )
  ) {
    throw new Error("Please enter a valid exam duration.");
  }
}

// UPLOAD QUESTION PAPER


export async function uploadQuestionPaper(
  input: QuestionPaperInput,
  file: File
): Promise<QuestionPaper> {

  const userId = requireUserId();

  validateInput(input);

  await validatePDF(file);

  checkAccount(userId);

  const paperReference = doc(
    getPaperCollection(userId)
  );

  const paperId = paperReference.id;

  const storagePath =
    `users/${userId}/questionPapers/${paperId}/paper.pdf`;

  const now = new Date().toISOString();

  const paper: QuestionPaper = {
    id: paperId,

    userId,

    ...input,

    title: input.title.trim(),

    subjectName: input.subjectName.trim(),

    fileName: file.name,

    storagePath,

    fileSize: file.size,

    analysisStatus: "pending",

    questionCount: 0,

    analyzedAt: null,

    createdAt: now,

    updatedAt: now,
  };

  let uploaded = false;

  try {

    // UPLOAD PDF TO SUPABASE

    const { error: uploadError } =
      await supabase.storage
        .from(DOCUMENT_BUCKET)
        .upload(
          storagePath,
          file,
          {
            contentType: "application/pdf",
            cacheControl: "0",
            upsert: false,
          }
        );

    if (uploadError) {

      throw new Error(
        `PDF upload failed: ${uploadError.message}`
      );
    }

    uploaded = true;

    checkAccount(userId);

    // SAVE METADATA IN FIRESTORE

    await setDoc(
      paperReference,
      {
        ...paper,

        storageProvider: "supabase",

        serverCreatedAt: serverTimestamp(),

        serverUpdatedAt: serverTimestamp(),
      }
    );

    return paper;

  } catch (error) {

    // CLEAN UP PDF IF DATABASE SAVE FAILS

    if (
      uploaded &&
      auth.currentUser?.uid === userId
    ) {

      try {

        const { error: cleanupError } =
          await supabase.storage
            .from(DOCUMENT_BUCKET)
            .remove([storagePath]);

        if (cleanupError) {

          console.error(
            "Question paper cleanup failed:",
            cleanupError.message
          );
        }

      } catch (cleanupError) {

        console.error(
          "Question paper cleanup failed:",
          cleanupError
        );
      }
    }

    throw error;
  }
}


// GET QUESTION PAPERS BY SUBJECT

export async function getQuestionPapersBySubject(
  subjectId: string
): Promise<QuestionPaper[]> {

  const userId = requireUserId();

  const snapshot = await getDocs(
    query(
      getPaperCollection(userId),
      where("subjectId", "==", subjectId)
    )
  );

  checkAccount(userId);

  return snapshot.docs
    .map(
      (item) => ({
        ...item.data(),
        id: item.id,
      }) as QuestionPaper
    )
    .sort(
      (first, second) =>
        second.createdAt.localeCompare(
          first.createdAt
        )
    );
}

// GET SINGLE QUESTION PAPER


// GET ALL QUESTION PAPERS

export async function getQuestionPapers():
  Promise<QuestionPaper[]> {

  const userId = requireUserId();

  const snapshot = await getDocs(
    query(
      getPaperCollection(userId),
      orderBy("createdAt", "desc")
    )
  );

  checkAccount(userId);

  return snapshot.docs.map(
    (item) => ({
      ...item.data(),
      id: item.id,
    }) as QuestionPaper
  );
}

export async function getQuestionPaper(
  paperId: string
): Promise<QuestionPaper> {

  const userId = requireUserId();

  const reference = doc(
    getPaperCollection(userId),
    paperId
  );

  const snapshot = await getDoc(reference);

  checkAccount(userId);

  if (!snapshot.exists()) {
    throw new Error("Question paper not found.");
  }

  return {
    ...snapshot.data(),
    id: snapshot.id,
  } as QuestionPaper;
}

// GET PRIVATE QUESTION PAPER PDF


export async function getQuestionPaperPDF(
  paperId: string
): Promise<Blob> {

  const userId = requireUserId();

  const paper = await getQuestionPaper(paperId);

  checkAccount(userId);

  const expectedPath =
    `users/${userId}/questionPapers/${paperId}/paper.pdf`;

  if (paper.storagePath !== expectedPath) {

    throw new Error(
      "Invalid question paper storage path."
    );
  }

  if (paper.fileSize > MAX_FILE_SIZE) {

    throw new Error(
      "The stored PDF exceeds the supported size."
    );
  }

  // DOWNLOAD PRIVATE PDF FROM SUPABASE

  const {
    data,
    error,
  } = await supabase.storage
    .from(DOCUMENT_BUCKET)
    .download(expectedPath);

  checkAccount(userId);

  if (error) {

    throw new Error(
      `Unable to open PDF: ${error.message}`
    );
  }

  if (!data) {

    throw new Error(
      "Question paper file not found."
    );
  }

  if (data.size > MAX_FILE_SIZE) {

    throw new Error(
      "The downloaded PDF exceeds the supported size."
    );
  }

  const header = await data.slice(0, 5).text();

  checkAccount(userId);

  if (header !== "%PDF-") {

    throw new Error(
      "The downloaded file is not a valid PDF."
    );
  }

  return new Blob(
    [data],
    {
      type: "application/pdf",
    }
  );
}

// UPDATE QUESTION PAPER INFORMATION

export async function updateQuestionPaper(
  paperId: string,
  input: QuestionPaperInput
): Promise<void> {

  const userId = requireUserId();

  validateInput(input);

  const existing = await getQuestionPaper(paperId);

  checkAccount(userId);
  if (
  existing.remappingLock &&
  existing.remappingLock.expiresAt > Date.now()
) {
  throw new Error(
    "Question paper details cannot be edited " +
    "during syllabus remapping."
  );
}
  if (
  existing.mappingStatus === "mapping"
) {
  throw new Error(
    "Question paper details cannot be edited " +
    "during syllabus mapping."
  );
}
  if (
  existing.analysisStatus === "extracting" ||
  existing.analysisStatus === "analyzing"
) {
  throw new Error(
    "Question paper details cannot be edited during analysis."
  );
}

  if (
    existing.analysisStatus !== "pending" &&
    existing.subjectId !== input.subjectId
  ) {
    throw new Error(
      "The subject cannot be changed after analysis has started."
    );
  }

  await updateDoc(
    doc(
      getPaperCollection(userId),
      paperId
    ),
    {
      ...input,

      title: input.title.trim(),

      subjectName: input.subjectName.trim(),

      updatedAt: new Date().toISOString(),

      serverUpdatedAt: serverTimestamp(),
    }
  );
}

// DELETE QUESTION PAPER SUBCOLLECTION

async function deletePaperSubcollection(
  userId: string,
  paperId: string,
  collectionName: string
): Promise<void> {

  const reference = collection(
    db,
    "users",
    userId,
    "questionPapers",
    paperId,
    collectionName
  );

  while (true) {

    checkAccount(userId);

    const snapshot = await getDocs(
      query(reference, limit(400))
    );

    checkAccount(userId);

    if (snapshot.empty) {
      break;
    }

    const batch = writeBatch(db);

    snapshot.docs.forEach((item) => {
      batch.delete(item.ref);
    });

    await batch.commit();

    checkAccount(userId);
  }
}


// DELETE QUESTION PAPER

export async function deleteQuestionPaper(
  paperId: string
): Promise<void> {

  const userId = requireUserId();

  const paper = await getQuestionPaper(paperId);

  checkAccount(userId);
  if (
  paper.remappingLock &&
  paper.remappingLock.expiresAt > Date.now()
) {
  throw new Error(
    "Question paper cannot be deleted " +
    "during syllabus remapping."
  );
}2
  if (
  paper.mappingStatus === "mapping"
) {
  throw new Error(
    "Question paper cannot be deleted " +
    "during syllabus mapping."
  );
}

  if (paper.userId !== userId) {
    throw new Error(
      "You do not have permission to delete this paper."
    );
  }

  if (
    paper.analysisStatus === "extracting" ||
    paper.analysisStatus === "analyzing"
  ) {
    throw new Error(
      "Please wait until the current analysis finishes."
    );
  }

  const expectedPath =
    `users/${userId}/questionPapers/${paperId}/paper.pdf`;

  if (paper.storagePath !== expectedPath) {
    throw new Error(
      "Invalid question paper storage path."
    );
  }

  // DELETE ASSOCIATED FIRESTORE RECORDS

  const subcollections = [
    "questions",
    "analysis",
    "answers",
  ];

  for (const collectionName of subcollections) {

    await deletePaperSubcollection(
      userId,
      paperId,
      collectionName
    );
  }

  checkAccount(userId);

  // DELETE ORIGINAL PDF FROM SUPABASE

  const { error: storageError } =
    await supabase.storage
      .from(DOCUMENT_BUCKET)
      .remove([expectedPath]);

  checkAccount(userId);

  if (storageError) {
    throw new Error(
      `Unable to delete PDF: ${storageError.message}`
    );
  }

  // DELETE QUESTION PAPER METADATA

  try {

    await deleteDoc(
      doc(
        getPaperCollection(userId),
        paperId
      )
    );

  } catch {

    throw new Error(
      "The PDF was removed, but its database record could not be deleted. Please retry deletion."
    );
  }
}
