export class MockTargetError extends Error {
  static readonly code = 'MOCK_TARGET_INVALID';

  constructor() {
    super(
      'Invalid target. X-Evidence-Mock marks a development mock. Use a controlled test deployment for service verification.',
    );
  }
}

export function requireRealResponse(headers: Headers) {
  if (headers.has('X-Evidence-Mock')) throw new MockTargetError();
}

/** Probe without credentials, redirects or state changes. A real 404/405 is reachable. */
export async function probeTarget(
  target: string,
  timeoutMs: number,
  signal?: AbortSignal,
) {
  const response = await fetch(target, {
    method: 'HEAD',
    redirect: 'manual',
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
      : AbortSignal.timeout(timeoutMs),
  }).catch((error: unknown) => {
    signal?.throwIfAborted();
    throw new Error(
      `Target ${target} is unreachable. Ensure your backend service is running.\n${error instanceof Error ? error.message : String(error)}`,
    );
  });
  await response.body?.cancel();
  requireRealResponse(response.headers);
}
