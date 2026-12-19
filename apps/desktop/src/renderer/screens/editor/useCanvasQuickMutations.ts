import { useMemo } from 'react';
import { toast } from '@evidence/desktop-ui-kit';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import {
  ModelMutationError,
  type OperatorCommand,
  type EditorClient,
} from '@evidence/model-session/view';
import type { DomainModelDocument } from '@evidence/schema';
import { ZodError } from 'zod';

export function useCanvasQuickMutations(
  session: EditorClient,
  enabled: boolean,
) {
  return useMemo<CanvasQuickMutatorActions | undefined>(() => {
    if (!enabled) return undefined;
    const notifyUndoable = (label: string, revision: number) => {
      const changed = session.getDocument();
      toast(label, {
        duration: 4000,
        action: {
          label: '撤回',
          onClick: async () => {
            if (
              session.getDocument() !== changed ||
              session.revision() !== revision ||
              !(await session.undo().catch(() => false))
            )
              toast.error('当前无法撤回这次修改，请核对最新模型。');
          },
        },
      });
    };
    const run = async <
      Name extends
        | 'upsert_entities'
        | 'upsert_relationships'
        | 'delete_relationships'
        | 'delete_entities',
    >(
      label: string,
      command: OperatorCommand<Name>,
      expectedDocument?: DomainModelDocument,
    ) => {
      const before = session.getDocument();
      const revision = session.revision();
      if (
        session.isDocumentLocked() ||
        (expectedDocument && expectedDocument !== before)
      )
        return false;
      try {
        const result = await session.requestEdit(command as OperatorCommand);
        if (
          result &&
          session.getDocument() !== before &&
          session.revision() === revision + 1
        )
          notifyUndoable(label, revision + 1);
        return result;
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
        return false;
      }
    };
    return {
      renameEntity: ({ entityId, ...fields }) =>
        run('已更新对象名称', {
          operator: 'upsert_entities',
          input: { entities: [{ ref: entityId, ...fields }] },
        }),
      renameRelationship: (relationshipId, label) =>
        run('已更新关系名称', {
          operator: 'upsert_relationships',
          input: { relationships: [{ relationshipId, label }] },
        }),
      updateCardinality: ({ relationshipId, end, cardinality }) =>
        run('已更新关系基数', {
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
        run('已更新责任角色', {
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
          run('已删除关系', {
            operator: 'delete_relationships',
            input: { relationshipIds: [selection.edgeId] },
          });
        if (selection.kind === 'entities')
          run('已删除对象', {
            operator: 'delete_entities',
            input: { entityRefs: [...selection.nodeIds], cascade: true },
          });
      },
      lockRequestInput: (evidenceRef, attribute, expectedDocument) =>
        run(
          '已锁定为请求输入',
          {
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
          },
          expectedDocument,
        ),
    };
  }, [session, enabled]);
}
