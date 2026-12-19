import { expect, it, vi } from 'vitest';
import { requestProfiles } from './debugCredentials';
const env = {
  EVIDENCE_ACCEPTANCE_AUTH_PROFILES: JSON.stringify({
    primary: { a: { token: 'fake-a' }, b: { actor: 'fake-b' } },
    foreign: { b: { token: 'fake-c' } },
  }),
  EVIDENCE_ACCEPTANCE_ALLOW_LOOPBACK: '1',
};
it('limits private channel credentials to the selected roles and approved destinations', async () => {
  const local = 'http://127.0.0.1:8080';
  const approve = vi.fn(async () => false);
  expect(
    JSON.parse(await requestProfiles([local], ['a'], env, approve)),
  ).toEqual({ primary: { a: { token: 'fake-a' } }, foreign: {} });
  expect(approve).not.toHaveBeenCalled();
  await expect(
    requestProfiles([local, 'https://service.example'], ['a'], env, approve),
  ).rejects.toThrow('HTTP_AUTH_DENIED');
  expect(approve).toHaveBeenCalledOnce();
  await expect(
    requestProfiles(['http://fake-a@127.0.0.1'], ['a'], env, approve),
  ).rejects.toThrow('INVALID_TARGET');
  await expect(
    requestProfiles(
      [local],
      ['a'],
      { ...env, EVIDENCE_ACCEPTANCE_AUTH_PROFILES: 'fake-a' },
      approve,
    ),
  ).rejects.toThrow('INVALID_AUTH_PROFILES');
});
