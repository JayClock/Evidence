/** Return the minimum configured role set only after approving every backend. */
export async function requestProfiles(
  origins: string[],
  roles: string[],
  env: NodeJS.ProcessEnv,
  approve: () => Promise<boolean>,
) {
  const source = env.EVIDENCE_ACCEPTANCE_AUTH_PROFILES;
  if (!source || origins.length === 0) return '';
  const local = origins
    .map((origin) => {
      const url = new URL(origin);
      if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol))
        throw Error('INVALID_TARGET');
      return url.hostname === '127.0.0.1' || url.hostname === '[::1]';
    })
    .every(Boolean);
  if (
    !(local && env.EVIDENCE_ACCEPTANCE_ALLOW_LOOPBACK === '1') &&
    !(await approve())
  )
    throw Error('HTTP_AUTH_DENIED');
  try {
    const profiles = JSON.parse(source);
    const filter = (entries: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(entries).filter(([role]) => roles.includes(role)),
      );
    return JSON.stringify({
      primary: filter(profiles.primary),
      foreign: profiles.foreign && filter(profiles.foreign),
    });
  } catch {
    throw Error('INVALID_AUTH_PROFILES');
  }
}
