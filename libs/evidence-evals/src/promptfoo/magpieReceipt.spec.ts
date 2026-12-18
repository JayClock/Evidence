import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { magpieReceipt } from './magpieReceipt.js';

const response = {
  metadata: {
    responseId: 'resp_unique',
    http: {
      status: 200,
      statusText: 'OK',
      headers: {
        'x-magpie-provider': 'gateway',
        'x-magpie-model': 'gateway/judge',
      },
    },
  },
  tokenUsage: {
    numRequests: 1,
    prompt: 9,
    completion: 5,
    total: 14,
    completionDetails: { cacheReadInputTokens: 2, cacheCreationInputTokens: 1 },
  },
};
const header =
  'response_id,provider,model,served_model,endpoint,status,agent,rejected,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens,cost_usd,provider_account';
const row =
  'resp_unique,gateway,judge,judge,/v1/responses,200,ChatGPT,false,6,5,2,1,0.012345,"private, account"';
const csv = (...rows: string[]) => [header, ...rows].join('\n');

it('requires the pinned caller, unique response, and matching alias for hidden routes', async () => {
  const caller = createHash('sha256').update('run-id').digest('hex');
  const masked = {
    ...response,
    metadata: { responseId: 'resp_unique', model: 'group/auto-judge' },
  };
  const fields = ',caller_key_name,caller_key_id,requested_model,swapped';
  const line =
    row.replace('ChatGPT', 'local run') +
    ',local run,run-id,group/auto-judge,false';
  const sample =
    (content = line) =>
    async () =>
      [header + fields, content].join('\n');
  const receipt = await magpieReceipt(masked, sample(), caller);
  expect(receipt).toMatchObject({
    provider: 'gateway',
    model: 'gateway/judge',
    costUsd: 0.012345,
  });
  expect(JSON.stringify(receipt)).not.toMatch(/local run|run-id|group|resp_/u);
  expect(await magpieReceipt(masked, sample())).toBeUndefined();
  expect(
    await magpieReceipt({ ...masked, cost: 1 }, sample(), caller),
  ).toBeUndefined();
  expect(
    await magpieReceipt(
      {
        ...response,
        metadata: {
          ...masked.metadata,
          http: {
            ...response.metadata.http,
            headers: { 'x-magpie-provider': 'other' },
          },
        },
      },
      sample(),
      caller,
    ),
  ).toBeUndefined();
  for (const content of [
    line + '\n' + line,
    line.replace('run-id', 'other'),
    line.replace('local run', 'pi'),
    line.replace('auto-judge', 'auto-other'),
    line.replace('judge,judge', 'other,other'),
    line.replace('judge,false', 'judge,true'),
  ]) {
    expect(
      await magpieReceipt(masked, sample(content), caller),
    ).toBeUndefined();
  }
});

it('waits once for local accounting and filters unrelated receipts with identical token counts', async () => {
  const other = row.replace('resp_unique', 'resp_other');
  const read = vi
    .fn()
    .mockResolvedValueOnce(csv(other))
    .mockResolvedValueOnce(csv(other, row));
  const result = await magpieReceipt(response, read);
  expect(read).toHaveBeenCalledTimes(2);
  expect(result).toMatchObject({
    costUsd: 0.012345,
    prompt: 9,
    completion: 5,
    readTokens: 2,
    writeTokens: 1,
  });
  expect(JSON.stringify(result)).not.toMatch(/private|account|resp_/u);
});

it('keeps missing, ambiguous or inconsistent costs unknown', async () => {
  for (const content of [
    csv(row, row),
    '"broken',
    ...[
      ['gateway', 'other'],
      ['judge,judge', 'judge,other'],
      ['200', '499'],
      ['false', 'true'],
      ['ChatGPT', 'pi'],
      ['responses', 'chat'],
      ['6,5', '6,6'],
      ['2,1', '1,2'],
      ['2,1', '2,'],
      ['0.012345', ''],
      ['0.012345', '-1'],
      ['0.012345', 'NaN'],
    ].map(([from, to]) => csv(row.replace(from, to))),
  ]) {
    expect(await magpieReceipt(response, async () => content)).toBeUndefined();
  }
  expect(
    await magpieReceipt(response, async () => {
      throw new Error('private');
    }),
  ).toBeUndefined();
  const read = vi.fn();
  expect(
    await magpieReceipt({ ...response, cached: true }, read),
  ).toBeUndefined();
  expect(
    await magpieReceipt({ tokenUsage: response.tokenUsage }, read),
  ).toBeUndefined();
  expect(read).not.toHaveBeenCalled();
});
