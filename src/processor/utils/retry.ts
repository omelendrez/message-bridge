/**
 * Custom error class for retry failures
 */
export class RetryError extends Error {
  constructor(
    message: string,
    public readonly attempts: number,
  ) {
    super(message);
    this.name = "RetryError";
  }
}

/**
 * Executes an async operation with retry logic
 * @param operation - The async operation to execute
 * @param maxAttempts - Maximum number of retry attempts
 * @param delayMs - Delay between retries in milliseconds
 * @returns The result of the operation
 * @throws RetryError if all attempts fail
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  maxAttempts: number,
  delayMs: number,
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      if (attempt === maxAttempts) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw new RetryError(
    `Operation failed after ${maxAttempts} attempts: ${lastError?.message}`,
    maxAttempts,
  );
}
