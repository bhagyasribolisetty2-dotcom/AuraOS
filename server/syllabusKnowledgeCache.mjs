
import { createHash } from "node:crypto";

import {
  understandCompleteSyllabus,
} from "./syllabusUnderstandingService.mjs";

// ========================================
// CACHE CONFIGURATION
// ========================================

const CACHE_VERSION = 1;

const CACHE_TTL_MS =
  24 * 60 * 60 * 1000;

const MAX_CACHE_ENTRIES = 50;

const MAX_INPUT_BYTES = 500_000;

// ========================================
// IN-MEMORY CACHE
// ========================================

const syllabusCache = new Map();

const pendingAnalyses = new Map();

// ========================================
// GENERATE SYLLABUS FINGERPRINT
// ========================================

export function createSyllabusFingerprint(
  syllabus,
  model
) {
  if (
    !syllabus ||
    typeof syllabus.subjectId !== "string" ||
    typeof syllabus.subjectName !== "string" ||
    !Array.isArray(syllabus.modules)
  ) {
    throw new Error(
      "A valid syllabus is required."
    );
  }

  if (
    typeof model !== "string" ||
    !model.trim()
  ) {
    throw new Error(
      "A valid AI model is required."
    );
  }

  const canonicalSyllabus = {
    version: CACHE_VERSION,

    model,

    subjectId: syllabus.subjectId,

    subjectName: syllabus.subjectName,

    modules: syllabus.modules.map(
      (module) => ({
        id: module.id,

        name: module.name,

        topics: module.topics.map(
          (topic) => ({
            id: topic.id,

            name: topic.name,
          })
        ),
      })
    ),
  };

  const payload = JSON.stringify(
    canonicalSyllabus
  );

  if (
    Buffer.byteLength(payload, "utf8") >
    MAX_INPUT_BYTES
  ) {
    throw new Error(
      "Syllabus cache input is too large."
    );
  }

  return createHash("sha256")
    .update(payload, "utf8")
    .digest("hex");
}

// ========================================
// REMOVE EXPIRED CACHE ENTRIES
// ========================================

function removeExpiredEntries() {
  const now = Date.now();

  for (
    const [key, entry]
    of syllabusCache.entries()
  ) {
    if (entry.expiresAt <= now) {
      syllabusCache.delete(key);
    }
  }
}

// ========================================
// LIMIT CACHE SIZE
// ========================================

function enforceCacheLimit() {
  while (
    syllabusCache.size > MAX_CACHE_ENTRIES
  ) {
    const oldestKey =
      syllabusCache.keys().next().value;

    if (oldestKey === undefined) {
      break;
    }

    syllabusCache.delete(oldestKey);
  }
}

// ========================================
// GET OR CREATE SYLLABUS KNOWLEDGE MAP
// ========================================

export async function getSyllabusKnowledgeMap({
  userId,
  syllabus,
  apiKey,
  model,
}) {
  if (
    typeof userId !== "string" ||
    !userId.trim()
  ) {
    throw new Error(
      "An authenticated user is required."
    );
  }

  if (!apiKey || !model) {
    throw new Error(
      "Syllabus analysis AI is not configured."
    );
  }

  const fingerprint =
    createSyllabusFingerprint(
      syllabus,
      model
    );

  const cacheKey = JSON.stringify([
    userId,
    fingerprint,
  ]);

  removeExpiredEntries();

  // ======================================
  // REUSE EXISTING KNOWLEDGE MAP
  // ======================================

  const cachedEntry =
    syllabusCache.get(cacheKey);

  if (cachedEntry) {
    // Refresh access order.

    syllabusCache.delete(cacheKey);

    syllabusCache.set(
      cacheKey,
      cachedEntry
    );

    console.log(
      "Syllabus knowledge cache hit."
    );

    return structuredClone(
      cachedEntry.knowledgeMap
    );
  }

  // ======================================
  // REUSE AN ONGOING ANALYSIS
  // ======================================

  const pendingAnalysis =
    pendingAnalyses.get(cacheKey);

  if (pendingAnalysis) {
    console.log(
      "Reusing pending syllabus analysis."
    );

    return structuredClone(
      await pendingAnalysis
    );
  }

  // ======================================
  // ANALYZE THE COMPLETE SYLLABUS
  // ======================================

  console.log(
    "Syllabus knowledge cache miss. " +
    "Analyzing complete syllabus."
  );

  const analysisPromise =
    (async () => {
      const knowledgeMap =
        await understandCompleteSyllabus({
          syllabus,
          apiKey,
          model,
        });

      syllabusCache.set(
        cacheKey,
        {
          knowledgeMap,

          createdAt: Date.now(),

          expiresAt:
            Date.now() + CACHE_TTL_MS,
        }
      );

      enforceCacheLimit();

      console.log(
        "Complete syllabus analysis cached:",
        {
          totalModules:
            knowledgeMap.totalModules,

          totalTopics:
            knowledgeMap.totalTopics,
        }
      );

      return knowledgeMap;
    })();

  pendingAnalyses.set(
    cacheKey,
    analysisPromise
  );

  try {
    return structuredClone(
      await analysisPromise
    );
  } finally {
    pendingAnalyses.delete(cacheKey);
  }
}

// ========================================
// CACHE STATISTICS
// ========================================

export function getSyllabusCacheStatistics() {
  removeExpiredEntries();

  return {
    cachedSyllabuses:
      syllabusCache.size,

    pendingAnalyses:
      pendingAnalyses.size,

    maximumEntries:
      MAX_CACHE_ENTRIES,

    cacheDurationHours:
      CACHE_TTL_MS / (60 * 60 * 1000),
  };
}
