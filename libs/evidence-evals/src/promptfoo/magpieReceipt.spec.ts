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
