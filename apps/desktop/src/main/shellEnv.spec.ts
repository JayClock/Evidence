import { expect, it } from 'vitest';
import { mergeShellEnv } from './shellEnv';

it('imports provider values and custom CA settings without changing the executable search path', () => {
  const env: NodeJS.ProcessEnv = {
    OPENAI_API_KEY: 'existing',
    PATH: '/usr/bin',
  };
  mergeShellEnv(
    'shell banner\n\0EVIDENCE_LOGIN_ENV\0OPENAI_API_KEY=other\0ANTHROPIC_API_KEY=a=b\0NODE_EXTRA_CA_CERTS=/certs/local.pem\0PATH=/other\0ELECTRON_RUN_AS_NODE=1\0NODE_OPTIONS=--inspect\0',
    env,
  );
  expect(env).toEqual({
    OPENAI_API_KEY: 'existing',
    ANTHROPIC_API_KEY: 'a=b',
    NODE_EXTRA_CA_CERTS: '/certs/local.pem',
    PATH: '/usr/bin',
  });
});
