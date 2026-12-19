import { useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
} from '@evidence/desktop-ui-kit';
import type { DomainGraph, DocumentCardField } from '@evidence/model-core';
import {
  isFulfillmentRequest,
  type AttributeAST,
  type EvidenceEntityAST,
} from '@evidence/schema';
import type { ContractFieldActions } from './ContractFieldList';

export function FieldSourceEditor({
  graph,
  entity,
  attribute,
  ruleRef,
  receipt,
  exampleValue,
  stepRef,
  revision,
  disabled,
  lockRequestInput,
  onDraft,
}: Pick<ContractFieldActions, 'lockRequestInput' | 'onDraft'> & {
  graph: DomainGraph;
  entity: EvidenceEntityAST;
  attribute: AttributeAST;
  ruleRef?: string;
  receipt?: DocumentCardField;
  exampleValue?: unknown;
  stepRef: string;
  revision?: number;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const preview = useRef<{ graph: DomainGraph; revision?: number }>(undefined);
  const rule = graph.derivationRule(entity.id, attribute.name);
  const field = `「${entity.label}」的字段「${attribute.label}（${attribute.name}）」`;
  const canLock =
    !disabled &&
    !!lockRequestInput &&
    attribute.source?.kind !== 'fact' &&
    (!ruleRef || ruleRef === attribute.derivedByRuleRef) &&
    !graph.document.stories.some(
      ({ forkedFrom }) => ruleRef && forkedFrom?.triggerRuleRef === ruleRef,
    );
  const stale =
    open &&
    (preview.current?.graph !== graph ||
      preview.current?.revision !== revision);
  const confirm = async () => {
    if (!canLock || stale || saving) return;
    setSaving(true);
    try {
      if (await lockRequestInput(entity.id, attribute.name, graph.document))
        setOpen(false);
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };
  const draft = (restore = false) => {
    const goal = restore
      ? '恢复规则计算'
      : ruleRef
        ? '修订派生公式'
        : '设为服务端派生';
    onDraft?.({
      focus: { kind: 'entities', nodeIds: [entity.id] },
      target: {
        stepRef,
        entityRef: entity.id,
        fieldName: attribute.name,
        revision,
      },
      operation: restore
        ? 'restore_derivation'
        : ruleRef
          ? 'edit_derivation'
          : 'set_derived',
      ...(rule?.expression && {
        originalRule: { id: rule.id, expression: rule.expression },
      }),
      prompt: [
        `请为步骤 ${stepRef} 的${field}准备「${goal}」修订草稿，先核对依据和契约影响，等待明确确认。`,
        `字段依据：${receipt?.explanation ?? attribute.meaning}`,
        `当前示例：${exampleValue === undefined ? '缺少示例' : JSON.stringify(exampleValue)}${receipt?.unit ? `（${receipt.unit}）` : ''}`,
        rule?.expression
          ? `当前公式（${rule.id}）：${rule.expression}`
          : '原公式未知，请补充规则依据和依赖字段后再提出修订。',
      ].join('\n'),
    });
  };
  return (
    <div className="flex flex-wrap items-center gap-1">
      {isFulfillmentRequest(entity) && (
        <AlertDialog
          open={open}
          onOpenChange={(next) => {
            if (saving) return;
            if (next) {
              preview.current = { graph, revision };
              setError(false);
            }
            setOpen(next);
          }}
        >
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={!canLock}
            >
              设为入参
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="grid gap-3 p-4">
            <AlertDialogHeader>
              <AlertDialogTitle>
                确认将{attribute.label}设为入参
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="grid gap-2 wrap-anywhere">
                  <p>{field}将由调用方提交。修改会重新生成契约及联调投影。</p>
                  {ruleRef && (
                    <p>
                      将解除并删除规则 {rule?.label ?? ruleRef}
                      {rule?.expression && (
                        <>
                          {' '}
                          · <code>{rule.expression}</code>
                        </>
                      )}
                      。引用此字段的规则将读取调用方提交值。
                    </p>
                  )}
                  {stale || !canLock ? (
                    <p role="alert">当前修订或权限已变化，请取消后重新核对。</p>
                  ) : error ? (
                    <p role="alert">来源修改未成功，请核对当前诊断后重试。</p>
                  ) : null}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel asChild>
                <Button size="xs" disabled={saving}>
                  取消
                </Button>
              </AlertDialogCancel>
              <Button
                size="xs"
                variant="default"
                disabled={!canLock || stale}
                loading={saving}
                onClick={() => void confirm()}
              >
                确认设为入参
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <Button
        type="button"
        variant="outline"
        size="xs"
        disabled={disabled || !onDraft}
        onClick={() => draft()}
      >
        <Sparkles aria-hidden="true" data-icon="inline-start" />
        {ruleRef ? 'AI 编辑派生公式' : 'AI 设为派生'}
      </Button>
      {!ruleRef && attribute.source?.kind === 'fact' && (
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={disabled || !onDraft}
          onClick={() => draft(true)}
        >
          恢复规则计算
        </Button>
      )}
    </div>
  );
}
