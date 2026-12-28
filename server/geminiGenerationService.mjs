
export const GEMINI_GENERATION_CONFIG =
  Object.freeze({
    endpoint:
      "https://generativelanguage.googleapis.com/v1beta/interactions",

    defaultPrimaryModel:
      "gemini-3.1-flash-lite",

    defaultBackupModel:
      "gemini-3.5-flash-lite",

    defaultTimeoutMs: 90000,
  });

// ========================================
// TEMPORARY FAILURE DETECTION
// ========================================

export function isTemporaryGeminiFailure(error) {
  return (
    [500, 502, 503, 504].includes(error?.status) ||
    error?.name === "TimeoutError" ||
    error?.name === "AbortError" ||
    error?.name === "TypeError"
  );
}

// ========================================
// RESPONSE CONTENT EXTRACTION
// ========================================

export function extractGeminiContent(data) {
  if (data?.status !== "completed") {
    const error = new Error(
      `Interaction status: ${data?.status}`
    );

    error.status = 502;

    throw error;
  }

  const content = (data.steps || [])
    .filter(
      (step) => step.type === "model_output"
    )
    .flatMap(
      (step) => step.content || []
    )
    .filter(
      (item) => item.type === "text"
    )
    .map(
      (item) => item.text
    )
    .join("\n\n")
    .trim();

  if (!content) {
    const error = new Error(
      "Gemini returned no text content."
    );

    error.status = 502;

    throw error;
  }

  return content;
}

// ========================================
// SHARED GEMINI PROVIDER
// ========================================

export function createGeminiGenerationService({
  apiKey,

  primaryModel =
    GEMINI_GENERATION_CONFIG.defaultPrimaryModel,

  backupModel =
    GEMINI_GENERATION_CONFIG.defaultBackupModel,

  timeoutMs =
    GEMINI_GENERATION_CONFIG.defaultTimeoutMs,

  fetchImplementation = globalThis.fetch,

  logger = console,
} = {}) {

  // ========================================
  // CONFIGURATION VALIDATION
  // ========================================

  if (
    typeof apiKey !== "string" ||
    !apiKey.trim()
  ) {
    throw new Error(
      "Missing Gemini API key."
    );
  }

  if (
    typeof primaryModel !== "string" ||
    !primaryModel.trim()
  ) {
    throw new Error(
      "Invalid primary Gemini model."
    );
  }

  if (
    typeof backupModel !== "string" ||
    !backupModel.trim()
  ) {
    throw new Error(
      "Invalid backup Gemini model."
    );
  }

  if (
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1000 ||
    timeoutMs > 180000
  ) {
    throw new Error(
      "Invalid Gemini request timeout."
    );
  }

  if (
    typeof fetchImplementation !== "function"
  ) {
    throw new Error(
      "Invalid Gemini fetch implementation."
    );
  }

  // ========================================
  // GENERATE WITH SPECIFIC MODEL
  // ========================================

  async function generateWithModel(
    model,
    prompt
  ) {
    if (
      typeof prompt !== "string" ||
      !prompt.trim()
    ) {
      throw new Error(
        "Gemini prompt cannot be empty."
      );
    }

    logger?.log?.(
      `Generating with: ${model}`
    );

    const response =
      await fetchImplementation(
        GEMINI_GENERATION_CONFIG.endpoint,

        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",

            "x-goog-api-key":
              apiKey,
          },

          body: JSON.stringify({
            model,
            input: prompt,
          }),

          signal:
            AbortSignal.timeout(timeoutMs),
        }
      );

    let data;

    try {
      data = await response.json();

    } catch (error) {
      if (
        error?.name === "AbortError" ||
        error?.name === "TimeoutError"
      ) {
        throw error;
      }

      const responseError = new Error(
        "Gemini returned an invalid JSON response."
      );

      responseError.status =
        response.ok
          ? 502
          : response.status;

      throw responseError;
    }

    if (!response.ok) {
      const error = new Error(
        data?.error?.message ||
        "Gemini request failed."
      );

      error.status =
        response.status;

      throw error;
    }

    const content =
      extractGeminiContent(data);

    logger?.log?.(
      `Generation successful: ${model}`
    );

    return {
      content,
      model,
    };
  }

  // ========================================
  // AUTOMATIC MODEL FALLBACK
  // ========================================

  async function generateAI(prompt) {
    const models = [
      ...new Set([
        primaryModel,
        backupModel,
      ]),
    ];

    let lastError;

    for (const model of models) {
      try {
        return await generateWithModel(
          model,
          prompt
        );

      } catch (error) {
        lastError = error;

        logger?.error?.(
          "MODEL GENERATION FAILED"
        );

        logger?.error?.(
          "Model:",
          model
        );

        logger?.error?.(
          "Status:",
          error?.status
        );

        logger?.error?.(
          "Error name:",
          error?.name
        );

        if (
          !isTemporaryGeminiFailure(error)
        ) {
          throw error;
        }
      }
    }

    throw lastError;
  }

  // ========================================
  // PUBLIC SERVICE INTERFACE
  // ========================================

  return Object.freeze({
    generateAI,
    generateWithModel,
  });
}

