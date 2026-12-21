import path from 'node:path';
import { readRegularFile, readWorkspaceFile } from '@evidence/model-io';
import { compactCanonicalJson, prettyCanonicalJson } from '@evidence/schema';
import {
  projectWorkspaceImplementation,
  readWorkspaceDeliverableInputs,
} from '@evidence/delivery-pipeline';
import {
  readClientBinding,
  renderInteractionDelivery,
  runClientAcceptance,
  type ClientBinding,
} from '@evidence/acceptance';
import {
  parseAuthProfiles,
  authProfilesEnv,
  type AuthProfiles,
} from '@evidence/acceptance/runner';
import { deliverySource } from './delivery.js';
import type { VerificationResult } from './verificationReports.js';

interface ClientInput {
  target?: string;
  bindingFile?: string;
  profiles?: string;
  flow?: string;
  occurrence?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}
export async function verifyClient(
  root: string,
  input: ClientInput,
): Promise<VerificationResult> {
  const { workspace, document, sourcePaths } = await deliverySource(root);
  const { effectiveConfig } = readWorkspaceDeliverableInputs(workspace);
  const projection = await projectWorkspaceImplementation(document, {
    sourcePaths,
    effectiveConfig,
  });
  if (projection.kind !== 'live')
    throw Error('Expected live implementation context');
  const specification = projection.context.interactionAcceptancePlan;
  const { template } = renderInteractionDelivery(projection.context);
  let invalid: string | undefined,
    binding: ClientBinding | undefined,
    profiles: AuthProfiles | undefined;
  try {
    const published = (file: string) =>
      readWorkspaceFile(
        workspace.root,
        path.join(workspace.acceptance, file),
      )?.toString('utf8');
    if (
      published('interaction-acceptance.json') !==
        compactCanonicalJson(specification) + '\n' ||
      published('client-binding.example.json') !== prettyCanonicalJson(template)
    )
      invalid = 'CLIENT_PUBLICATION_STALE';
  } catch {
    invalid = 'CLIENT_PUBLICATION_INVALID';
  }
  try {
    const bytes = input.bindingFile && readRegularFile(input.bindingFile);
    if (bytes) {
      const wire = JSON.parse(bytes.toString('utf8'));
      if (wire?.kind === 'ClientBindingTemplate')
        invalid = 'TEMPLATE_NOT_EXECUTABLE';
      else binding = readClientBinding(wire);
    }
  } catch {
    invalid = 'CLIENT_BINDING_INVALID';
  }
  try {
    const raw = input.profiles;
    profiles = parseAuthProfiles(
      raw === undefined
        ? process.env[authProfilesEnv]
        : raw.trimStart().startsWith('{')
          ? raw
          : readRegularFile(raw)?.toString('utf8'),
    );
  } catch {
    invalid = 'CLIENT_IDENTITY_INVALID';
  }
  const { target, flow, occurrence, timeoutMs, signal } = input;
  const result = await runClientAcceptance({
    acceptance: projection.plan,
    specification,
    template,
    binding,
    profiles,
    invalid,
    target,
    flow,
    occurrence,
    timeoutMs,
    signal,
  });
  return { ...result, contractFuzz: false };
}
