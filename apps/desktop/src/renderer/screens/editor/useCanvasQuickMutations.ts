import { useMemo } from 'react';
import { toast } from '@evidence-poc/desktop-ui-kit';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import {
  ModelMutationError,
  type DualChannelOperatorName,
  type DualOperatorCommand,
  type ModelSession,
} from '@evidence-poc/evidence-model-core';
import { ZodError } from 'zod';

export function useCanvasQuickMutations(
  session: ModelSession,
  enabled: boolean,
  focusContext: (id: string) => void,
) {
  return useMemo<CanvasQuickMutatorActions | undefined>(() => {
    if (!enabled) return undefined;
    const run = <Name extends DualChannelOperatorName>(
      command: DualOperatorCommand<Name>,
    ) => {
      if (session.isDocumentLocked() || session.getPendingReview()) return;
      try {
        return session.dispatch<Name>(
          command,
          command.operator === 'roleify_and_invert_dependency'
            ? { review: { turnId: crypto.randomUUID() } }
            : undefined,
        );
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
      renameEntity: (entityId, field, value) =>
        !!run({ operator: 'rename_entity', input: { entityId, field, value } }),
      renameRelationship: (relationshipId, label) =>
        !!run({
          operator: 'rename_relationship',
          input: { relationshipId, label },
        }),
      updateCardinality: (input) =>
        !!run({ operator: 'update_relationship_cardinality', input }),
      rebindResponsibleRole: (evidenceRef, responsibleRoleRef) =>
        !!run({
          operator: 'rebind_responsible_role',
          input: { evidenceRef, responsibleRoleRef },
        }),
      expandContextRole: (contextRoleId) => {
        const expanded = run({
          operator: 'expand_context_role',
          input: { contextRoleId },
        });
        if (expanded) focusContext(expanded.result.contextId);
      },
      applyOperator: (command) => {
        run(command);
      },
      deleteSelection: (selection) => {
        if (selection.kind === 'relationship')
          run({
            operator: 'delete_relationship',
            input: { relationshipId: selection.edgeId },
          });
        if (selection.kind === 'entities')
          run({
            operator: 'delete_entities',
            input: { entityIds: [...selection.nodeIds], cascade: true },
          });
      },
      bindKeyDataSource: (input) =>
        !!run({ operator: 'bind_key_data_source', input }),
    };
  }, [session, enabled, focusContext]);
}
