import { z } from 'zod';
import type { SuiteProjection, SuiteStep } from '@evidence/acceptance-compiler';

export const authProfilesEnv = 'EVIDENCE_ACCEPTANCE_AUTH_PROFILES';
const value = z.string().regex(/^[\x21-\x7e]+$/);
const roles = z.record(
  z.string().min(1),
  z
    .strictObject({ token: value.optional(), actor: value.optional() })
    .refine(
      (profile) => profile.token !== undefined || profile.actor !== undefined,
    ),
);
const profilesSchema = z.strictObject({
  primary: roles,
  foreign: roles.optional(),
});
export type AuthProfiles = z.infer<typeof profilesSchema>;

export function parseAuthProfiles(
  text: string | undefined,
): AuthProfiles | undefined {
  if (text === undefined || text === '') return undefined;
  try {
    return profilesSchema.parse(JSON.parse(text));
  } catch {
    // Do not expose credentials in parser or validation diagnostics.
    throw new Error(
      'Invalid auth profiles; expected primary and optional foreign maps of role to { token?, actor? }.',
    );
  }
}

export class MissingAuthProfileError extends Error {
  constructor(slot: keyof AuthProfiles, role: string, headerAuth: boolean) {
    super(
      `Missing ${slot} auth profile for role '${role}' (${headerAuth ? 'actor' : 'token'}).`,
    );
  }
}

export function authHeaders(
  step: SuiteStep,
  policy: SuiteProjection['execution'],
  profiles: AuthProfiles | undefined,
): Record<string, string> {
  if (step.omitAuth || step.route.requiresAuth === false) return {};
  const { auth, acceptance } = policy;
  if (auth.scheme === 'none') return {};
  const slot = step.actorSlot ?? 'primary';
  const roles = profiles?.[slot];
  const profile =
    roles && Object.hasOwn(roles, step.actingRoleRef)
      ? roles[step.actingRoleRef]
      : undefined;
  const headerAuth = auth.scheme === 'header';
  const credential = headerAuth ? profile?.actor : profile?.token;
  if (
    !credential &&
    (!headerAuth ||
      acceptance.ownership.mode === 'strict' ||
      slot === 'foreign')
  )
    throw new MissingAuthProfileError(slot, step.actingRoleRef, headerAuth);
  if (slot === 'foreign') {
    const primary = profiles?.primary;
    const other =
      primary && Object.hasOwn(primary, step.actingRoleRef)
        ? primary[step.actingRoleRef]
        : undefined;
    const primaryCredential = headerAuth ? other?.actor : other?.token;
    if (!primaryCredential)
      throw new MissingAuthProfileError(
        'primary',
        step.actingRoleRef,
        headerAuth,
      );
    if (primaryCredential === credential)
      throw new Error(
        `Foreign auth profile must identify a different subject for role '${step.actingRoleRef}'.`,
      );
  }
  switch (auth.scheme) {
    case 'header':
      return {
        [auth.roleHeader]: step.actingRoleRef,
        [auth.actorHeader]: credential ?? 'primary',
      };
    case 'bearer':
      return { Authorization: `Bearer ${credential}` };
    case 'apiKey':
      return { [auth.apiKeyHeader]: credential! };
  }
}
