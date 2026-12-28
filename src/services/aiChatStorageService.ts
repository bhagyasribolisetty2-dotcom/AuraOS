
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface ChatStorageKey {
  subjectId: string;
  moduleId: string;
  topicId: string;
}

const MAX_MESSAGES = 40;
const MAX_STORAGE_BYTES = 700000;

function getChatReference(
  key: ChatStorageKey,
  userId: string
) {
  if (
    !userId ||
    auth.currentUser?.uid !== userId
  ) {
    throw new Error(
      "Please sign in to access your conversation."
    );
  }

  const conversationId = encodeURIComponent(
    JSON.stringify([
      key.subjectId,
      key.moduleId,
      key.topicId,
    ])
  );

  return doc(
    db,
    "users",
    userId,
    "aiTutorConversations",
    conversationId
  );
}

// LIMIT STORED CONVERSATION SIZE

export function limitChatHistory(
  messages: ChatMessage[]
): ChatMessage[] {
  let result = messages.slice(-MAX_MESSAGES);

  while (
    result.length > 2 &&
    new TextEncoder().encode(
      JSON.stringify(result)
    ).length > MAX_STORAGE_BYTES
  ) {
    result = result.slice(2);
  }

  return result;
}

// LOAD CONVERSATION

export async function getChatHistory(
  key: ChatStorageKey,
  userId: string
): Promise<ChatMessage[]> {
  const snapshot = await getDoc(
    getChatReference(key, userId)
  );

  if (!snapshot.exists()) {
    return [];
  }

  const data = snapshot.data();

  if (!Array.isArray(data.messages)) {
    throw new Error("Invalid saved conversation.");
  }

  const messages = data.messages.filter(
    (message: unknown): message is ChatMessage => {
      if (
        typeof message !== "object" ||
        message === null
      ) {
        return false;
      }

      const item = message as Partial<ChatMessage>;

      return (
        typeof item.id === "string" &&
        typeof item.content === "string" &&
        (
          item.role === "user" ||
          item.role === "assistant"
        )
      );
    }
  );

  return limitChatHistory(messages);
}

// SAVE CONVERSATION

export async function saveChatHistory(
  key: ChatStorageKey,
  userId: string,
  messages: ChatMessage[]
): Promise<void> {
  const limitedMessages =
    limitChatHistory(messages);

  const size = new TextEncoder().encode(
    JSON.stringify(limitedMessages)
  ).length;

  if (size > MAX_STORAGE_BYTES) {
    throw new Error(
      "Conversation is too large to save."
    );
  }

  await setDoc(
    getChatReference(key, userId),
    {
      ...key,
      messages: limitedMessages,
      messageCount: limitedMessages.length,
      version: 1,
      updatedAt: serverTimestamp(),
    }
  );
}

// DELETE CONVERSATION

export async function deleteChatHistory(
  key: ChatStorageKey,
  userId: string
): Promise<void> {
  await deleteDoc(
    getChatReference(key, userId)
  );
}
