export interface Observation {
  id: string;
  traceId: string;
  name?: string;
  startTime?: string;
  input?: unknown;
  metadata?: { attributes?: Record<string, unknown> };
}
interface Score {
  traceId?: string;
  value: unknown;
  subject?: { kind: string; id: string; traceId?: string };
}
interface Page<T> {
  data: T[];
  meta: { cursor?: string | null; totalPages?: number };
}
class ApiError extends Error {
  constructor(
    readonly status: number,
    path: string,
  ) {
    super(`Langfuse GET ${path}: HTTP ${status}`);
  }
}

/** Both API generations are GET-only. Keep credentials on the configured origin. */
export function langfuseApi(env: NodeJS.ProcessEnv) {
  if (!env.LANGFUSE_PUBLIC_KEY || !env.LANGFUSE_SECRET_KEY)
    throw new Error(
      'Set LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY for trace import.',
    );
  const base = (env.LANGFUSE_BASE_URL || 'https://cloud.langfuse.com').replace(
    /\/$/,
    '',
  );
  const authorization = `Basic ${Buffer.from(`${env.LANGFUSE_PUBLIC_KEY}:${env.LANGFUSE_SECRET_KEY}`).toString('base64')}`;
  async function get<T>(
    path: string,
    query: Record<string, string> = {},
  ): Promise<T> {
    const url = new URL(`${base}/api/public/${path}`);
    url.search = new URLSearchParams(query).toString();
    const res = await fetch(url, {
      headers: { authorization },
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new ApiError(res.status, path);
    return res.json() as Promise<T>;
  }
  async function* rows<T>(
    path: string,
    query: Record<string, string>,
    legacy = false,
  ) {
    let cursor: string | undefined;
    const seen = new Set<string>();
    for (let page = 1; ; page++) {
      const result: Page<T> = await get(path, {
        ...query,
        limit: '100',
        ...(legacy ? { page: String(page) } : cursor ? { cursor } : {}),
      });
      if (!Array.isArray(result.data) || !result.meta)
        throw new Error(`Invalid Langfuse page for ${path}`);
      yield* result.data;
      if (legacy) {
        if (page >= (result.meta.totalPages ?? page)) return;
      } else {
        cursor = result.meta.cursor ?? undefined;
        if (!cursor) return;
        if (seen.has(cursor))
          throw new Error(`Repeated Langfuse cursor for ${path}`);
        seen.add(cursor);
      }
    }
  }
  return async function* candidates(tag: string) {
    const ids = new Set<string>();
    let legacy = false;
    try {
      for await (const score of rows<Score>('v3/scores', {
        fields: 'subject',
        dataType: 'NUMERIC',
        value: '0',
      })) {
        const subject = score.subject;
        const id =
          subject?.kind === 'trace'
            ? subject.id
            : subject?.kind === 'observation'
              ? subject.traceId
              : undefined;
        if (score.value === 0 && id) ids.add(id);
      }
    } catch (error) {
      if (
        !(
          error instanceof ApiError &&
          [404, 405, 410, 501].includes(error.status)
        )
      )
        throw error;
      legacy = true;
    }
    if (legacy) {
      for await (const trace of rows<{ id: string }>(
        'traces',
        { tags: tag },
        true,
      ))
        ids.add(trace.id);
      for await (const score of rows<Score>(
        'v2/scores',
        { operator: '=', value: '0', dataType: 'NUMERIC' },
        true,
      ))
        if (score.traceId && score.value === 0) ids.add(score.traceId);
    } else {
      const filter = JSON.stringify([
        {
          type: 'arrayOptions',
          column: 'traceTags',
          operator: 'any of',
          value: [tag],
        },
      ]);
      for await (const observation of rows<Observation>('v2/observations', {
        filter,
        fields: 'core',
      }))
        ids.add(observation.traceId);
    }
    for (const id of ids) {
      if (!id) continue;
      if (legacy) {
        const trace = await get<{
          input?: unknown;
          observations: Observation[];
        }>(`traces/${encodeURIComponent(id)}`);
        yield { id, ...trace };
      } else {
        const observations: Observation[] = [];
        for await (const observation of rows<Observation>('v2/observations', {
          traceId: id,
          fields: 'core,basic,io,metadata',
          expandMetadata: 'attributes',
        }))
          observations.push(observation);
        yield { id, observations };
      }
    }
  };
}
