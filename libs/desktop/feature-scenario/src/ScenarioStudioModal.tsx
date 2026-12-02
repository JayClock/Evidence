import { projectAcceptanceTests } from '@evidence-poc/evidence-acceptance/projection';
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  allowedCallerRoleRefs,
  buildDeliveryRoutes,
} from '@evidence-poc/evidence-api/delivery';
import {
  createScenarioStepDraft,
  type DualOperatorCommand,
  resolveStorySteps,
  evaluateScenario,
  type ModelSession,
} from '@evidence-poc/evidence-model-core';
import { validateTypedValue } from '@evidence-poc/evidence-cel';
import {
  canonicalStepRef,
  listStoryWorkObjects,
  STORY_KIND_LABELS,
  type DomainStoryAST,
  type StoryStepAST,
} from '@evidence-poc/evidence-schema';
import {
  SelectField,
  SelectItem,
  Label,
  Input,
  Button,
  Checkbox,
  Textarea,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@evidence-poc/desktop-ui-kit';

const DRAFT_SCENARIO = '$draft';

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
const parseField = (value: string, type: string): unknown => {
  if (type === 'bool') return value === 'true';
  if (['int', 'uint', 'double', 'decimal'].includes(type)) {
    const number = Number(value);
    return value.trim() &&
      Number.isFinite(number) &&
      (!['int', 'uint'].includes(type) || Number.isSafeInteger(number))
      ? number
      : value;
  }
  if (['map', 'list', 'money', 'dynamic'].includes(type)) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
};

interface ScenarioStudioProps {
  headerAction?: React.ReactNode;
  session: ModelSession;
  initialStoryId?: string | null;
  onPlay: (flow: string) => void;
}

export const ScenarioStudioLauncher = (props: ScenarioStudioProps) => {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        编辑验收场景
      </Button>
      {open && (
        <ScenarioStudioModal
          {...props}
          onClose={() => setOpen(false)}
          onRestoreFocus={() => trigger.current?.focus()}
        />
      )}
    </>
  );
};

/** Structurally valid edits go straight into the model. Invalid input remains local to the form. */
export const ScenarioStudioModal = ({
  headerAction,
  session,
  initialStoryId,
  onClose,
  onPlay,
  onRestoreFocus,
}: ScenarioStudioProps & {
  onClose: () => void;
  onRestoreFocus?: () => void;
}) => {
  const subscribe = useCallback(
    (notify: () => void) =>
      session.subscribe((event) => {
        if (event.type === 'document-changed') notify();
      }),
    [session],
  );
  const base = useSyncExternalStore(subscribe, session.getDocument);
  const flows = useMemo(() => base.stories.map((s) => s.id).sort(), [base]);
  const [flow, setFlow] = useState(() =>
    initialStoryId && flows.includes(initialStoryId)
      ? initialStoryId
      : (flows[0] ?? ''),
  );
  const [pendingTitle, setPendingTitle] = useState('');
  const story = base.stories.find((s) => s.id === flow);
  const [input, setInput] = useState<{
    base: typeof base;
    flow: string;
    items: StoryStepAST[];
    error: string;
  }>();
  const incomplete =
    input?.base === base && input?.flow === flow ? input : undefined;
  const items = useMemo(
    () =>
      incomplete?.items ??
      [...(story?.steps ?? [])].sort((a, b) => a.sequence - b.sequence),
    [story, incomplete],
  );
  const [newName, setNewName] = useState('');
  const [selected, setSelected] = useState(0);
  const [entityRef, setEntityRef] = useState('');
  const workObjectSelectId = useId();
  const [notice, setNotice] = useState('');

  const routes = useMemo(() => {
    try {
      return {
        values: buildDeliveryRoutes(base).filter((r) => r.method === 'POST'),
      };
    } catch (error) {
      return { values: [], error: message(error) };
    }
  }, [base]);
  const candidate = useMemo(() => {
    try {
      if (incomplete) return { error: incomplete.error, results: [] };
      return { model: base, results: flow ? evaluateScenario(base, flow) : [] };
    } catch (error) {
      return { error: message(error), results: [] };
    }
  }, [base, flow, incomplete]);
  const item = items[selected];
  const entity = base.entities.find((e) => e.id === item?.workObjectRef);
  const route = routes.values.find((r) => r.entityRef === item?.workObjectRef);
  const negative = (item?.expectedStatus ?? 201) >= 400;
  const enteredValues = negative
    ? (item?.inputs ?? item?.values)
    : item?.values;
  const editField = (
    step: StoryStepAST,
    name: string,
    value: string,
    type: string,
  ) => {
    const values = negative
      ? (step.inputs ??= structuredClone(step.values))
      : step.values;
    if (!value) delete values[name];
    else values[name] = parseField(value, type);
  };
  const apply = (next: StoryStepAST[], command?: DualOperatorCommand) => {
    if (base !== session.getDocument()) return;
    setNotice('');
    try {
      if (command) session.dispatch(command);
      else if (story) {
        if (next.length)
          session.dispatch({
            operator: 'replace_story',
            input: { story: { ...story, steps: next } },
          });
        else
          session.dispatch({
            operator: 'delete_story',
            input: { storyId: story.id },
          });
      } else if (next.length && pendingTitle) {
        const { result } = session.dispatch({
          operator: 'create_scenario',
          input: { title: pendingTitle, steps: next },
        });
        setFlow(result.storyId);
        setPendingTitle('');
      }
      setInput(undefined);
    } catch (error) {
      setInput({ base, flow, items: next, error: message(error) });
    }
  };
  const patch = (change: (step: StoryStepAST) => void) => {
    if (!item) return;
    const step = structuredClone(item);
    change(step);
    const next = items.map((entry, i) => (i === selected ? step : entry));
    apply(
      next,
      story && !incomplete
        ? { operator: 'upsert_story_step', input: { storyId: story.id, step } }
        : undefined,
    );
  };
  const create = (clone: boolean) => {
    const title = newName.trim();
    if (!title || base.stories.some((s) => s.title === title)) {
      setNotice('请填写未使用的场景名称。');
      return;
    }
    if (clone && story) {
      try {
        const { result } = session.dispatch({
          operator: 'copy_scenario',
          input: { storyId: story.id, title },
        });
        setFlow(result.storyId);
        setPendingTitle('');
      } catch (error) {
        setNotice(message(error));
        return;
      }
    } else {
      setFlow(DRAFT_SCENARIO);
      setPendingTitle(title);
    }
    setInput(undefined);
    setSelected(0);
    setNewName('');
    setNotice('');
  };
  const inherited = useMemo(
    () =>
      story?.forkedFrom
        ? resolveStorySteps(base, story.id).filter((s) => s.inherited)
        : [],
    [base, story],
  );
  const roles = base.entities.filter((e) => e.category === 'role');
  const workObjects = useMemo(
    () => listStoryWorkObjects(base.entities),
    [base.entities],
  );
  const selectedWorkObject = workObjects.find(({ id }) => id === entityRef);
  const labels = useMemo(
    () => new Map(base.entities.map((entity) => [entity.id, entity.label])),
    [base.entities],
  );
  const stepLabel = (step: StoryStepAST) =>
    `${step.activity}《${labels.get(step.workObjectRef) ?? step.workObjectRef}》`;
  const prerequisites = [
    ...inherited.map((step) => ({ ref: step.ref, label: stepLabel(step) })),
    ...items
      .slice(0, selected)
      .map((step) => ({ ref: step.id, label: stepLabel(step) })),
  ];
  const moveStep = (offset: number) => {
    const next = selected + offset;
    const order = items.map((step) => step.id);
    [order[selected], order[next]] = [order[next]!, order[selected]!];
    try {
      session.dispatch({
        operator: 'reorder_story_steps',
        input: { storyId: flow, stepIds: order },
      });
      setSelected(next);
      setNotice('');
    } catch (error) {
      setNotice(message(error));
    }
  };
  const removeStep = () => {
    if (!item) return;
    if (incomplete) apply(items.filter((step) => step.id !== item.id));
    else {
      try {
        if (items.length === 1)
          session.dispatch({
            operator: 'delete_story',
            input: { storyId: flow },
          });
        else
          session.dispatch({
            operator: 'remove_story_step',
            input: { storyId: flow, stepId: item.id },
          });
        setNotice('');
      } catch (error) {
        setNotice(message(error));
        return;
      }
    }
    setSelected(Math.max(0, selected - 1));
  };
  const allFlows = pendingTitle ? [...flows, DRAFT_SCENARIO] : flows;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="flex max-h-[90vh] max-w-5xl flex-col overflow-hidden"
        onCloseAutoFocus={(event) => {
          if (!onRestoreFocus) return;
          event.preventDefault();
          onRestoreFocus();
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <header className="space-y-2 border-b p-4">
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle>编辑验收场景</DialogTitle>
            {headerAction}
          </div>
          <DialogDescription>
            可写入的场景修改会自动同步到本地。无效输入仅留在当前表单，关闭或切换场景后不保留。推演不是
            HTTP 验收。
          </DialogDescription>
        </header>
        <div className="space-y-2 border-b p-3">
          <Label>
            当前场景{' '}
            <SelectField
              placeholder="尚无场景，请创建"
              aria-label="当前推演场景"
              disabled={!allFlows.length}
              value={allFlows.includes(flow) ? flow : ''}
              onValueChange={(nextValue) => {
                setFlow(nextValue);
                setPendingTitle('');
                setInput(undefined);
                setSelected(0);
                setNotice('');
              }}
            >
              {!allFlows.length ? (
                <SelectItem value="">尚无场景，请创建</SelectItem>
              ) : null}
              {allFlows.map((f) => (
                <SelectItem key={f} value={f}>
                  {base.stories.find((story) => story.id === f)?.title ??
                    pendingTitle}
                </SelectItem>
              ))}
            </SelectField>
          </Label>
          <Input
            aria-label="新场景名称"
            className="ml-2"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="例如：超时未付款"
          />
          <Button type="button" className="ml-2" onClick={() => create(false)}>
            创建空白场景
          </Button>
          <Button
            type="button"
            className="ml-2"
            disabled={!flows.includes(flow)}
            onClick={() => create(true)}
          >
            复制当前场景
          </Button>
          <Label className="ml-2">
            场景类型{' '}
            <SelectField
              aria-label="场景类型"
              disabled={!items.length}
              value={story?.kind ?? 'primary'}
              onValueChange={(nextValue) => {
                if (story)
                  apply(items, {
                    operator: 'replace_story',
                    input: {
                      story: {
                        ...story,
                        steps: items,
                        kind: nextValue as DomainStoryAST['kind'],
                      },
                    },
                  });
              }}
            >
              {Object.entries(STORY_KIND_LABELS).map(([id, label]) => (
                <SelectItem
                  key={id}
                  value={id}
                  disabled={id === 'breach_branch' && !story?.forkedFrom}
                >
                  {label}
                </SelectItem>
              ))}
            </SelectField>
          </Label>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-[200px_1fr_280px] overflow-auto text-[12px]">
          <aside className="space-y-2 border-r p-3">
            <h3>场景步骤</h3>
            {inherited.length > 0 && (
              <details>
                <summary>继承的前置步骤（{inherited.length}）</summary>
                <ol>
                  {inherited.map((s) => (
                    <li key={s.ref}>
                      {s.sequence}. {stepLabel(s)}
                    </li>
                  ))}
                </ol>
              </details>
            )}
            {items.map((entry, i) => (
              <Button
                key={entry.id}
                type="button"
                aria-pressed={i === selected}
                className="w-full justify-start aria-pressed:bg-accent"
                onClick={() => setSelected(i)}
              >
                {stepLabel(entry)}
              </Button>
            ))}
            <div>
              <Label htmlFor={workObjectSelectId}>添加业务操作</Label>
              <SelectField
                id={workObjectSelectId}
                placeholder={
                  workObjects.length ? '选择业务对象' : '暂无可用业务对象'
                }
                className="w-full"
                disabled={!workObjects.length}
                value={selectedWorkObject?.id ?? ''}
                onValueChange={setEntityRef}
              >
                {workObjects.map(({ id, label }) => (
                  <SelectItem key={id} value={id}>
                    {label}
                  </SelectItem>
                ))}
              </SelectField>
            </div>
            <Button
              type="button"
              disabled={!(story || pendingTitle) || !selectedWorkObject}
              onClick={() => {
                if (!selectedWorkObject) return;
                const chosen = routes.values.find(
                  (r) => r.entityRef === selectedWorkObject.id,
                );
                const actorRef =
                  (chosen && allowedCallerRoleRefs(chosen)[0]) ||
                  roles[0]?.id ||
                  '';
                apply([
                  ...items,
                  createScenarioStepDraft(
                    items,
                    selectedWorkObject.id,
                    actorRef,
                  ),
                ]);
                setSelected(items.length);
              }}
            >
              添加步骤
            </Button>
            {routes.error ? (
              <p role="alert">无法投影操作：{routes.error}</p>
            ) : null}
          </aside>
          <section className="space-y-3 p-3" aria-label="场景事实录入">
            {!item ? (
              <p>
                没有自动生成的业务事实。请选择业务对象添加步骤，或复制已有场景。
              </p>
            ) : (
              <>
                <Label className="block">
                  业务动作
                  <Input
                    aria-label="业务动作"
                    value={item.activity}
                    onChange={(e) =>
                      patch((step) => {
                        step.activity = e.target.value;
                      })
                    }
                  />
                </Label>
                <Label className="block">
                  承接角色
                  <SelectField
                    placeholder="无"
                    aria-label="承接角色"
                    value={item.targetActorRef ?? ''}
                    onValueChange={(nextValue) =>
                      patch((step) => {
                        if (nextValue) step.targetActorRef = nextValue;
                        else delete step.targetActorRef;
                      })
                    }
                  >
                    <SelectItem value="">无</SelectItem>
                    {roles.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectField>
                </Label>
                <Label className="block">
                  业务背景
                  <Textarea
                    aria-label="业务背景"
                    className="w-full"
                    value={item.description ?? ''}
                    onChange={(e) =>
                      patch((x) => {
                        if (e.target.value) x.description = e.target.value;
                        else delete x.description;
                      })
                    }
                  />
                </Label>
                <Label className="block">
                  业务时刻（含时区）
                  <Input
                    className="w-full"
                    aria-label="业务时刻"
                    placeholder="2026-01-01T10:00:00Z"
                    value={item.asOf ?? ''}
                    onChange={(e) =>
                      patch((x) => {
                        x.asOf = e.target.value;
                      })
                    }
                  />
                </Label>
                <Label className="block">
                  操作角色
                  <SelectField
                    className="w-full"
                    aria-label="操作角色"
                    value={item.actorRef ?? ''}
                    onValueChange={(nextValue) =>
                      patch((x) => {
                        x.actorRef = nextValue;
                      })
                    }
                  >
                    {[
                      ...new Set([
                        ...roles.map((role) => role.id),
                        ...(route === undefined
                          ? []
                          : allowedCallerRoleRefs(route)),
                      ]),
                    ].map((ref) => (
                      <SelectItem key={ref} value={ref}>
                        {base.entities.find((e) => e.id === ref)?.label ?? ref}
                      </SelectItem>
                    ))}
                  </SelectField>
                </Label>
                <Label className="block">
                  预期 HTTP 状态（仅声明）
                  <Input
                    aria-label="预期HTTP状态"
                    type="number"
                    min="200"
                    max="599"
                    value={item.expectedStatus ?? ''}
                    placeholder="使用路由默认成功状态"
                    onChange={(e) =>
                      patch((x) => {
                        if (!e.target.value) {
                          delete x.expectedStatus;
                          delete x.inputs;
                        } else {
                          x.expectedStatus = Number(e.target.value);
                          if (x.expectedStatus < 400) delete x.inputs;
                        }
                      })
                    }
                  />
                </Label>
                <fieldset className="space-y-1">
                  <legend>前置凭证（明确选择，不猜测业务顺序）</legend>
                  {prerequisites.map(({ ref, label }) => (
                    <Label key={ref} className="block">
                      <Checkbox
                        checked={(item.basedOn ?? []).some(
                          (key) =>
                            key === ref || key === canonicalStepRef(flow, ref),
                        )}
                        onCheckedChange={(checked) =>
                          patch((s) => {
                            s.basedOn = (s.basedOn ?? []).filter(
                              (key) =>
                                key !== ref &&
                                key !== canonicalStepRef(flow, ref),
                            );
                            if (checked === true) s.basedOn.push(ref);
                          })
                        }
                      />{' '}
                      {label}
                    </Label>
                  ))}
                </fieldset>
                <table className="w-full">
                  <thead>
                    <tr>
                      <th>业务字段</th>
                      <th>事实 / 人工预期</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entity?.attributes?.map((attribute) => {
                      const value = enteredValues?.[attribute.name];
                      const problem =
                        value === undefined
                          ? null
                          : validateTypedValue(
                              value,
                              attribute.valueType ?? 'dynamic',
                            );
                      return (
                        <tr key={attribute.name}>
                          <td className="pr-2">
                            {attribute.label}
                            {attribute.derivedByRuleRef && !negative
                              ? '（预期派生值，可空）'
                              : attribute.required
                                ? ' *'
                                : ''}
                          </td>
                          <td>
                            {attribute.valueType === 'bool' ? (
                              <SelectField
                                placeholder="未填写"
                                aria-label={attribute.label}
                                value={value === undefined ? '' : String(value)}
                                onValueChange={(nextValue) =>
                                  patch((x) =>
                                    editField(
                                      x,
                                      attribute.name,
                                      nextValue,
                                      'bool',
                                    ),
                                  )
                                }
                              >
                                <SelectItem value="">未填写</SelectItem>
                                <SelectItem value="true">是</SelectItem>
                                <SelectItem value="false">否</SelectItem>
                              </SelectField>
                            ) : (
                              <Input
                                className="w-full"
                                aria-label={attribute.label}
                                value={
                                  value === undefined
                                    ? ''
                                    : typeof value === 'object'
                                      ? JSON.stringify(value)
                                      : String(value)
                                }
                                onChange={(e) =>
                                  patch((x) =>
                                    editField(
                                      x,
                                      attribute.name,
                                      e.target.value,
                                      attribute.valueType ?? 'dynamic',
                                    ),
                                  )
                                }
                              />
                            )}
                            {problem ? (
                              <p className="text-warning">{problem}</p>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <Button
                  type="button"
                  disabled={!!incomplete || selected === 0}
                  onClick={() => moveStep(-1)}
                >
                  上移一步
                </Button>
                <Button
                  type="button"
                  disabled={!!incomplete || selected === items.length - 1}
                  onClick={() => moveStep(1)}
                >
                  下移一步
                </Button>
                <Button type="button" onClick={removeStep}>
                  删除当前步骤
                </Button>
              </>
            )}
          </section>
          <aside
            className="space-y-3 border-l p-3"
            aria-label="本地规则推演结果"
          >
            <h3 className="font-semibold">本地规则推演 · 非 HTTP 验收</h3>
            {candidate.error ? (
              <p role="status" className="break-words text-warning">
                请补齐用例：{candidate.error}
              </p>
            ) : null}
            {candidate.results.map((result) => (
              <article
                key={result.ref}
                className="space-y-1 break-words border-b pb-2"
              >
                <h4>{result.ref}</h4>
                {result.gaps.map((gap) => (
                  <p key={gap} className="text-warning">
                    {gap}
                  </p>
                ))}
                {result.rules.map((r) => (
                  <p key={r.ruleRef} className={r.error ? 'text-warning' : ''}>
                    {r.label}：{r.error ?? JSON.stringify(r.value)}
                  </p>
                ))}
              </article>
            ))}
          </aside>
        </div>
        <footer className="space-y-2 border-t p-3 text-[12px]">
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={
                !!incomplete ||
                !candidate.model ||
                !items.length ||
                story?.kind === 'negative'
              }
              onClick={() => onPlay(flow)}
            >
              放映当前场景
            </Button>
            <Button
              type="button"
              disabled={!!incomplete || !candidate.model || !items.length}
              onClick={() => {
                try {
                  const result = projectAcceptanceTests(
                    candidate.model!,
                    undefined,
                    flow,
                  );
                  setNotice(
                    `可生成 ${result.flows.reduce((n, f) => n + f.steps.length, 0)} 步 HTTP 验收；模型同步后自动生成 Bruno 集合。尚未运行后端。`,
                  );
                } catch (error) {
                  setNotice(`验收投影尚未就绪：${message(error)}`);
                }
              }}
            >
              检查 HTTP 验收投影
            </Button>
            <Button type="button" onClick={onClose}>
              关闭场景工作台
            </Button>
          </div>
          {notice ? (
            <p role="status" className="break-words">
              {notice}
            </p>
          ) : null}
        </footer>
      </DialogContent>
    </Dialog>
  );
};
