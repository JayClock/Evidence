import { expect, it, vi } from 'vitest';
import { L2_SUBGRAPH_HARDENING_PROMPT } from '@evidence/agent';
import { hardeningCompletionTool } from '@evidence/model-session';
import EvidenceProvider from './evidenceProvider.js';

const completeSimple = vi.hoisted(() => vi.fn());
vi.mock('@evidence/agent', async (load) => ({
  ...(await load<typeof import('@evidence/agent')>()),
  createIsolatedPiModelRuntime: async () => ({
    getAvailableSnapshot: () => [{ provider: 'fixture', id: 'fixture' }],
    completeSimple,
  }),
}));
it('grades only a single schema-valid patch from the background prompt', async () => {
  const provider = new EvidenceProvider({
    config: { mode: 'l2-hardening', modelId: 'fixture', providerId: 'fixture' },
  });
  const patch = {
    type: 'toolCall',
    name: hardeningCompletionTool.name,
    arguments: {},
  };
  for (const [content, valid] of [
    [[patch], true],
    [[patch, { ...patch, name: 'upsert_entities' }], false],
    [[{ ...patch, arguments: { entities: [] } }], false],
  ] as const) {
    completeSimple.mockResolvedValueOnce({
      stopReason: 'toolUse',
      content,
      usage: {
        input: 10,
        output: 1,
        totalTokens: 11,
        cacheRead: 0,
        cacheWrite: 0,
        cost: { total: 0 },
      },
    });
    const result = await provider.callApi('scope');
    expect(result.output).toBe(valid ? '{}' : '');
    expect(Boolean(result.error)).toBe(!valid);
    expect(completeSimple).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        systemPrompt: L2_SUBGRAPH_HARDENING_PROMPT,
        tools: [hardeningCompletionTool],
      }),
      expect.objectContaining({ maxTokens: 4096 }),
    );
  }
});
