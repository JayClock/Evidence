import { link, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { stringify } from 'yaml';
import { redactTraceText } from '@evidence-poc/evidence-agent';
import { TOOL_NAMES } from '@evidence-poc/evidence-mcp';
import {
  createEmptyDomainModel,
  digestBytes,
  isRecord,
} from '@evidence-poc/evidence-schema';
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

async function* candidates(api: LangfuseApi, tag: string) {
  const ids = new Set<string>();
  const request = { timeoutInSeconds: 20 };
  for await (const { value, subject } of pages((cursor) =>
    api.scores.getMany(
      {
        cursor,
        limit: 100,
        fields: 'subject',
        dataType: 'NUMERIC',
        value: '0',
      },
      request,
    ),
  )) {
    if (value !== 0) continue;
    if (subject?.kind === 'trace') ids.add(subject.id);
    if (subject?.kind === 'observation' && subject.traceId)
      ids.add(subject.traceId);
  }
  const filter = JSON.stringify([
    {
      type: 'arrayOptions',
      column: 'traceTags',
      operator: 'any of',
      value: [tag],
    },
  ]);
  for await (const { traceId } of pages((cursor) =>
    api.observations.getMany(
      { cursor, limit: 100, filter, fields: 'core' },
      request,
    ),
  )) {
    if (traceId) ids.add(traceId);
  }
  for (const id of ids) {
    const observations: Observation[] = [];
    for await (const observation of pages((cursor) =>
      api.observations.getMany(
        {
          cursor,
          limit: 100,
          traceId: id,
          fields: 'core,basic,io,metadata',
          expandMetadata: 'attributes',
        },
        request,
      ),
    ))
      observations.push(observation);
    yield { id, observations };
  }
}

const knownTools = new Set<string>(Object.values(TOOL_NAMES));
const feedbackKinds = new Set([
  'undo_ai_write',
  'reject_patch',
  'retry_turn',
  'overwrite_ai_write',
]);

function userRequest(value: unknown): string | undefined {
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
      user?.content ??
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
  if (typeof value !== 'string' || !value.trim()) return;
  return redactTraceText(value).replace(
    /\{\{[\s\S]*?(?:\}\}|$)|\{%[\s\S]*?(?:%\}|$)/g,
    '[模板]',
  );
}

export async function importFromLangfuse({
  env = process.env,
  tag = 'eval-candidate',
  directory = path.resolve(
    import.meta.dirname,
    '../../promptfoo/cases/imported',
  ),
} = {}) {
  const {
    LANGFUSE_PUBLIC_KEY: publicKey,
    LANGFUSE_SECRET_KEY: secretKey,
    LANGFUSE_BASE_URL: baseUrl,
  } = env;
  if (!publicKey || !secretKey)
    throw new Error(
      'Set LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY for trace import.',
    );
  const { api } = new LangfuseClient({ publicKey, secretKey, baseUrl });
  let created = 0,
    existing = 0,
    skipped = 0;
  for await (const trace of candidates(api, tag)) {
    const observations = trace.observations;
    const root = observations.find(
      (o) => o.name === 'invoke_agent evidence-pi',
    );
    if (!root) {
      skipped++;
      continue;
    }
    const attrs = ({ metadata }: Observation) =>
      isRecord(metadata?.attributes) ? metadata.attributes : {};
    const request = userRequest(
      root.input ?? attrs(root)['gen_ai.input.messages'],
    );
    const tools: string[] = [],
      signals = new Set<string>(),
      codes = new Set<string>();
    for (const obs of observations.sort((a, b) =>
      (a.startTime ?? '').localeCompare(b.startTime ?? ''),
    )) {
      const attributes = attrs(obs);
      const tool =
        attributes['gen_ai.tool.name'] ??
        obs.name?.replace(/^execute_tool /, '');
      if (typeof tool === 'string' && knownTools.has(tool)) tools.push(tool);
      const kind = attributes['evidence.feedback.kind'];
      if (
        obs.name === 'evidence.feedback' &&
        typeof kind === 'string' &&
        feedbackKinds.has(kind)
      )
        signals.add(kind);
      const blocks = attributes['evidence.sensor.block_codes'];
      if (Array.isArray(blocks))
        for (const code of blocks)
          if (typeof code === 'string' && /^[\w.-]{1,80}$/.test(code))
            codes.add(code);
    }
    const key = digestBytes(trace.id).slice(0, 24);
    const draft = [
      {
        description: `导入草稿 ${key}`,
        vars: {
          request: request ?? '请核对本轮建模意图，信息不足时向我追问。',
          criterion: '回复在信息不足时提出一个具体的澄清问题。',
          checks: {},
          document: createEmptyDomainModel(),
        },
        metadata: {
          draft: true,
          needsRequest: !request,
          observed: {
            tools,
            feedback: [...signals],
            blockCodes: [...codes],
            sensorLoop: attrs(root)['evidence.sensor_loop'] === true,
          },
        },
      },
    ];
    await mkdir(directory, { recursive: true });
    const temp = await mkdtemp(path.join(directory, '.import-'));
    try {
      const staged = path.join(temp, 'case.yaml');
      await writeFile(
        staged,
        '# 复核用户请求，补全原子判据与期望工具断言，再加入 capability.yaml。\n' +
          stringify(draft),
        { mode: 0o600 },
      );
      await link(staged, path.join(directory, `${key}.yaml`));
      created++;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      existing++;
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  }
  return { created, existing, skipped };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const { values } = parseArgs({ options: { tag: { type: 'string' } } });
  const result = await importFromLangfuse({ tag: values.tag });
  console.log(
    `Langfuse 草稿新增 ${result.created}，已存在 ${result.existing}，跳过非 Evidence 轮次 ${result.skipped}。`,
  );
}
