import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { parse } from 'csv-parse/sync';
import type { ProviderResponse } from 'promptfoo';

const run = promisify(execFile);
async function usageCsv() {
  const { stdout } = await run('magpie', ['usage', '--csv', '--last', '10m'], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME },
    timeout: 3000,
    maxBuffer: 4 * 1024 * 1024,
  });
  return stdout;
}

function count(value: string) {
  return /^\d+$/u.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value)
    : NaN;
}

const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');

// Scoped keys can hide both routing headers and replace the response model
// with a group alias. Only use the actual route from this run's own ledger.
function matchesRoute(
  row: Record<string, string>,
  response: ProviderResponse,
  callerDigest: string | undefined,
) {
  const headers = response.metadata?.http?.headers;
  const provider = headers?.['x-magpie-provider'];
  const model = headers?.['x-magpie-model'];
  if (
    !row.provider?.trim() ||
    !row.model?.trim() ||
    row.served_model !== row.model
  )
    return false;
  if (callerDigest !== undefined) {
    if (
      !row.caller_key_id ||
      digest(row.caller_key_id) !== callerDigest ||
      !row.caller_key_name ||
      row.agent !== row.caller_key_name ||
      row.agent === 'pi' ||
      row.swapped !== 'false'
    )
      return false;
  } else if (row.agent !== 'ChatGPT') return false;
  if (provider !== undefined || model !== undefined)
    return (
      provider === row.provider && model === row.provider + '/' + row.model
    );
  return (
    callerDigest !== undefined &&
    row.requested_model?.startsWith('group/') &&
    row.requested_model === response.metadata?.model &&
    row.requested_model === 'group/auto-' + row.model.replaceAll('.', '-')
  );
}

// The local usage export also contains unrelated accounts. Only retain the
// matched response digest and the accounting fields needed for verification.
export async function magpieReceipt(
  response: ProviderResponse,
  read = usageCsv,
  callerDigest = process.env.EVIDENCE_EVAL_MAGPIE_CALLER_SHA256,
) {
  const id = response.metadata?.responseId;
  const tokens = response.tokenUsage;
  if (
    response.cached ||
    typeof id !== 'string' ||
    !/^resp_[\w-]+$/u.test(id) ||
    !tokens
  )
    return;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await delay(250);
      const rows: Record<string, string>[] = parse(await read(), {
        columns: true,
        skip_empty_lines: true,
      });
      const matches = rows.filter((row) => row.response_id === id);
      if (!matches.length) continue;
      const [row] = matches;
      const readTokens = count(row.cache_read_tokens);
      const writeTokens = count(row.cache_write_tokens);
      const prompt = count(row.input_tokens) + readTokens + writeTokens;
      const completion = count(row.output_tokens);
      if (
        matches.length !== 1 ||
        row.endpoint !== '/v1/responses' ||
        row.status !== '200' ||
        row.rejected !== 'false' ||
        !matchesRoute(row, response, callerDigest) ||
        tokens.numRequests !== 1 ||
        tokens.prompt !== prompt ||
        tokens.completion !== completion ||
        tokens.total !== prompt + completion ||
        readTokens !== (tokens.completionDetails?.cacheReadInputTokens ?? 0) ||
        writeTokens !==
          (tokens.completionDetails?.cacheCreationInputTokens ?? 0) ||
        !/^\d+(?:\.\d+)?$/u.test(row.cost_usd) ||
        (response.cost !== undefined &&
          response.cost !== Number(row.cost_usd)) ||
        !Number.isFinite(Number(row.cost_usd))
      )
        return;
      return {
        source: 'magpie-usage',
        responseSha256: digest(id),
        provider: row.provider,
        model: row.provider + '/' + row.model,
        prompt,
        completion,
        readTokens,
        writeTokens,
        costUsd: Number(row.cost_usd),
      };
    }
  } catch {
    // Never surface CLI errors or raw rows. A missing receipt blocks formal use.
  }
  return undefined;
}
