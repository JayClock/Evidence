import { useMemo } from 'react';
import { BookOpen } from 'lucide-react';
import type { FieldRevisionDraftIntent } from '@evidence/desktop-contracts/canvas';
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  cn,
} from '@evidence/desktop-ui-kit';
import type { DeliveryField } from '@evidence/fulfillment';
import {
  buildKeyDataLedger,
  type DomainGraph,
  type StoryDocumentCard,
} from '@evidence/model-core';
import type { DomainModelDocument, EntityAST } from '@evidence/schema';
import { ApiFieldBadge } from './ApiFieldBadge';
import { DerivedRuleSection } from './DerivedRuleSection';
import { FieldSourceEditor } from './FieldSourceEditor';
import { KeyDataProvenanceView } from './KeyDataProvenanceView';

const originLabels = {
  caller: '请求传入',
  derived: '规则计算',
  'service-time': '系统记录',
  'service-id': '服务端生成',
  'service-value': '服务端赋值',
} satisfies Record<DeliveryField['reason'], string>;

export interface ContractFieldActions {
  lockRequestInput?: (
    evidenceRef: string,
    attribute: string,
    expectedDocument: DomainModelDocument,
  ) => boolean | Promise<boolean>;
  onDraft?: (intent: FieldRevisionDraftIntent) => void;
  canReviseField?: (field: DeliveryField) => boolean;
  onSelectField?: (field: string) => void;
  onBackToReceipt?: (field?: string) => void;
  onComment?: (field: string) => void;
  onDispute?: (field: string) => void;
  onViewConcept?: (field: string) => void;
}

export function ContractFieldList({
  compact = false,
  inputs,
  owned,
  output,
  outputPrefix,
  subjectInputs,
  receipt,
  example,
  graph,
  entity,
  selectedField,
  readOnly,
  stepRef,
  revision,
  lockRequestInput,
  onDraft,
  canReviseField,
  onSelectField,
  onBackToReceipt,
  onComment,
  onDispute,
  onViewConcept,
}: ContractFieldActions & {
  compact?: boolean;
  inputs: readonly DeliveryField[];
  owned: readonly DeliveryField[];
  output?: readonly DeliveryField[];
  outputPrefix?: string;
  subjectInputs?: readonly { name: string }[];
  receipt?: StoryDocumentCard;
  example?: {
    requestBody?: Record<string, unknown>;
    value: Record<string, unknown>;
  };
  graph?: DomainGraph;
  entity?: EntityAST;
  selectedField?: string;
  readOnly?: boolean;
  stepRef: string;
  revision?: number;
}) {
  const entries = useMemo(() => {
    if (!graph || !entity?.attributes?.some(({ keyData }) => keyData)) return;
    return new Map(
      buildKeyDataLedger(graph.document)
        .entries.filter(({ entityRef }) => entityRef === entity.id)
        .map((entry) => [entry.attribute, entry]),
    );
  }, [graph, entity]);
  const receiptFields = new Map(
    [...(receipt?.submittedFields ?? []), ...(receipt?.systemFields ?? [])].map(
      (field) => [field.name, field],
    ),
  );
  const groups = output
    ? [{ label: '只读返回', fields: output, direction: 'output' }]
    : [
        { label: '本次提交', fields: inputs, direction: 'input' },
        { label: '系统核定 / 带出', fields: owned, direction: 'owned' },
      ];
  return (
    <div className={cn('grid', !compact && 'gap-2')}>
      {groups
        .filter(({ fields }) => !compact || fields.length > 0)
        .map(({ label, fields, direction }) => (
          <section key={direction} aria-label={label}>
            <h4 className={compact ? 'sr-only' : 'mb-1 font-medium'}>
              {label}
            </h4>
            {fields.length === 0 ? (
              <p className="text-muted-foreground">无字段</p>
            ) : (
              <Table aria-label={label} className="table-fixed">
                <colgroup>
                  <col className="w-1/5" />
                  <col className="w-[32%]" />
                  <col className="w-[16%]" />
                  <col />
                </colgroup>
                <TableHeader className="sr-only">
                  <TableRow>
                    <TableHead scope="col">业务字段</TableHead>
                    <TableHead scope="col">契约字段</TableHead>
                    <TableHead scope="col">来源</TableHead>
                    <TableHead scope="col">示例值</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="[&_tr]:border-border/60 [&_tr:last-child]:border-b">
                  {fields.map((field) => {
                    const attribute = entity?.attributes?.find(
                      ({ name }) => name === field.name,
                    );
                    const business = receiptFields.get(field.name);
                    const entry = entries?.get(field.name);
                    const source = entry?.decisionOwed
                      ? '待确认'
                      : business?.isReference ||
                          attribute?.source?.kind === 'reference'
                        ? '前序引用'
                        : direction === 'output' && field.reason === 'caller'
                          ? '只读返回'
                          : originLabels[field.reason];
                    const selected = selectedField === field.name;
                    const values =
                      direction === 'input'
                        ? example?.requestBody
                        : example?.value;
                    const raw =
                      values && Object.hasOwn(values, field.name)
                        ? values[field.name]
                        : direction === 'input' && values
                          ? undefined
                          : business?.rawValue;
                    const path =
                      direction === 'output'
                        ? (outputPrefix ?? '') + field.name
                        : field.name;
                    const revisable =
                      direction !== 'output' &&
                      entity?.category === 'evidence' &&
                      attribute?.keyData &&
                      field.reason !== 'service-id' &&
                      field.reason !== 'service-time' &&
                      !readOnly &&
                      (canReviseField?.(field) ?? true);
                    return (
                      <FieldRows
                        key={path}
                        name={field.name}
                        label={business?.label ?? field.label}
                        path={path}
                        source={source}
                        compact={compact}
                        fieldBadge={
                          <ApiFieldBadge
                            field={field}
                            readOnly={direction === 'output'}
                          />
                        }
                        raw={raw}
                        selected={selected}
                        onSelectField={onSelectField}
                        onViewConcept={
                          attribute &&
                          !subjectInputs?.some(
                            ({ name }) => name === field.name,
                          )
                            ? onViewConcept
                            : undefined
                        }
                        onBackToReceipt={business ? onBackToReceipt : undefined}
                      >
                        <p>
                          {business?.explanation ??
                            (field.meaning || field.label)}
                        </p>
                        {!business && (
                          <p className="text-muted-foreground">
                            当前凭证没有对应业务字段。
                          </p>
                        )}
                        {business && (
                          <p className="tabular-nums">
                            {business.value}
                            {business.unit && ` · 单位：${business.unit}`}
                          </p>
                        )}
                        {field.ruleRef &&
                          (graph &&
                          entity &&
                          attribute &&
                          graph.derivationRule(entity.id, attribute.name) ? (
                            <DerivedRuleSection
                              entity={entity}
                              graph={graph}
                              attribute={attribute}
                            />
                          ) : (
                            <p>
                              派生规则 ·{' '}
                              <code>
                                {field.ruleExpression || field.ruleRef}
                              </code>
                            </p>
                          ))}
                        {graph && entity && attribute && (
                          <KeyDataProvenanceView
                            entity={entity}
                            graph={graph}
                            attribute={attribute}
                            entry={entry}
                          />
                        )}
                        {graph &&
                          entity?.category === 'evidence' &&
                          attribute &&
                          attribute.keyData && (
                            <FieldSourceEditor
                              key={JSON.stringify([entity.id, attribute.name])}
                              graph={graph}
                              entity={entity}
                              attribute={attribute}
                              ruleRef={field.ruleRef}
                              receipt={business}
                              exampleValue={raw}
                              stepRef={stepRef}
                              revision={revision}
                              disabled={!revisable}
                              lockRequestInput={lockRequestInput}
                              onDraft={onDraft}
                            />
                          )}
                        {business && (
                          <div className="flex flex-wrap gap-1">
                            {onComment && (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => onComment(field.name)}
                              >
                                提意见
                              </Button>
                            )}
                            {onDispute && (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => onDispute(field.name)}
                              >
                                质询
                              </Button>
                            )}
                          </div>
                        )}
                      </FieldRows>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </section>
        ))}
      {groups.every(({ fields }) => fields.length === 0) && compact && (
        <p className="text-muted-foreground">无契约字段</p>
      )}
    </div>
  );
}

function FieldRows({
  name,
  label,
  path,
  source,
  compact,
  fieldBadge,
  raw,
  selected,
  onSelectField,
  onViewConcept,
  onBackToReceipt,
  children,
}: {
  name: string;
  label: string;
  path: string;
  source: string;
  compact: boolean;
  fieldBadge: React.ReactNode;
  raw: unknown;
  selected: boolean;
  onSelectField?: (field: string) => void;
  onViewConcept?: (field: string) => void;
  onBackToReceipt?: (field: string) => void;
  children: React.ReactNode;
}) {
  return (
    <>
      <TableRow
        data-story-field={name}
        tabIndex={-1}
        data-state={selected ? 'selected' : undefined}
        aria-current={selected || undefined}
      >
        <TableCell className="py-0 align-middle">
          <Button
            variant="ghost"
            size="xs"
            className="h-auto min-h-[26px] px-0 text-start whitespace-normal text-primary"
            aria-pressed={selected}
            disabled={!onSelectField}
            onClick={() => onSelectField?.(name)}
          >
            {label}
          </Button>
          {onViewConcept && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="查词典"
              aria-label={`查词典 · ${label}`}
              onClick={() => onViewConcept(name)}
            >
              <BookOpen aria-hidden="true" />
            </Button>
          )}
        </TableCell>
        <TableCell className="py-0 align-middle">
          {onBackToReceipt ? (
            <Button
              variant="ghost"
              size="xs"
              className="h-auto min-h-[26px] px-0 text-start whitespace-normal text-primary"
              aria-label={`在业务凭证查看 ${path}`}
              onClick={() => onBackToReceipt(name)}
            >
              <code>{path}</code>
            </Button>
          ) : (
            <code>{path}</code>
          )}
        </TableCell>
        <TableCell className="align-middle text-muted-foreground">
          {source}
          {!compact && fieldBadge}
        </TableCell>
        <TableCell className="align-middle font-mono text-[11px] tabular-nums">
          {raw === undefined ? '缺少示例' : <code>{JSON.stringify(raw)}</code>}
        </TableCell>
      </TableRow>
      {selected && (
        <TableRow>
          <TableCell colSpan={4}>
            <div
              aria-label={`${label}的字段依据`}
              className="grid gap-2 py-1 wrap-anywhere"
            >
              {compact && fieldBadge}
              {children}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
