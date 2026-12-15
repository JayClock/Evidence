import { useMemo } from 'react';
import { toast } from '@evidence/desktop-ui-kit';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import {
  ModelMutationError,
  type OperatorCommand,
  type ModelSession,
} from '@evidence/model-session';
import { ZodError } from 'zod';

export function useCanvasQuickMutations(
  session: ModelSession,
  enabled: boolean,
) {
  return useMemo<CanvasQuickMutatorActions | undefined>(() => {
    if (!enabled) return undefined;
    const run = <
      Name extends
        | 'upsert_entities'
        | 'upsert_relationships'
        | 'delete_relationships'
        | 'delete_entities',
    >(
      command: OperatorCommand<Name>,
    ) => {
      if (session.isDocumentLocked()) return;
      try {
        return session.dispatch<Name>(command);
      } catch (error) {
        const message =
          error instanceof ZodError
            ? error.issues[0]?.message
            : error instanceof Error
              ? error.message
              : undefined;
        toast.error(message ?? '模型修改失败。', {
          description:
            error instanceof ModelMutationError
              ? error.details.join('、')
              : undefined,
        });
        return undefined;
      }
    };
    return {
      renameEntity: ({ entityId, ...fields }) =>
        !!run({
          operator: 'upsert_entities',
          input: { entities: [{ ref: entityId, ...fields }] },
        }),
      renameRelationship: (relationshipId, label) =>
        !!run({
          operator: 'upsert_relationships',
          input: { relationships: [{ relationshipId, label }] },
        }),
      updateCardinality: ({ relationshipId, end, cardinality }) =>
        !!run({
          operator: 'upsert_relationships',
          input: {
            relationships: [
              {
                relationshipId,
                [end === 'source' ? 'sourceCardinality' : 'targetCardinality']:
                  cardinality ?? null,
              },
            ],
          },
        }),
      rebindResponsibleRole: (evidenceRef, responsibleRoleRef) =>
        !!run({
          operator: 'upsert_entities',
          input: {
            entities: [
              {
                ref: evidenceRef,
                responsibleRoleRef: responsibleRoleRef ?? null,
              },
            ],
          },
        }),
      deleteSelection: (selection) => {
        if (selection.kind === 'relationship')
          run({
            operator: 'delete_relationships',
            input: { relationshipIds: [selection.edgeId] },
          });
        if (selection.kind === 'entities')
          run({
            operator: 'delete_entities',
            input: { entityRefs: [...selection.nodeIds], cascade: true },
          });
      },
      lockRequestInput: (evidenceRef, attribute) =>
        !!run({
          operator: 'upsert_entities',
          input: {
            entities: [
              {
                ref: evidenceRef,
                keyDataSources: [
                  {
                    attribute,
                    decision: { kind: 'direct', source: { kind: 'fact' } },
                  },
                ],
              },
            ],
          },
        }),
    };
  }, [session, enabled]);
}
