
import { setTimeout as sleep } from "node:timers/promises";

export async function withAIRetry(
  operation,
  {
    maxAttempts = 3,
    initialDelay = 2000,
    maxDelay = 15000,
    label = "Gemini API",
    signal,
  } = {}
) {
  const retryableStatuses = new Set([
    500,
    502,
    503,
    504,
  ]);

  for (
    let attempt = 1;
    attempt <= maxAttempts;
    attempt++
  ) {
    signal?.throwIfAborted();

    try {

      return await operation();

    } catch (error) {

      const status = Number(
        error?.status ??
        error?.statusCode ??
        error?.response?.status ??
        0
      );

      const retryable =
        retryableStatuses.has(status);

      if (
        !retryable ||
        attempt >= maxAttempts ||
        signal?.aborted
      ) {
        throw error;
      }

      const exponentialDelay =
        initialDelay * (2 ** (attempt - 1));

      const jitter =
        Math.floor(Math.random() * 1000);

      const delay = Math.min(
        exponentialDelay + jitter,
        maxDelay
      );

      console.warn(
        `[${label}] Temporary API failure`,
        {
          status,
          attempt,
          maxAttempts,
          retryInMs: delay,
        }
      );

      await sleep(
        delay,
        undefined,
        { signal }
      );
    }
  }

  throw new Error(
    `${label}: Retry attempts exhausted.`
  );
}
