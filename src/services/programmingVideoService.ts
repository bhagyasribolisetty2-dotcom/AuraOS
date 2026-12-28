
import {
  collection,
  doc,
  getDocs,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import type {
  ProgrammingVideo,
} from "../types/programming";

const API_URL =
  import.meta.env.VITE_AI_API_URL ||
  "http://127.0.0.1:5001";

export type VideoLanguage =
  | "en"
  | "te"
  | "hi";

export interface VideoProgress {
  videoId: string;
  watched: boolean;
  bookmarked: boolean;
}

export interface VideoSearchResult {
  success: boolean;
  videos: ProgrammingVideo[];
  cached: boolean;
}

// SEARCH VIDEOS THROUGH THE BACKEND

export async function searchProgrammingVideos(
  query: string,
  language: VideoLanguage
): Promise<VideoSearchResult> {

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in first.");
  }

  const token = await user.getIdToken();

  const response = await fetch(
    `${API_URL}/api/youtube/search`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },

      body: JSON.stringify({
        query,
        language,
      }),

      signal: AbortSignal.timeout(30000),
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.error ||
      "Unable to retrieve YouTube videos."
    );
  }

  if (!Array.isArray(result.videos)) {
    throw new Error("Invalid video response.");
  }

  return result as VideoSearchResult;
}

// GET PERSONAL VIDEO STORAGE REFERENCE

function getVideoCollection(
  languageId: string,
  topicId: string
) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in first.");
  }

  const topicKey = encodeURIComponent(
    JSON.stringify([languageId, topicId])
  );

  return collection(
    db,
    "users",
    user.uid,
    "programmingVideoProgress",
    topicKey,
    "videos"
  );
}

// LOAD BOOKMARKS AND WATCHED STATUS

export async function getVideoProgress(
  languageId: string,
  topicId: string
): Promise<Record<string, VideoProgress>> {

  const snapshot = await getDocs(
    getVideoCollection(languageId, topicId)
  );

  const progress: Record<string, VideoProgress> = {};

  snapshot.forEach((item) => {
    const data = item.data();

    progress[item.id] = {
      videoId: item.id,
      watched: data.watched === true,
      bookmarked: data.bookmarked === true,
    };
  });

  return progress;
}

// UPDATE PERSONAL VIDEO PROGRESS

export async function updateVideoProgress(
  languageId: string,
  topicId: string,
  videoId: string,
  changes: Partial<
    Pick<VideoProgress, "watched" | "bookmarked">
  >
): Promise<void> {

  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    throw new Error("Invalid video ID.");
  }

  const reference = doc(
    getVideoCollection(languageId, topicId),
    videoId
  );

  await setDoc(
    reference,
    {
      ...changes,
      videoId,
      languageId,
      topicId,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
