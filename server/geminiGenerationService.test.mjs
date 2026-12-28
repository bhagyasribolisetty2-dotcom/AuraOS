
import test from "node:test";
import assert from "node:assert/strict";

import {
  GEMINI_GENERATION_CONFIG,
  createGeminiGenerationService,
  extractGeminiContent,
  isTemporaryGeminiFailure,
} from "./geminiGenerationService.mjs";

// ========================================
// REUSABLE TEST FIXTURES
// ========================================

const silentLogger = {
  log() {},
  error() {},
};

function completedData(text = "Successful response") {
  return {
    status: "completed",
    steps: [
      {
        type: "model_output",
        content: [
          {
            type: "text",
            text,
          },
        ],
      },
    ],
  };
}

function successfulResponse(text) {
  return {
    ok: true,
    status: 200,
    json: async () => completedData(text),
  };
}

function failedResponse(status) {
  return {
    ok: false,
    status,
    json: async () => ({
      error: {
        message: `Simulated HTTP ${status}`,
      },
    }),
  };
}

function namedError(name) {
  const error = new Error(
    `Simulated ${name}`
  );

  error.name = name;

  return error;
}

// ========================================
// MOCK PROVIDER
// ========================================

function createMockProvider(
  responses,
  options = {}
) {
  const requests = [];

  const service =
    createGeminiGenerationService({
      apiKey: "mock-api-key",

      primaryModel: "mock-primary",

      backupModel: "mock-backup",

      logger: silentLogger,

      fetchImplementation: async (
        url,
        request
      ) => {
        requests.push({
          url,
          method: request.method,
          headers: request.headers,
          body: JSON.parse(request.body),
          signal: request.signal,
        });

        const index =
          requests.length - 1;

        if (index >= responses.length) {
          throw new Error(
            "Unexpected additional API request."
          );
        }

        const response =
          responses[index];

        if (response instanceof Error) {
          throw response;
        }

        return response;
      },

      ...options,
    });

  return {
    service,
    requests,
  };
}

// ========================================
// SECTION A
// CONFIGURATION VALIDATION
// 8 TESTS
// ========================================

const invalidConfigurations = [
  {
    name: "Missing API key",
    options: {
      apiKey: undefined,
    },
    message: /Missing Gemini API key/,
  },
  {
    name: "Blank API key",
    options: {
      apiKey: "   ",
    },
    message: /Missing Gemini API key/,
  },
  {
    name: "Invalid primary model",
    options: {
      primaryModel: "",
    },
    message: /Invalid primary Gemini model/,
  },
  {
    name: "Invalid backup model",
    options: {
      backupModel: "",
    },
    message: /Invalid backup Gemini model/,
  },
  {
    name: "Timeout below minimum",
    options: {
      timeoutMs: 999,
    },
    message: /Invalid Gemini request timeout/,
  },
  {
    name: "Timeout above maximum",
    options: {
      timeoutMs: 180001,
    },
    message: /Invalid Gemini request timeout/,
  },
  {
    name: "Noninteger timeout",
    options: {
      timeoutMs: 1000.5,
    },
    message: /Invalid Gemini request timeout/,
  },
  {
    name: "Invalid fetch implementation",
    options: {
      fetchImplementation: null,
    },
    message: /Invalid Gemini fetch implementation/,
  },
];

for (const item of invalidConfigurations) {
  test(
    `Configuration: ${item.name}`,
    () => {
      assert.throws(
        () =>
          createMockProvider(
            [],
            item.options
          ),

        item.message
      );
    }
  );
}

// ========================================
// SECTION B
// RESPONSE EXTRACTION
// 7 TESTS
// ========================================

test("Extract completed text response", () => {
  assert.equal(
    extractGeminiContent(
      completedData("Hello Aura")
    ),
    "Hello Aura"
  );
});

test("Trim unnecessary whitespace", () => {
  assert.equal(
    extractGeminiContent(
      completedData("  Hello Aura  ")
    ),
    "Hello Aura"
  );
});

test("Combine multiple text outputs", () => {
  const result = extractGeminiContent({
    status: "completed",
    steps: [
      {
        type: "model_output",
        content: [
          {
            type: "text",
            text: "First paragraph",
          },
          {
            type: "text",
            text: "Second paragraph",
          },
        ],
      },
    ],
  });

  assert.equal(
    result,
    "First paragraph\n\nSecond paragraph"
  );
});

test("Ignore non-model-output steps", () => {
  const result = extractGeminiContent({
    status: "completed",
    steps: [
      {
        type: "other_step",
        content: [
          {
            type: "text",
            text: "Ignore this",
          },
        ],
      },
      {
        type: "model_output",
        content: [
          {
            type: "text",
            text: "Keep this",
          },
        ],
      },
    ],
  });

  assert.equal(result, "Keep this");
});

test("Ignore non-text content", () => {
  const result = extractGeminiContent({
    status: "completed",
    steps: [
      {
        type: "model_output",
        content: [
          {
            type: "image",
          },
          {
            type: "text",
            text: "Text response",
          },
        ],
      },
    ],
  });

  assert.equal(result, "Text response");
});

test("Reject incomplete interaction", () => {
  assert.throws(
    () =>
      extractGeminiContent({
        status: "in_progress",
      }),

    (error) =>
      error.status === 502 &&
      /Interaction status/.test(
        error.message
      )
  );
});

test("Reject empty completed response", () => {
  assert.throws(
    () =>
      extractGeminiContent(
        completedData("   ")
      ),

    (error) =>
      error.status === 502 &&
      /no text content/.test(
        error.message
      )
  );
});

// ========================================
// SECTION C
// SUCCESSFUL GENERATION
// 5 TESTS
// ========================================

test("Primary model succeeds in one request", async () => {
  const { service, requests } =
    createMockProvider([
      successfulResponse("Primary success"),
    ]);

  const result =
    await service.generateAI(
      "Explain operating systems."
    );

  assert.deepEqual(result, {
    content: "Primary success",
    model: "mock-primary",
  });

  assert.equal(requests.length, 1);
});

test("Correct API endpoint and HTTP method", async () => {
  const { service, requests } =
    createMockProvider([
      successfulResponse(),
    ]);

  await service.generateAI(
    "Test request"
  );

  assert.equal(
    requests[0].url,
    GEMINI_GENERATION_CONFIG.endpoint
  );

  assert.equal(
    requests[0].method,
    "POST"
  );
});

test("Correct authentication and request body", async () => {
  const { service, requests } =
    createMockProvider([
      successfulResponse(),
    ]);

  await service.generateAI(
    "Explain binary trees."
  );

  assert.equal(
    requests[0].headers["x-goog-api-key"],
    "mock-api-key"
  );

  assert.equal(
    requests[0].headers["Content-Type"],
    "application/json"
  );

  assert.deepEqual(
    requests[0].body,
    {
      model: "mock-primary",
      input: "Explain binary trees.",
    }
  );
});

test("Request receives an active abort signal", async () => {
  const { service, requests } =
    createMockProvider(
      [successfulResponse()],
      {
        timeoutMs: 5000,
      }
    );

  await service.generateAI(
    "Test timeout configuration"
  );

  assert.ok(
    requests[0].signal instanceof AbortSignal
  );

  assert.equal(
    requests[0].signal.aborted,
    false
  );
});

test("Direct model generation uses specified model", async () => {
  const { service, requests } =
    createMockProvider([
      successfulResponse("Direct success"),
    ]);

  const result =
    await service.generateWithModel(
      "custom-model",
      "Test prompt"
    );

  assert.equal(
    result.model,
    "custom-model"
  );

  assert.equal(
    requests[0].body.model,
    "custom-model"
  );

  assert.equal(requests.length, 1);
});

// ========================================
// SECTION D
// AUTOMATIC MODEL FALLBACK
// 8 TESTS
// ========================================

const temporaryFailures = [
  {
    name: "HTTP 500",
    response: failedResponse(500),
  },
  {
    name: "HTTP 502",
    response: failedResponse(502),
  },
  {
    name: "HTTP 503",
    response: failedResponse(503),
  },
  {
    name: "HTTP 504",
    response: failedResponse(504),
  },
  {
    name: "TimeoutError",
    response: namedError("TimeoutError"),
  },
  {
    name: "AbortError",
    response: namedError("AbortError"),
  },
  {
    name: "Network TypeError",
    response: new TypeError(
      "Simulated network failure"
    ),
  },
];

for (const item of temporaryFailures) {
  test(
    `Fallback: ${item.name}`,
    async () => {
      const { service, requests } =
        createMockProvider([
          item.response,
          successfulResponse(
            "Backup success"
          ),
        ]);

      const result =
        await service.generateAI(
          "Test automatic fallback"
        );

      assert.equal(
        result.content,
        "Backup success"
      );

      assert.equal(
        result.model,
        "mock-backup"
      );

      assert.equal(
        requests.length,
        2
      );

      assert.deepEqual(
        requests.map(
          (request) => request.body.model
        ),
        [
          "mock-primary",
          "mock-backup",
        ]
      );
    }
  );
}

test("Identical primary and backup models are not retried", async () => {
  const { service, requests } =
    createMockProvider(
      [
        failedResponse(503),
      ],
      {
        primaryModel: "same-model",
        backupModel: "same-model",
      }
    );

  await assert.rejects(
    () =>
      service.generateAI(
        "Test duplicate models"
      ),

    (error) =>
      error.status === 503
  );

  assert.equal(
    requests.length,
    1
  );
});

// ========================================
// SECTION E
// PERMANENT FAILURE PROTECTION
// 5 TESTS
// ========================================

const permanentStatuses = [
  400,
  401,
  403,
  404,
  429,
];

for (const status of permanentStatuses) {
  test(
    `Permanent failure: HTTP ${status}`,
    async () => {
      const { service, requests } =
        createMockProvider([
          failedResponse(status),
        ]);

      await assert.rejects(
        () =>
          service.generateAI(
            "Test permanent failure"
          ),

        (error) =>
          error.status === status
      );

      assert.equal(
        requests.length,
        1
      );

      assert.equal(
        isTemporaryGeminiFailure({
          status,
        }),
        false
      );
    }
  );
}

// ========================================
// SECTION F
// INVALID RESPONSES AND FAILURE HANDLING
// 7 TESTS
// ========================================

test("Invalid successful JSON triggers fallback", async () => {
  const { service, requests } =
    createMockProvider([
      {
        ok: true,
        status: 200,

        json: async () => {
          throw new SyntaxError(
            "Invalid JSON"
          );
        },
      },

      successfulResponse(
        "Recovered response"
      ),
    ]);

  const result =
    await service.generateAI(
      "Test invalid JSON recovery"
    );

  assert.equal(
    result.model,
    "mock-backup"
  );

  assert.equal(
    requests.length,
    2
  );
});

test("Invalid JSON quota response preserves HTTP 429", async () => {
  const { service, requests } =
    createMockProvider([
      {
        ok: false,
        status: 429,

        json: async () => {
          throw new SyntaxError(
            "Invalid JSON"
          );
        },
      },
    ]);

  await assert.rejects(
    () =>
      service.generateAI(
        "Test quota handling"
      ),

    (error) =>
      error.status === 429
  );

  assert.equal(
    requests.length,
    1
  );
});

test("Incomplete interaction triggers backup model", async () => {
  const { service, requests } =
    createMockProvider([
      {
        ok: true,
        status: 200,

        json: async () => ({
          status: "in_progress",
        }),
      },

      successfulResponse(),
    ]);

  const result =
    await service.generateAI(
      "Test incomplete interaction"
    );

  assert.equal(
    result.model,
    "mock-backup"
  );

  assert.equal(
    requests.length,
    2
  );
});

test("Empty model output triggers backup model", async () => {
  const { service, requests } =
    createMockProvider([
      successfulResponse("   "),
      successfulResponse(
        "Recovered text"
      ),
    ]);

  const result =
    await service.generateAI(
      "Test empty output"
    );

  assert.equal(
    result.content,
    "Recovered text"
  );

  assert.equal(
    requests.length,
    2
  );
});

test("Both model failures propagate final error", async () => {
  const { service, requests } =
    createMockProvider([
      failedResponse(503),
      failedResponse(504),
    ]);

  await assert.rejects(
    () =>
      service.generateAI(
        "Test both model failures"
      ),

    (error) =>
      error.status === 504
  );

  assert.equal(
    requests.length,
    2
  );
});

test("Blank prompt is rejected before API request", async () => {
  const { service, requests } =
    createMockProvider([]);

  await assert.rejects(
    () =>
      service.generateAI("   "),

    /Gemini prompt cannot be empty/
  );

  assert.equal(
    requests.length,
    0
  );
});

test("Unknown error does not trigger fallback", async () => {
  const { service, requests } =
    createMockProvider([
      new Error(
        "Unexpected application error"
      ),
    ]);

  await assert.rejects(
    () =>
      service.generateAI(
        "Test unknown error"
      ),

    /Unexpected application error/
  );

  assert.equal(
    requests.length,
    1
  );
});
