export function calculateRetryDelay(
  attempt: number,
  baseDelay: number = 1000,
): number {
  // Exponential backoff with jitter for rate limit retries
  const exponentialDelay = baseDelay * Math.pow(2, attempt);
  const jitter = 0.5 + Math.random();
  const maxDelay = 30000; // Cap at 30 seconds

  return Math.min(exponentialDelay * jitter, maxDelay);
}
