import { describe, expect, it } from 'vitest';
import { executeOperator } from '@evidence/model-session';
import { readModelRoot } from '@evidence/model-io';
import { fileURLToPath } from 'node:url';
import { checkNativeApiSensor } from './nativeApiSensor.js';
import { runNativeSensors } from './nativeSensors.js';
import { finalizeSensorReport } from '@evidence/model-core';

import { createAcceptanceModel } from '@evidence/api/testing';
import { buildDeliveryRoutes } from '@evidence/api';
const model = async (active = true) => {
  const document = (
    await readModelRoot(
      fileURLToPath(
        new URL(
          '../../../evidence-api/tests/fixtures/full-lifecycle/fm',
          import.meta.url,
        ),
      ),
    )
  ).document;
  if (active) {
    const route = buildDeliveryRoutes(document).find(
      (r) =>
        r.method === 'GET' &&
        r.id === 'route.read.3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    )!;
    const writes = buildDeliveryRoutes(document).filter(
      (r) => r.method === 'POST',
    );
    document.stories.push({
      id: 'payment',
      title: '付款',
      kind: 'primary',
      type: 'story',
      primaryContextRef: route.contextRef,
      steps: [
        'contract.product-procurement',
        'request.payment',
        'confirmation.payment',
      ].map((key, index) => {
        const write = writes.find((r) => r.entityKey === key)!;
        return {
          id: `step-${index}`,
          sequence: index + 1,
          actorRef: write.allowedPartyRoleRefs[0]!,
          workObjectRef: write.entityRef,
          activity: write.summary,
          basedOn: index ? [`step-${index - 1}`] : [],
          asOf: '2026-01-01T00:00:00Z',
          values: (
            {
              0: {
                signed_at: '2026-01-01T00:00:00Z',
                quantity: 1,
                total_minor_units: 100,
              },
              1: {
                started_at: '2026-01-01T00:00:00Z',
                expired_at: '2026-01-02T00:00:00Z',
                requested_minor_units: 100,
                request_number: 'A',
              },
              2: {
                confirmed_at: '2026-01-01T00:00:00Z',
                paid_minor_units: 100,
                request_number: 'A',
                payment_number: 'P',
              },
            } as Record<number, Record<string, unknown>>
          )[index]!,
        };
      }),
    });
    document.readStories.push({
      prerequisites: [{ storyId: 'payment' }],
      type: 'read_story',
      origin: 'authored',
      primaryContextRef: route.contextRef,
      id: 'read.payment',
      title: '付款确认',
      steps: [
        {
          id: 'read',
          sequence: 1,
          actorRef: route.allowedPartyRoleRefs[0]!,
          targetEntityRef: route.entityRef,
          readKind: 'canonical_detail',
        },
      ],
    });
  }
  return document;
};

describe('API sensor', () => {
  it('reports a generated ID in the snapshot without marking it as request input', async () => {
    const currentDocument = createAcceptanceModel();
    const { snapshot } = await checkNativeApiSensor({ currentDocument });
    const route = snapshot.routes.find(({ purpose }) => purpose === 'confirm')!;
    expect(route.fields.map(({ name }) => name)).not.toContain('id');
    expect(route.serviceIds).toEqual([
      expect.objectContaining({
        name: 'id',
        reason: 'service-id',
        required: true,
      }),
    ]);
  });
  it('carries derived-to-input drift from unsaved models through draft and release diagnostics', async () => {
    const baseDocument = await model();
    baseDocument.entities
      .find((entity) => entity.id === '3625d3a3-dedc-5dee-86b0-05af5d63dac2')!
      .attributes!.push({
        name: 'total_amount',
        label: 'Total amount',
        meaning: 'Confirmed amount',
        valueType: 'decimal',
        required: true,
        derivedByRuleRef: 'rule.total-amount',
      });
    baseDocument.rules.push({
      type: 'rule',
      id: 'rule.total-amount',
      kind: 'derivation',
      label: 'Total amount',
      description: 'Calculate amount',
      contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
      expression: '42.0',
      bindings: {},
      resultType: 'decimal',
      target: {
        entityRef: '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
        attribute: 'total_amount',
      },
    });
    baseDocument.stories[0]!.steps[2]!.values['total_amount'] = 42;
    const currentDocument = structuredClone(baseDocument);
    currentDocument.rules = currentDocument.rules.filter(
      (rule) => rule.id !== 'rule.total-amount',
    );
    delete currentDocument.entities
      .find((entity) => entity.id === '3625d3a3-dedc-5dee-86b0-05af5d63dac2')!
      .attributes!.find((field) => field.name === 'total_amount')!
      .derivedByRuleRef;
    const original = JSON.stringify([baseDocument, currentDocument]);
    const draft = await checkNativeApiSensor({
      baseDocument,
      currentDocument,
    });
    const release = await checkNativeApiSensor({
      baseDocument,
      currentDocument,
      mode: 'release',
    });
    expect(
      draft.snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(draft.diff?.hasBreakingChanges).toBe(true);
    const breaking = (outcome: typeof draft) =>
      outcome.issues.filter((issue) => issue.code === 'API_BREAKING_CHANGE');
    expect(breaking(draft).length).toBeGreaterThan(0);
    expect(breaking(draft).every((issue) => issue.severity === 'warn')).toBe(
      true,
    );
    expect(breaking(release).every((issue) => issue.severity === 'block')).toBe(
      true,
    );
    expect(release.diff).toEqual(draft.diff);
    expect(release.summary.breakingChangeCount).toBe(breaking(release).length);
    expect(JSON.stringify([baseDocument, currentDocument])).toBe(original);
  });
  it('analyses an unsaved document without reading modelRoot or inventing a baseline', async () => {
    const document = await model(false);
    const result = await runNativeSensors({
      document,
      modelRoot: '/does-not-exist',
    });
    expect(result.report.apiSummary?.totalRoutes).toBe(0);
    expect(result.report.apiSummary?.hasBaseline).toBe(false);
    expect(result.report.unavailableSensors).toEqual([]);
    expect(result.report.isStageGateReady).toBe(false);
  });

  it('keeps a stable baseline and escalates breaking changes only for release analysis', async () => {
    const before = await model();
    const { document: after } = executeOperator(
      { ...before, readStories: [], stories: [] },
      {
        operator: 'delete_entities',
        input: {
          entityRefs: [
            '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
            '05d382d1-d743-5da3-8985-3f8277790a2c',
          ],
          cascade: true,
        },
      },
    );
    const draft = await checkNativeApiSensor({
      currentDocument: after,
      baseDocument: before,
    });
    const release = await checkNativeApiSensor({
      currentDocument: after,
      baseDocument: before,
      mode: 'release',
    });
    expect(draft.issues).toContainEqual(
      expect.objectContaining({
        code: 'API_BREAKING_CHANGE',
        severity: 'warn',
        targetNodeId: '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
        apiOperation: {
          method: 'GET',
          path: '/payment-confirmations/{paymentConfirmationId}',
        },
      }),
    );
    expect(release.issues).toContainEqual(
      expect.objectContaining({
        code: 'API_BREAKING_CHANGE',
        severity: 'block',
      }),
    );
    expect(
      (
        await checkNativeApiSensor({
          currentDocument: after,
          baseDocument: before,
        })
      ).diff,
    ).toEqual(draft.diff);
    expect(
      (
        await checkNativeApiSensor({
          currentDocument: before,
          baseDocument: before,
        })
      ).diff?.changes.length,
    ).toBe(0);
  });

  it('reports removal of the published path when a typed rename changes the key', async () => {
    const baseDocument = await model();
    const entityId = '3625d3a3-dedc-5dee-86b0-05af5d63dac2';
    const { document: currentDocument } = executeOperator(baseDocument, {
      operator: 'upsert_entities',
      input: {
        entities: [{ ref: entityId, key: 'confirmation.payment-receipt' }],
      },
    });
    const report = await checkNativeApiSensor({
      baseDocument,
      currentDocument,
      mode: 'release',
    });
    expect(report.issues).toContainEqual(
      expect.objectContaining({
        code: 'API_BREAKING_CHANGE',
        severity: 'block',
        apiOperation: {
          method: 'GET',
          path: '/payment-confirmations/{paymentConfirmationId}',
        },
      }),
    );
  });

  it('does not demand CRUD endpoints for participants and roles', async () => {
    const document = await model();
    const outcome = await checkNativeApiSensor({ currentDocument: document });
    expect(
      outcome.issues
        .filter((issue) => issue.code === 'API_COVERAGE_GAP')
        .every(
          (issue) =>
            document.entities.find((entity) => entity.id === issue.targetNodeId)
              ?.category === 'evidence',
        ),
    ).toBe(true);
    expect(outcome.summary.coverageRatio).toBeLessThanOrEqual(1);
  });

  it('allows draft inspection while withholding release readiness on API gaps', () => {
    const report = finalizeSensorReport({
      issues: [
        {
          issueId: 'api:gap',
          source: 'audit_api',
          severity: 'warn',
          code: 'API_COVERAGE_GAP',
          message: 'gap',
        },
      ],
      keyDataSummary: {
        totalItems: 0,
        resolvedCount: 0,
        decisionOwedCount: 0,
        unresolvedItems: [],
      },
      stageGate: { target: 'api', passed: true, scopeRefs: [], errors: [] },
      apiSummary: {
        totalRoutes: 0,
        coverageRatio: 0,
        uncoveredEntities: ['evidence.new'],
        breakingChangeCount: 0,
        hasBaseline: true,
        modelDigest: 'digest',
      },
    });
    expect(report.passed).toBe(true);
    expect(report.canPreviewApi).toBe(true);
    expect(report.isStageGateReady).toBe(false);
  });

  it('isolates a failed API analysis from the FM result', async () => {
    const document = await model();
    const baseline = structuredClone(document);
    baseline.manifest.id = 'another-model';
    const result = await runNativeSensors({
      document,
      baseDocument: baseline,
      modelRoot: '/unused',
    });
    expect(result.fmCheck).toBeDefined();
    expect(result.report.unavailableSensors).toContain('audit_api');
    expect(result.report.passed).toBe(false);
  });
});
