import { useMemo } from 'react';
import { toast } from '@evidence-poc/desktop-ui-kit';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import {
  ModelMutationError,
  bindBoundaryRoleMutator,
  setFieldSourceMutator,
  deleteEntitiesMutator,
  deleteRelationshipMutator,
  expandContextRoleOperator,
  identifySubjectMatterMutator,
  linkCrossContextEvidenceMutator,
  linkProposalToRfpMutator,
  rebindResponsibleRoleMutator,
  roleifyConfirmationMutator,
  renameRelationshipMutator,
  updateEntityMutator,
  updateRelationshipCardinalityMutator,
  type ModelSession,
  type ModelRecipe,
} from '@evidence-poc/evidence-model-core';

export function useCanvasQuickMutations(
  session: ModelSession,
  enabled: boolean,
  hasPending: () => boolean,
  focusContext: (id: string) => void,
) {
  const locked = session.isDocumentLocked();
  return useMemo<CanvasQuickMutatorActions | undefined>(() => {
    if (!enabled || locked || hasPending()) return undefined;
    const mutate = (label: string, recipe: ModelRecipe<unknown>) => {
      if (session.isDocumentLocked() || hasPending()) return false;
      try {
        session.mutate(recipe, label);
        return true;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : `${label}失败`, {
          description:
            error instanceof ModelMutationError
              ? error.details.join('、')
              : undefined,
        });
        return false;
      }
    };
    return {
      renameEntity: (id, field, value) =>
        mutate('修改对象业务名', (draft) => {
          if (!value.trim()) throw new Error('请填写业务名称。');
          updateEntityMutator(draft, id, { [field]: value.trim() });
        }),
      renameRelationship: (id, label) =>
        mutate('修改关系名称', (draft) =>
          renameRelationshipMutator(draft, id, label),
        ),
      updateCardinality: (input) =>
        mutate('调整引用基数', (draft) =>
          updateRelationshipCardinalityMutator(draft, input),
        ),
      rebindResponsibleRole: (evidenceRef, responsibleRoleRef) =>
        mutate('切换责任角色', (draft) =>
          rebindResponsibleRoleMutator(draft, {
            evidenceRef,
            responsibleRoleRef,
          }),
        ),
      expandContextRole: (contextRoleId) => {
        const role = session.getGraph().getEntity(contextRoleId);
        if (!role) return;
        const newContextId = `context.${crypto.randomUUID()}`;
        if (
          mutate(`创建合约上下文 · ${role.label}`, (draft) =>
            expandContextRoleOperator(draft, {
              contextRoleId,
              newContextId,
              contractName: role.name,
              contractLabel: role.label,
            }),
          )
        )
          focusContext(newContextId);
      },
      applyOperator: (op) => {
        switch (op.name) {
          case 'link_proposal_to_rfp':
            return void mutate('关联报价与询价', (draft) =>
              linkProposalToRfpMutator(draft, {
                proposalRef: op.proposalRef,
                rfpRef: op.rfpRef,
              }),
            );
          case 'identify_subject_matter':
            return void mutate('绑定为标的物', (draft) =>
              identifySubjectMatterMutator(draft, {
                evidenceRefs: op.evidenceRefs,
                subjectMatter: op.subjectMatter,
              }),
            );
          case 'bind_boundary_role':
            return void mutate('绑定边界角色', (draft) =>
              bindBoundaryRoleMutator(draft, op),
            );
          case 'link_cross_context_evidence':
            return void mutate('建立跨合同直连', (draft) =>
              linkCrossContextEvidenceMutator(draft, {
                sourceRef: op.sourceRef,
                targetRef: op.targetRef,
              }),
            );
          case 'roleify_and_invert_dependency':
            return void mutate('角色化并反转依赖', (draft) => {
              const graph = session.getGraph();
              const provider = graph.getEntity(op.providerConfirmationRef);
              const target = graph.getEntity(op.targetConfirmationRef);
              if (!provider || target?.category !== 'evidence')
                throw new Error('所选履约确认已不存在。');
              const socket = graph
                .outgoing(provider.id)
                .filter((edge) => edge.kind === 'plays_role')
                .map((edge) => graph.getEntity(edge.targetRef))
                .find(
                  (role) =>
                    role?.category === 'role' &&
                    role.kind === 'evidence' &&
                    role.contextRef === target.contextRef,
                );
              roleifyConfirmationMutator(draft, {
                targetConfirmationRef: op.targetConfirmationRef,
                providerConfirmationRef: provider.id,
                socket: socket
                  ? { mode: 'reuse', ref: socket.id }
                  : {
                      mode: 'create',
                      id: `role.${crypto.randomUUID()}`,
                      name: provider.name,
                      label: provider.label,
                    },
              });
            });
        }
      },
      deleteSelection: (selection) => {
        if (selection.kind === 'relationship')
          mutate('删除关系', (draft) =>
            deleteRelationshipMutator(draft, selection.edgeId),
          );
        if (selection.kind === 'entities')
          mutate(
            selection.nodeIds.length === 1 ? '删除对象' : '批量删除对象',
            (draft) =>
              deleteEntitiesMutator(draft, selection.nodeIds, {
                cascade: true,
              }),
          );
      },
      setFieldSource: (evidenceRef, attribute, source) =>
        mutate('确定字段来源', (draft) =>
          setFieldSourceMutator(draft, evidenceRef, attribute, source),
        ),
    };
  }, [session, enabled, locked, hasPending, focusContext]);
}
