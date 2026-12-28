
import { auth } from "./firebase";
import type {
  ImportantQuestionAnswerRequest,
  ImportantQuestionAnswerResponse,
} from "../types/importantQuestion";

const API_URL =
  import.meta.env.VITE_AI_API_URL ||
  "http://127.0.0.1:5001";

export type LearningType =
  | "overview"
  | "notes"
  | "cards"
  | "visual"
  | "mindmap"
  | "examples"
  | "quiz"
  | "revision";

interface LearningRequest {
  subject: string;
  module: string;
  topic: string;
  type: LearningType;
}

interface LearningResponse {
  success: boolean;
  content: string;
  generatedAt: string;
  type: LearningType;
}

interface ChatResponse {
  success: boolean;
  answer: string;
}

async function requestAI<T>(
  endpoint: string,
  data: object
): Promise<T> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in to use Aura AI.");
  }

  const token = await user.getIdToken();

  let response: Response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },

      body: JSON.stringify(data),

      signal: AbortSignal.timeout(200000),
    });
  } catch {
    throw new Error(
      "Unable to connect to Aura AI, or the request timed out. Please check the backend server."
    );
  }

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error || "Aura AI request failed."
    );
  }

  return result as T;
}

export async function generateLearningContent(
  data: LearningRequest
): Promise<LearningResponse> {
  return requestAI<LearningResponse>(
    "/api/learn",
    data
  );
}


export interface AIChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export async function askAuraAI(
  subject: string,
  topic: string,
  question: string,
  history: AIChatHistoryMessage[] = []
): Promise<ChatResponse> {

  return requestAI<ChatResponse>(
    "/api/chat",
    {
      subject,
      topic,
      question,

      history: history
        .slice(-10)
        .map((message) => ({
          role: message.role,
          content: message.content.slice(0, 2000),
        })),
    }
  );
}

// ========================================
// AI IMPORTANT QUESTION ANSWER GENERATION
// ========================================

export async function generateImportantQuestionAnswer(
  data: ImportantQuestionAnswerRequest
): Promise<ImportantQuestionAnswerResponse> {
  return requestAI<ImportantQuestionAnswerResponse>(
    "/api/important-question-answer",
    data
  );
}

