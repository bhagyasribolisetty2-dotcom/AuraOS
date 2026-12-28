
import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";

import {
  createGeminiGenerationService,
} from "./geminiGenerationService.mjs";

import {
  createAcademicVisualClassificationService,
} from "./academicVisualClassificationService.mjs";

import {
  resolveAcademicVisualClassification,
} from "./academicVisualFallbackService.mjs";

import {
  DEFAULT_VISUAL_CAPABILITIES,
} from "./academicVisualSelectionContracts.mjs";

// ========================================
// LIVE TEST CASES
// ========================================

const testCases = [
  {
    id: "architecture",
    title: "8086 Microprocessor Architecture",

    input: {
      subject: "Computer Architecture and Organization",

      questionText:
        "Explain the internal architecture of the 8086 microprocessor with a neat labeled block diagram.",

      marks: 10,
      moduleName: "Microprocessors",
      topicName: "8086 Architecture",
      learningContext: "exam-answer",
    },
  },

  {
    id: "biology",
    title: "Human Cell Overview",

    input: {
      subject: "Biology",

      questionText:
        "Give me a beginner-friendly overview of the human cell and explain the functions of its major organelles.",

      marks: null,
      moduleName: "Cell Biology",
      topicName: "Human Cell",
      learningContext: "overview",
    },
  },

  {
    id: "text-only",
    title: "Operating System Definition",

    input: {
      subject: "Operating Systems",

      questionText:
        "Define an operating system in two sentences. Use text only and do not include any diagrams or images.",

      marks: null,
      moduleName: "Introduction",
      topicName: "Operating System",
      learningContext: "chat",
    },
  },
];

// ========================================
// TEST CONFIGURATION
// ========================================

const args = process.argv.slice(2);

const liveMode = args.includes("--live");

const selectedId = args.find(
  (arg) => !arg.startsWith("--")
);

const selectedTests = selectedId
  ? testCases.filter(
      (test) => test.id === selectedId
    )
  : testCases;

if (selectedTests.length === 0) {
  console.error("Unknown test case.");
  process.exit(1);
}

console.log(
  "\n========================================"
);

console.log("AURAOS ACADEMIC VISUAL LIVE TEST");

console.log(
  "========================================"
);

console.log(
  "Mode:",
  liveMode ? "LIVE GEMINI" : "DRY RUN"
);

console.log(
  "\nAvailable capabilities:",
  DEFAULT_VISUAL_CAPABILITIES
);

console.log("\nSelected test cases:");

for (const test of selectedTests) {
  console.log(`- ${test.id}: ${test.title}`);
}

// ========================================
// DRY RUN SAFETY
// ========================================

if (!liveMode) {
  console.log(
    "\nDry run completed successfully."
  );

  console.log(
    "No Gemini API requests were made."
  );

  console.log(
    "Use --live to enable real API requests."
  );

  process.exit(0);
}

// ========================================
// LOAD ENVIRONMENT
// ========================================

config({
  path: fileURLToPath(
    new URL(".env", import.meta.url)
  ),
  quiet: true,
});

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.error(
    "GEMINI_API_KEY is missing from server/.env."
  );

  process.exit(1);
}

const primaryModel =
  process.env.GEMINI_MODEL ||
  "gemini-3.1-flash-lite";

const backupModel =
  "gemini-3.5-flash-lite";

// ========================================
// CREATE SHARED AI PROVIDER
// ========================================

const geminiService =
  createGeminiGenerationService({
    apiKey,
    primaryModel,
    backupModel,
    timeoutMs: 45000,
    logger: console,
  });

// ========================================
// CREATE CLASSIFICATION SERVICE
// ========================================

const classificationService =
  createAcademicVisualClassificationService({
    generateAI: geminiService.generateAI,

    capabilities:
      DEFAULT_VISUAL_CAPABILITIES,

    maximumAttempts: 1,
  });

// ========================================
// RUN LIVE TESTS
// ========================================

let passed = 0;
let failed = 0;

for (const test of selectedTests) {
  console.log(
    "\n----------------------------------------"
  );

  console.log("TEST:", test.title);

  console.log(
    "CONTEXT:",
    test.input.learningContext
  );

  const startTime = performance.now();

  try {
    const classification =
      await classificationService.classify(
        test.input
      );

    const duration = (
      (performance.now() - startTime) / 1000
    ).toFixed(2);

    console.log("Duration:", duration, "seconds");

    console.log(
      "Model:",
      classification.model || "Unknown"
    );

    console.log(
      "Attempts:",
      classification.attempts
    );

    if (!classification.success) {
      failed++;

      console.log(
        "Classification failed:",
        classification.error?.code ||
          "UNKNOWN_ERROR"
      );

      console.log(
        "Validation issues:",
        JSON.stringify(
          classification.error?.issues || [],
          null,
          2
        )
      );

      console.log(
        "Stopping remaining tests to conserve API quota."
      );

      break;
    }

    console.log(
      "\nGenerated visual plan:"
    );

    console.log(
      JSON.stringify(
        classification.plan,
        null,
        2
      )
    );

    const resolved =
      resolveAcademicVisualClassification(
        classification,
        DEFAULT_VISUAL_CAPABILITIES
      );

    console.log(
      "\nFallback resolution:"
    );

    console.log(
      JSON.stringify(resolved, null, 2)
    );

    if (!resolved.success) {
      failed++;

      console.log(
        "RESULT: FAILED FALLBACK RESOLUTION"
      );

      continue;
    }

    passed++;

    console.log(
      "RESULT: STRUCTURAL CHECK PASSED"
    );

    console.log(
      "Academic suitability requires manual review."
    );
  } catch (error) {
    failed++;

    console.error(
      "Unexpected test failure:",
      error?.name || "Error"
    );

    break;
  }
}

// ========================================
// FINAL SUMMARY
// ========================================

console.log(
  "\n========================================"
);

console.log("LIVE TEST SUMMARY");

console.log(
  "========================================"
);

console.log("Selected:", selectedTests.length);
console.log("Passed:", passed);
console.log("Failed:", failed);

console.log(
  "Not executed:",
  selectedTests.length - passed - failed
);

console.log(
  "\nStructural success does not guarantee academic accuracy."
);

console.log(
  "Review every selected visual before integration."
);

process.exitCode = failed > 0 ? 1 : 0;

