import { expect, it } from 'vitest';
import { mergeShellEnv } from './shellEnv';

it('imports provider values after shell banners and preserves explicit and internal variables', () => {
  const env: NodeJS.ProcessEnv = { OPENAI_API_KEY: 'existing' };
  mergeShellEnv(
    'shell banner\n\0EVIDENCE_LOGIN_ENV\0OPENAI_API_KEY=other\0ANTHROPIC_API_KEY=a=b\0ELECTRON_RUN_AS_NODE=1\0',
    env,
  );
  expect(env).toEqual({ OPENAI_API_KEY: 'existing', ANTHROPIC_API_KEY: 'a=b' });
});
