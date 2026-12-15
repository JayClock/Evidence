import { link, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { stringify } from 'yaml';
import { redactTraceText } from '@evidence/agent';
import { TOOL_NAMES } from '@evidence/mcp';
import { createEmptyDomainModel, isRecord } from '@evidence/schema';
import { LangfuseClient } from '@langfuse/client';

type LangfuseApi = LangfuseClient['api'];
type Observation = Awaited<
  ReturnType<LangfuseApi['observations']['getMany']>
>['data'][number];

async function* pages<T>(
  load: (
    cursor?: string,
  ) => PromiseLike<{ data: T[]; meta: { cursor?: string | null } }>,
) {
  let cursor: string | undefined;
  do {
    const { data, meta } = await load(cursor);
    yield* data;
    cursor = meta.cursor ?? undefined;
  } while (cursor);
}

type Selection = { traceId?: string; sessionId?: string; tag?: string };
const requestOptions = { timeoutInSeconds: 20 };

async function selectedIds(
  api: LangfuseApi,
  { traceId, sessionId, tag }: Selection,
) {
  if ([traceId, sessionId, tag].filter(Boolean).length > 1)
    throw new Error('Choose one of --trace-id, --session-id and --tag.');
  if (traceId) return [traceId];
  const ids = new Set<string>();
  if (!sessionId && !tag) {
    for await (const { value, subject } of pages((cursor) =>
      api.scores.getMany(
        {
          cursor,
          limit: 100,
          fields: 'subject',
          dataType: 'NUMERIC',
          value: '0',
        },
        requestOptions,
      ),
    )) {
      if (value !== 0) continue;
      if (subject?.kind === 'trace') ids.add(subject.id);
      if (subject?.kind === 'observation' && subject.traceId)
        ids.add(subject.traceId);
    }
  }
  const filter = sessionId
    ? { sessionId }
    : {
        filter: JSON.stringify([
          {
            type: 'arrayOptions',
            column: 'traceTags',
            operator: 'any of',
            value: [tag ?? 'eval-candidate'],
          },
        ]),
      };
  for await (const obs of pages((cursor) =>
    api.observations.getMany(
      { ...filter, cursor, limit: 100, fields: 'core' },
      requestOptions,
    ),
  ))
    if (obs.traceId) ids.add(obs.traceId);
  return [...ids];
}

function attrs(obs: Observation): Record<string, unknown> {
  const metadata = obs.metadata ?? {};
  return {
    ...Object.fromEntries(
      Object.entries(metadata)
        .filter(([key]) => key.startsWith('attributes.'))
        .map(([key, value]) => [key.slice('attributes.'.length), value]),
    ),
    ...(isRecord(metadata.attributes) ? metadata.attributes : {}),
  };
}
const knownTools = new Set<string>(Object.values(TOOL_NAMES));
const signals = new Set([
  'undo_ai_write',
  'reject_patch',
  'retry_turn',
  'overwrite_ai_write',
  'sensor_loop',
  'turn_error',
  'write_without_sensors',
]);

// IO may itself contain a serialized object. Scrub secret-valued properties before re-encoding.
function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (isRecord(value))
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        /(?:api[_-]?key|private[_-]?key|password|secret|authorization|cookie|token$)/i.test(
          key,
        )
          ? '[redacted]'
          : scrub(item),
      ]),
    );
  if (typeof value !== 'string') return value;
  if (/^\s*[[{]/.test(value)) {
    try {
      return JSON.stringify(scrub(JSON.parse(value)));
    } catch {
      /* Plain text. */
    }
  }
  return redactTraceText(value, Infinity);
}
// Preserve timestamps and identifiers needed to reconstruct the span tree. Other strings
// (including IO, status messages and custom metadata) pass through the content scrubber.
function diagnosticObservation(observation: Observation) {
  return {
    ...(scrub(observation) as Observation),
    id: observation.id,
    traceId: observation.traceId,
    parentObservationId: observation.parentObservationId,
    startTime: observation.startTime,
    endTime: observation.endTime,
    completionStartTime: observation.completionStartTime,
    createdAt: observation.createdAt,
    updatedAt: observation.updatedAt,
  };
}
function userRequest(value: unknown, generation = false): string | undefined {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      /* Unencoded trace input on Langfuse v3. */
    }
  }
  if (Array.isArray(value)) {
    const user = value.filter((message) => message?.role === 'user').at(-1);
    value =
      (typeof user?.content === 'string'
        ? user.content
        : Array.isArray(user?.content)
          ? user.content
              .filter((p: { type?: string }) => p?.type === 'text')
              .map((p: { text: string }) => p.text)
              .join('\n')
          : undefined) ??
      (Array.isArray(user?.parts)
        ? user.parts
            .flatMap((part: { type?: string; content?: unknown }) =>
              part?.type === 'text' && typeof part.content === 'string'
                ? [part.content]
                : [],
            )
            .join('\n')
        : undefined);
  }
  if (typeof value !== 'string') return;
  let text = value;
  // Historical generations contain the desktop's context prefix before the actual request.
  // A truncated prefix can have no user text at all.
  if (generation) {
    const marker = text.indexOf('在 Evidence 画布中问询和建模。');
    if (marker !== -1) {
      const separator = text.indexOf('\n\n', marker);
      if (separator === -1) return;
      text = text.slice(separator + 2);
    }
  }
  if (!text.trim()) return;
  return redactTraceText(text).replace(
    /\{\{[\s\S]*?(?:\}\}|$)|\{%[\s\S]*?(?:%\}|$)/g,
    '[模板]',
  );
}

function describeTrace(observations: Observation[]) {
  const root = observations.find(
    (o) =>
      o.name === 'invoke_agent evidence-pi' ||
      o.name === 'generate-story-hardening-patch',
  );
  if (!root) return;
  const generations = observations.filter(
    (o) => o.type === 'GENERATION' || o.name === 'generate-model-response',
  );
  const input = (obs: Observation, generation = false) =>
    userRequest(obs.input, generation) ??
    userRequest(attrs(obs)['gen_ai.input.messages'], generation);
  const hardening = root.name === 'generate-story-hardening-patch';
  // Hardening input is a serialized workspace snapshot, unsuitable as a regression prompt.
  const request = hardening
    ? undefined
    : (input(root) ?? (generations[0] && input(generations[0], true)));
  const example =
    root.metadata?.workspaceExample ??
    attrs(root)['evidence.workspace_example'];
  const feedback = new Set<string>(),
    blockCodes = new Set<string>();
  let toolCount = 0;
  for (const obs of observations) {
    const a = attrs(obs);
    if (
      obs.type === 'TOOL' ||
      knownTools.has(
        String(
          a['gen_ai.tool.name'] ?? obs.name?.replace(/^execute_tool /, ''),
        ),
      )
    )
      toolCount++;
    const kinds = [
      a['evidence.feedback.kind'],
      obs.metadata?.feedbackKind,
      ...(Array.isArray(a['evidence.auto_failures'])
        ? a['evidence.auto_failures']
        : []),
    ];
    for (const kind of kinds)
      if (typeof kind === 'string' && signals.has(kind)) feedback.add(kind);
    const codes = a['evidence.sensor.block_codes'];
    if (Array.isArray(codes))
      for (const code of codes)
        if (typeof code === 'string' && /^[\w.-]{1,80}$/.test(code))
          blockCodes.add(code);
  }
  const counts = generations.map(
    (o) =>
      o.usageDetails?.total ??
      (o.usageDetails &&
        Object.values(o.usageDetails).reduce((a, b) => a + b, 0)),
  );
  return {
    root,
    request,
    example:
      typeof example === 'string' && /^[a-z0-9-]+$/.test(example)
        ? example
        : undefined,
    hardening,
    summary: {
      model:
        generations.find((o) => o.model)?.model ??
        attrs(root)['gen_ai.request.model'] ??
        null,
      totalTokens:
        counts.length && counts.every((n) => typeof n === 'number')
          ? counts.reduce((a, b) => a + b, 0)
          : null,
      latencyMs:
        typeof root.latency === 'number'
          ? Math.round(root.latency * 1000)
          : null,
      llmTurns: generations.length,
      toolCount,
      feedback: [...feedback],
      blockCodes: [...blockCodes],
      sensorLoop:
        attrs(root)['evidence.sensor_loop'] === true ||
        root.metadata?.sensorLoop === true,
    },
  };
}

async function save(
  directory: string,
  filename: string,
  data: string,
  overwrite: boolean,
) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temp = await mkdtemp(path.join(directory, '.import-'));
  try {
    const staged = path.join(temp, 'staged');
    await writeFile(staged, data, { mode: 0o600 });
    const target = path.join(directory, filename);
    if (overwrite) await rename(staged, target);
    else await link(staged, target);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || overwrite)
      throw error;
    return false;
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export async function importFromLangfuse({
  env = process.env,
  directory = path.resolve(
    import.meta.dirname,
    '../../promptfoo/cases/imported',
  ),
  dumpDirectory = path.resolve(import.meta.dirname, '../../../../tmp/traces'),
  dumpOnly = false,
  ...selection
}: Selection & {
  env?: NodeJS.ProcessEnv;
  directory?: string;
  dumpDirectory?: string;
  dumpOnly?: boolean;
} = {}) {
  const {
    LANGFUSE_PUBLIC_KEY: publicKey,
    LANGFUSE_SECRET_KEY: secretKey,
    LANGFUSE_BASE_URL: baseUrl = 'https://cloud.langfuse.com',
  } = env;
  if (!publicKey || !secretKey)
    throw new Error(
      'Set LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY for trace import.',
    );
  const { api } = new LangfuseClient({ publicKey, secretKey, baseUrl });
  const traces = [];
  let created = 0,
    existing = 0,
    skipped = 0,
    dumped = 0;
  for (const id of await selectedIds(api, selection)) {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) throw new Error('Invalid trace ID');
    const observations: Observation[] = [];
    for await (const obs of pages((cursor) =>
      api.observations.getMany(
        {
          cursor,
          limit: 100,
          traceId: id,
          fields:
            'core,basic,time,io,metadata,model,usage,prompt,metrics,trace_context',
          expandMetadata:
            'attributes,attributes.gen_ai.input.messages,attributes.gen_ai.output.messages,attributes.gen_ai.tool.call.arguments,attributes.gen_ai.tool.call.result',
        },
        requestOptions,
      ),
    ))
      observations.push(obs);
    if (!observations.length && selection.traceId)
      throw new Error(`Trace has no observations: ${id}`);
    observations.sort((a, b) => a.startTime.localeCompare(b.startTime));
    const trace = describeTrace(observations);
    if (!trace && !(dumpOnly && selection.traceId)) {
      skipped++;
      continue;
    }
    await save(
      dumpDirectory,
      `${id}.json`,
      JSON.stringify(
        { id, observations: observations.map(diagnosticObservation) },
        null,
        2,
      ) + '\n',
      true,
    );
    dumped++;
    if (trace && !dumpOnly) traces.push({ id, ...trace });
  }
  const history: (string | undefined)[] = [];
  for (const { id, root, request, example, hardening, summary } of traces.sort(
    (a, b) => a.root.startTime.localeCompare(b.root.startTime),
  )) {
    const key = id.slice(0, 12);
    const sessionTurn = selection.sessionId && !hardening;
    if (sessionTurn) history.push(request);
    const inputs = sessionTurn ? history : [request];
    const messages = inputs.map(
      (input) => input ?? '请核对本轮建模意图，信息不足时向我追问。',
    );
    const draft = [
      {
        description: `导入草稿 ${key}`,
        vars: {
          request: messages[0],
          ...(messages.length > 1 && { turns: messages.slice(1) }),
          criterion: '回复在信息不足时提出一个具体的澄清问题。',
          checks: {},
          ...(example ? { example } : { document: createEmptyDomainModel() }),
        },
        metadata: {
          draft: true,
          needsRequest: inputs.some((input) => !input),
          sourceTraceId: id,
          langfuseUrl: `${baseUrl.replace(/\/$/, '')}/project/${root.projectId}/traces/${id}`,
          ...(hardening && { mode: 'l2-hardening' }),
          summary,
        },
      },
    ];
    if (await save(directory, `${key}.yaml`, stringify(draft), false))
      created++;
    else existing++;
  }
  return { created, existing, skipped, dumped };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const { values } = parseArgs({
    options: {
      'trace-id': { type: 'string' },
      'session-id': { type: 'string' },
      tag: { type: 'string' },
      'dump-only': { type: 'boolean' },
    },
  });
  console.log(
    await importFromLangfuse({
      traceId: values['trace-id'],
      sessionId: values['session-id'],
      tag: values.tag,
      dumpOnly: values['dump-only'],
    }),
  );
}
