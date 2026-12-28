
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";
import { askAuraAI } from "./aiService";
import { parseAIJson } from "./aiContentParser";

export interface InterviewQuestion {
  id: string;
  question: string;
  answer: string;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
}

export interface InterviewSession {
  questions: InterviewQuestion[];
  preparedIds: string[];
  bookmarkedIds: string[];
}

function getReference(
  languageId: string,
  topicId: string
) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in first.");
  }

  const id = encodeURIComponent(
    JSON.stringify([languageId, topicId])
  );

  return doc(
    db,
    "users",
    user.uid,
    "programmingInterviews",
    id
  );
}

// GENERATE INTERVIEW QUESTIONS

export async function generateInterviewQuestions(
  language: string,
  topic: string
): Promise<InterviewQuestion[]> {

  const prompt = `
Generate 10 realistic technical interview questions.

Programming language: ${language}
Topic: ${topic}

Include beginner, intermediate and advanced questions.
Keep all questions relevant to the selected topic.
Provide clear expected answers and explanations.

Return ONLY a valid JSON array:

[
  {
    "question": "Interview question",
    "answer": "Expected answer",
    "explanation": "Detailed explanation",
    "difficulty": "easy"
  }
]

Difficulty must be easy, medium or hard.
Do not include Markdown fences outside the JSON.
Do not claim that a specific company asked these questions
unless that information is verified.
`;

  const response = await askAuraAI(
    `${language} Programming`,
    topic,
    prompt
  );

  const data = parseAIJson(response.answer);

  if (
    !Array.isArray(data) ||
    data.length !== 10 ||
    !data.every(
      (item) =>
        item &&
        typeof item.question === "string" &&
        typeof item.answer === "string" &&
        typeof item.explanation === "string" &&
        ["easy", "medium", "hard"].includes(
          item.difficulty
        )
    )
  ) {
    throw new Error(
      "Invalid interview questions. Please generate again."
    );
  }

  return data.map((item) => ({
    id: crypto.randomUUID(),
    question: item.question,
    answer: item.answer,
    explanation: item.explanation,
    difficulty: item.difficulty,
  }));
}

// LOAD INTERVIEW PREPARATION

export async function getInterviewSession(
  languageId: string,
  topicId: string
): Promise<InterviewSession | null> {

  const snapshot = await getDoc(
    getReference(languageId, topicId)
  );

  if (!snapshot.exists()) return null;

  return snapshot.data() as InterviewSession;
}

// SAVE INTERVIEW PREPARATION

export async function saveInterviewSession(
  languageId: string,
  topicId: string,
  session: InterviewSession
): Promise<void> {

  await setDoc(
    getReference(languageId, topicId),
    {
      ...session,
      languageId,
      topicId,
      updatedAt: serverTimestamp(),
    }
  );
}
