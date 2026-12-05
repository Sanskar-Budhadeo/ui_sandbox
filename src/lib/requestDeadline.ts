/** Abort the actual request on timeout and always remove its timer. */
export async function withRequestDeadline<T>(
  run: (signal: AbortSignal) => Promise<T>, timeoutMs: number,
  message = 'The request took too long. Please try again.',
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(message));
      controller.abort();
    }, timeoutMs);
  });
  try { return await Promise.race([run(controller.signal), timeout]); }
  finally { if (timer !== undefined) clearTimeout(timer); }
}