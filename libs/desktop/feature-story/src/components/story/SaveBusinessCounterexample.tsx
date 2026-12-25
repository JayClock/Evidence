import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Input,
  SelectField,
  SelectItem,
} from '@evidence/desktop-ui-kit';
import type { BusinessExpectation } from '@evidence/desktop-contracts/story';
import type {
  WhatIfTrigger,
  WhatIfTriggerEvaluation,
} from '@evidence/fulfillment';
import { storyReadError } from '../../state/storyQueries';
import {
  BusinessHypothesisInput,
  businessCounterexamplesKey,
  type BusinessRegressionProps,
} from './BusinessRegressionSet';

export function SaveBusinessCounterexample({
  api,
  rootPath,
  revision,
  flowId,
  flowTitle,
  stepRef,
  entityLabel,
  trigger,
  evaluation,
}: BusinessRegressionProps & {
  flowId: string;
  flowTitle: string;
  stepRef: string;
  entityLabel: string;
  trigger: WhatIfTrigger;
  evaluation: WhatIfTriggerEvaluation | undefined;
}) {
  const formId = useId();
  const client = useQueryClient();
  const [name, setName] = useState(trigger.label);
  const [selection, setSelection] = useState('');
  const rules = new Map<string, string>(
    evaluation?.ruleOutcomes.map(({ ruleId, label }) => [ruleId, label]),
  );
  for (const { ruleId, label } of evaluation?.unevaluatedRules ?? [])
    rules.set(ruleId, label);
  if (trigger.targetedRuleId && !rules.has(trigger.targetedRuleId))
    rules.set(trigger.targetedRuleId, trigger.targetedRuleId);
  const rejections = new Map<
    string,
    { entityRef: string; entityLabel: string; ruleId: string }
  >();
  for (const {
    entityRef,
    entityLabel,
    rejectionRuleId,
  } of evaluation?.attempts ?? []) {
    if (rejectionRuleId) {
      rejections.set(JSON.stringify([entityRef, rejectionRuleId]), {
        entityRef,
        entityLabel,
        ruleId: rejectionRuleId,
      });
    }
  }
  const options: {
    id: string;
    label: string;
    expected: BusinessExpectation;
  }[] = [
    {
      id: 'breached',
      label: '判定违约',
      expected: { kind: 'result', value: 'breached' },
    },
    {
      id: 'not_breached',
      label: '未判定违约',
      expected: { kind: 'result', value: 'not_breached' },
    },
    ...Array.from(rules, ([ruleId, label]) =>
      [true, false].map((value) => ({
        id: `${ruleId}:${value}`,
        label: `规则「${label}」返回 ${String(value)}`,
        expected: { kind: 'rule' as const, ruleId, value },
      })),
    ).flat(),
    ...Array.from(rejections, ([id, { entityRef, entityLabel, ruleId }]) => ({
      id,
      label: `规则「${ruleId}」拒收「${entityLabel}」`,
      expected: { kind: 'rejection' as const, entityRef, ruleId },
    })),
  ];
  const expected = options.find((option) => option.id === selection)?.expected;
  const { mutate: saveCase, ...save } = useMutation({
    mutationFn: (expected: BusinessExpectation) =>
      api.saveCounterexample({
        rootPath,
        revision,
        flowId,
        stepRef,
        triggerId: trigger.id,
        name: name.trim(),
        expected,
      }),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: businessCounterexamplesKey(rootPath),
      }),
  });
  return (
    <details className="min-w-0 rounded-md border border-border bg-surface px-2 py-1.5">
      <summary className="cursor-pointer font-semibold">保存业务反例</summary>
      <form
        className="mt-2 flex min-w-0 flex-col items-start gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (expected && name.trim() && !save.isPending && !save.isSuccess)
            saveCase(expected);
        }}
      >
        <div className="wrap-anywhere">
          <p className="font-medium">来源 · What-If 推演</p>
          <p>
            {flowTitle} · {entityLabel} · {trigger.label}
          </p>
          <p className="text-muted-foreground">{trigger.triggerSummary}</p>
        </div>
        <BusinessHypothesisInput input={trigger.hypothesis} />
        <div className="flex w-full min-w-0 flex-col gap-1">
          <label htmlFor={`${formId}-name`} className="font-medium">
            反例名称
          </label>
          <Input
            id={`${formId}-name`}
            required
            maxLength={160}
            value={name}
            disabled={save.isPending}
            onChange={(event) => {
              setName(event.target.value);
              save.reset();
            }}
          />
        </div>
        <div className="flex w-full min-w-0 flex-col gap-1">
          <label htmlFor={`${formId}-expected`} className="font-medium">
            预期布尔或业务结果
          </label>
          <SelectField
            id={`${formId}-expected`}
            placeholder="选择预期"
            className="w-full min-w-0"
            required
            value={selection}
            disabled={save.isPending}
            onValueChange={(value) => {
              setSelection(value);
              save.reset();
            }}
          >
            {options.map(({ id, label }) => (
              <SelectItem key={id} value={id}>
                {label}
              </SelectItem>
            ))}
          </SelectField>
        </div>
        <Button
          type="submit"
          size="xs"
          disabled={
            !name.trim() || !expected || save.isPending || save.isSuccess
          }
        >
          {save.isPending ? '保存中…' : '保存到业务回归集'}
        </Button>
        {save.isSuccess && <p role="status">已保存到业务回归集。</p>}
        {save.isError && (
          <p role="alert" className="wrap-anywhere">
            保存失败 · {storyReadError(save.error)}
          </p>
        )}
      </form>
    </details>
  );
}
