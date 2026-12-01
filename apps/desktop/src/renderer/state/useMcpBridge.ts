import { useEffect, useRef } from 'react';

import {
  buildKeyDataLedger,
  type DomainGraph,
  type ModelSession,
} from '@evidence-poc/evidence-model-core';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { McpWriteSettlement } from '@evidence-poc/desktop-contracts/agentIpc';
import type { SensorReport } from '@evidence-poc/evidence-agent-sensors/browser';

import type { EvidenceProjectSummary } from '@evidence-poc/desktop-contracts/projects';
import type {
  McpRendererRequest,
  McpRendererResponse,
} from '@evidence-poc/desktop-contracts/mcpIpc';

import { resolveCaptureRect, type CaptureRect } from './mcpCapture';

/**
 * How far the stage canvas is inset from its container.
 *
 * The rulers that used to own 24px are gone; the canvas now fills the stage, so
 * a capture rectangle is the viewport rectangle.
 */
const VIEWPORT_INSET = 0;

export interface McpBridgeContext {
  project: EvidenceProjectSummary;
  session: ModelSession;
  report: SensorReport | null;
  getRevision: () => number;
  commitMcpPatch: (ticket: string) => Promise<McpWriteSettlement>;
}

type McpSnapshot = Pick<McpBridgeContext, 'project' | 'session' | 'report'> & {
  graph: DomainGraph;
  document: DomainModelDocument;
  revision: number;
};

const rectOf = (element: Element | null): CaptureRect | null => {
  if (element === null) {
    return null;
  }

  const rect = element.getBoundingClientRect();

  return {
    x: rect.left,
    y: rect.top,
    width: rect.width,
    height: rect.height,
  };
};

const buildAppState = (context: McpSnapshot) => ({
  isRunning: true,
  activeProject: {
    rootPath: context.project.rootPath,
    modelRoot: context.project.modelDirectory,
    modelId: context.document.manifest.id,
    modelVersion: context.document.manifest.version,
    documentRevision: context.revision,
  },
  selection: context.session.getSelection(),
  sensorsSummary:
    context.report === null
      ? null
      : {
          blockCount: context.report.blockCount,
          warnCount: context.report.warnCount,
          decisionOwedCount: context.report.keyDataSummary.decisionOwedCount,
          isStageGateReady: context.report.isStageGateReady,
        },
  mcp: { connections: 1, calls: 0 },
});

const documentInContext = (
  document: DomainModelDocument,
  contextRef: string | undefined,
): DomainModelDocument => {
  if (contextRef === undefined) {
    return document;
  }

  const entities = document.entities.filter(
    (entity) =>
      entity.id === contextRef ||
      ('contextRef' in entity && entity.contextRef === contextRef) ||
      ('parentContextRef' in entity && entity.parentContextRef === contextRef),
  );
  const ids = new Set(entities.map((entity) => entity.id));

  return {
    ...document,
    entities,
    relationships: document.relationships.filter(
      (relationship) =>
        ids.has(relationship.sourceRef) && ids.has(relationship.targetRef),
    ),
    rules: document.rules.filter((rule) => rule.contextRef === contextRef),
  };
};

const summarize = (document: DomainModelDocument) => ({
  contracts: document.entities.filter(
    (entity) => entity.category === 'evidence' && entity.kind === 'contract',
  ).length,
  fulfillments: document.entities.filter(
    (entity) =>
      entity.category === 'evidence' &&
      (entity.kind === 'fulfillment_request' ||
        entity.kind === 'fulfillment_confirmation'),
  ).length,
  entities: document.entities.length,
  rules: document.rules.length,
});

const selectedEntityProjection = (context: McpSnapshot) => {
  const selection = context.session.getSelection();
  if (selection.kind !== 'entities') return null;
  const { primaryId: nodeId, attributeName } = selection;

  const entity = context.graph.getEntity(nodeId);

  if (entity === undefined) {
    return null;
  }

  const contextRef =
    'contextRef' in entity && entity.contextRef !== undefined
      ? entity.contextRef
      : undefined;
  const pair = context.graph.fulfillmentPair(entity.id);

  return {
    entity,
    attributeName,
    context:
      contextRef === undefined
        ? null
        : (context.graph.getEntity(contextRef) ?? null),
    incomingRelations: context.graph.incoming(nodeId),
    outgoingRelations: context.graph.outgoing(nodeId),
    derivationRules: context.graph
      .rulesReferencing(nodeId)
      .filter((rule) => rule.kind === 'derivation'),
    fulfillmentPair:
      pair === undefined
        ? null
        : {
            request: pair.request,
            confirmations: pair.confirmations,
            completionRules: pair.completionRules,
            breachRules: pair.breachRules,
          },
  };
};

const captureRect = ({
  targetNodeId,
}: {
  targetNodeId?: string;
}): CaptureRect | null => {
  const viewport = rectOf(
    document.querySelector('[data-region="canvas-viewport"]'),
  );

  if (viewport === null) {
    return null;
  }

  const target =
    targetNodeId === undefined
      ? null
      : rectOf(
          document.querySelector(
            `[data-node-id="${targetNodeId.replaceAll('"', '')}"]`,
          ),
        );

  return resolveCaptureRect({
    target,
    stage: rectOf(document.querySelector('[data-region="canvas-stage"]')),
    viewport,
    rulerThickness: VIEWPORT_INSET,
  });
};

/** Answers canvas reads and authorizes writes staged in the main process. */
export const useMcpBridge = (context: McpBridgeContext): void => {
  const latest = useRef(context);
  latest.current = context;

  useEffect(() => {
    const answer = async (
      request: McpRendererRequest,
    ): Promise<McpRendererResponse> => {
      const context = latest.current;
      const { requestId } = request;
      if (request.method === 'commit_model_patch') {
        if (typeof request.payload !== 'string')
          throw new Error('MCP 写入凭据无效。');
        const { transaction: _transaction, ...result } =
          await context.commitMcpPatch(request.payload);
        const revision = context.getRevision();
        const undoable =
          context.session.getPendingReview() !== null ||
          context.session.canUndo();
        const diagnostics = result.success
          ? context.session.validate().issues.map((issue) => ({
              severity: 'block',
              code: issue.code,
              message: `${issue.path}: ${issue.message}`,
            }))
          : [
              {
                severity: 'block',
                code: result.code ?? 'PATCH_REJECTED',
                message: result.error,
              },
            ];
        return {
          requestId,
          success: true,
          result: { ...result, revision, undoable, diagnostics },
        };
      }
      const current: McpSnapshot = {
        ...context,
        document: context.session.getDocument(),
        graph: context.session.getGraph(),
        revision: context.getRevision(),
      };

      switch (request.method) {
        case 'get_app_state':
          return {
            requestId: request.requestId,
            success: true,
            result: buildAppState(current),
          };
        case 'get_domain_model': {
          const payload = request.payload as {
            contextRef?: string;
            includeRules?: boolean;
          } | null;
          const document = documentInContext(
            current.document,
            payload?.contextRef,
          );
          const projected =
            payload?.includeRules === false
              ? { ...document, rules: [] }
              : document;

          return {
            requestId: request.requestId,
            success: true,
            result: { document: projected, summary: summarize(projected) },
          };
        }
        case 'get_selected_entity': {
          const projection = selectedEntityProjection(current);

          return projection === null
            ? {
                requestId: request.requestId,
                success: false,
                error: {
                  code: 'NO_SELECTION',
                  message: '画布上没有选中的业务对象。',
                },
              }
            : {
                requestId: request.requestId,
                success: true,
                result: projection,
              };
        }
        case 'get_capture_rect':
          return {
            requestId: request.requestId,
            success: true,
            result: captureRect(
              (request.payload ?? {}) as { targetNodeId?: string },
            ),
          };
        default:
          throw new Error(`未知的 MCP 方法：${request.method}`);
      }
    };

    return window.evidenceAPI.mcp.onRequest((request) => {
      void answer(request).then(
        (response) => window.evidenceAPI.mcp.respond(response),
        (error: unknown) =>
          window.evidenceAPI.mcp.respond({
            requestId: request.requestId,
            success: false,
            error: {
              code: 'INTERNAL_ERROR',
              message:
                error instanceof Error ? error.message : 'MCP 请求失败。',
            },
          }),
      );
    });
  }, []);

  useEffect(
    () =>
      window.evidenceAPI.mcp.onCaptureMode((active) => {
        document.body.dataset.evidenceCapture = active ? 'true' : 'false';
      }),
    [],
  );
};

/** Ledger summary reused by status surfaces outside the inspector. */
export const keyDataSummaryOf = (document: DomainModelDocument) => {
  const ledger = buildKeyDataLedger(document);

  return {
    total: ledger.entries.length,
    decisionOwed: ledger.decisionOwed.length,
  };
};
