
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";
import { askAuraAI } from "./aiService";
import { parseAIJson } from "./aiContentParser";

export type PracticeDifficulty =
  | "easy"
  | "medium"
  | "hard";

export interface CodingChallenge {
  title: string;
  description: string;
  difficulty: PracticeDifficulty;
  exampleInput: string;
  exampleOutput: string;
  constraints: string[];
  starterCode: string;
  hint: string;
  solution: string;
  explanation: string;
}

export interface PracticeSession {
  challenge: CodingChallenge;
  code: string;
  completed: boolean;
}

function getReference(
  languageId: string,
  topicId: string,
  difficulty: PracticeDifficulty
) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in first.");
  }

  const id = encodeURIComponent(
    JSON.stringify([
      languageId,
      topicId,
      difficulty,
    ])
  );

  return doc(
    db,
    "users",
    user.uid,
    "programmingPractice",
    id
  );
}

// GENERATE CODING CHALLENGE

export async function generateCodingChallenge(
  language: string,
  topic: string,
  difficulty: PracticeDifficulty
): Promise<CodingChallenge> {

  const prompt = `
Generate one practical coding challenge.

Language: ${language}
Topic: ${topic}
Difficulty: ${difficulty}

The challenge must focus specifically on this topic.
Use concepts appropriate for the student's level.

Return ONLY valid JSON with this structure:

{
  "title": "Challenge title",
  "description": "Detailed problem statement",
  "exampleInput": "Example input",
  "exampleOutput": "Expected output",
  "constraints": ["Constraint 1"],
  "starterCode": "Starter code",
  "hint": "Helpful hint",
  "solution": "Complete correct solution",
  "explanation": "Step-by-step solution explanation"
}

Do not include Markdown fences outside the JSON.
For HTML and CSS, describe the expected visual result.
For SQL, provide the necessary table structure and sample data.
`;

  const response = await askAuraAI(
    `${language} Programming`,
    topic,
    prompt
  );

  
  const parsed: unknown = parseAIJson(response.answer);

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "Invalid challenge format. Please generate again."
    );
  }

  const data = parsed as Record<string, unknown>;

  const {
    title,
    description,
    exampleInput,
    exampleOutput,
    constraints,
    starterCode,
    hint,
    solution,
    explanation,
  } = data;

  if (
    typeof title !== "string" ||
    typeof description !== "string" ||
    typeof exampleInput !== "string" ||
    typeof exampleOutput !== "string" ||
    typeof starterCode !== "string" ||
    typeof hint !== "string" ||
    typeof solution !== "string" ||
    typeof explanation !== "string" ||
    !Array.isArray(constraints) ||
    !constraints.every(
      (item: unknown): item is string =>
        typeof item === "string"
    )
  ) {
    throw new Error(
      "Invalid challenge format. Please generate again."
    );
  }

  return {
    title,
    description,
    difficulty,
    exampleInput,
    exampleOutput,
    constraints,
    starterCode,
    hint,
    solution,
    explanation,
  };
}

// LOAD SAVED PRACTICE

export async function getPracticeSession(
  languageId: string,
  topicId: string,
  difficulty: PracticeDifficulty
): Promise<PracticeSession | null> {

  const snapshot = await getDoc(
    getReference(
      languageId,
      topicId,
      difficulty
    )
  );

  if (!snapshot.exists()) return null;

  return snapshot.data() as PracticeSession;
}

// SAVE PRACTICE SESSION

export async function savePracticeSession(
  languageId: string,
  topicId: string,
  difficulty: PracticeDifficulty,
  session: PracticeSession
): Promise<void> {

  await setDoc(
    getReference(
      languageId,
      topicId,
      difficulty
    ),
    {
      ...session,
      languageId,
      topicId,
      difficulty,
      updatedAt: serverTimestamp(),
    }
  );
}
