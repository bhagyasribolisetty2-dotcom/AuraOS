
export interface Flashcard {
  question: string;
  answer: string;
  hint: string;
}

export function parseAIJson(content: string): unknown {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error(
      "AI returned invalid structured content. Please regenerate."
    );
  }
}

export function parseFlashcards(
  content: string
): Flashcard[] {
  const data = parseAIJson(content);

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("No valid flashcards were generated.");
  }

  return data.map((item) => {
    if (
      !item ||
      typeof item.question !== "string" ||
      typeof item.answer !== "string" ||
      !item.question.trim() ||
      !item.answer.trim()
    ) {
      throw new Error("Invalid flashcard format.");
    }

    return {
      question: item.question,
      answer: item.answer,
      hint:
        typeof item.hint === "string"
          ? item.hint
          : "",
    };
  });
}
