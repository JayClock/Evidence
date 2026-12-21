import { useId, useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import {
  Alert,
  AlertTitle,
  Button,
  Input,
  Label,
  Textarea,
} from '@evidence/desktop-ui-kit';
import {
  CUSTOM_AGENT_ID,
  isAcpAgentReady,
  type SelectAgentRequest,
} from '@evidence/desktop-contracts/aiConfig';
import { connectionTestFeedback } from './aiSettingsCopy';
import { AcpRegistryCatalog } from './AcpRegistryCatalog';
import type { AiSettingsTabProps } from './SettingsModal';
import {
  externalSettingsDefaults,
  type ExternalSettingsProfile,
  type ExternalSettingsValues,
} from './settingsForms';

export function ExternalAcpSettings({
  api,
  status,
  onStatus,
  run,
  pending,
  busy,
  formId,
  form,
  customOpen,
  setCustomOpen,
}: AiSettingsTabProps & {
  busy: boolean;
  formId: string;
  form: UseFormReturn<ExternalSettingsValues, unknown, ExternalSettingsProfile>;
  customOpen: boolean;
  setCustomOpen: (open: boolean) => void;
}) {
  const id = useId();
  const custom = status?.agents.find(({ id }) => id === CUSTOM_AGENT_ID);
  const customDetails = useRef<HTMLDetailsElement>(null);
  const customCommand = useRef<HTMLInputElement>(null);
  const command = form.register('command');
  const { errors } = form.formState;
  const test = (request: SelectAgentRequest) =>
    run(`test-${request.agentId}`, async () =>
      connectionTestFeedback(await api.testAgentHandshake(request)),
    );
  const select = (request: SelectAgentRequest) =>
    run(request.profile ? null : `select-${request.agentId}`, async () => {
      const saved = await api.selectAgent(request);
      if (request.profile) {
        form.reset(
          externalSettingsDefaults(
            saved.agents.find(({ id }) => id === CUSTOM_AGENT_ID),
          ),
        );
      }
      onStatus(saved);
      return { tone: 'success', title: '已启用本地 CLI 助手。' };
    });
  const submit = (action: (request: SelectAgentRequest) => Promise<void>) =>
    form.handleSubmit(async (profile) => {
      if (customOpen && !busy)
        await action({ agentId: CUSTOM_AGENT_ID, profile });
    });
  return (
    <div className="flex flex-col gap-3 px-1 py-1">
      <AcpRegistryCatalog
        api={api}
        status={status}
        onStatus={onStatus}
        pending={pending}
        run={run}
        disabled={busy}
        onTest={test}
        onSelect={select}
        onConfigure={() => {
          setCustomOpen(true);
          if (customDetails.current) customDetails.current.open = true;
          customCommand.current?.focus();
        }}
      />
      {custom ? (
        <details
          ref={customDetails}
          className="rounded-md border border-border p-3"
          open={customOpen}
          onToggle={(event) => setCustomOpen(event.currentTarget.open)}
        >
          <summary className="cursor-pointer text-sm font-medium">
            自定义 CLI 命令
            {custom.command
              ? ` · ${isAcpAgentReady(custom) ? '已检测到' : '未检测到'}`
              : ''}
          </summary>
          <form
            id={formId}
            method="post"
            noValidate
            className="mt-3 flex flex-col gap-2"
            onSubmit={submit(select)}
          >
            <Label htmlFor={`${id}-name`}>显示名称</Label>
            <Input
              id={`${id}-name`}
              disabled={busy}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? `${id}-name-error` : undefined}
              {...form.register('name')}
            />
            {errors.name && (
              <p id={`${id}-name-error`} className="text-xs text-destructive">
                请输入有效的显示名称。
              </p>
            )}
            <Label htmlFor={`${id}-command`}>可执行命令或绝对路径</Label>
            <Input
              id={`${id}-command`}
              aria-describedby={
                [
                  custom.launchHint && `${id}-command-hint`,
                  errors.command && `${id}-command-error`,
                ]
                  .filter(Boolean)
                  .join(' ') || undefined
              }
              aria-invalid={errors.command ? true : undefined}
              disabled={busy}
              spellCheck={false}
              {...command}
              ref={(element) => {
                customCommand.current = element;
                command.ref(element);
              }}
            />
            {custom.launchHint && (
              <p
                id={`${id}-command-hint`}
                className="text-xs text-muted-foreground"
              >
                {custom.launchHint}
              </p>
            )}
            {errors.command && (
              <p
                id={`${id}-command-error`}
                className="text-xs text-destructive"
              >
                请输入有效的可执行命令或绝对路径。
              </p>
            )}
            <Label htmlFor={`${id}-args`}>启动参数（每行一个）</Label>
            <Textarea
              id={`${id}-args`}
              disabled={busy}
              rows={2}
              spellCheck={false}
              aria-invalid={errors.args ? true : undefined}
              aria-describedby={errors.args ? `${id}-args-error` : undefined}
              {...form.register('args')}
            />
            {errors.args && (
              <p id={`${id}-args-error`} className="text-xs text-destructive">
                请输入有效的启动参数。
              </p>
            )}
            <Label htmlFor={`${id}-env`}>环境变量（每行 NAME=value）</Label>
            <Textarea
              id={`${id}-env`}
              disabled={busy}
              rows={2}
              aria-invalid={errors.env ? true : undefined}
              aria-describedby={errors.env ? `${id}-env-error` : undefined}
              spellCheck={false}
              autoComplete="off"
              placeholder={
                custom.envNames?.length
                  ? `留空保留 ${custom.envNames.join('、')}`
                  : undefined
              }
              {...form.register('env')}
            />
            <label className="flex min-h-6 items-center gap-2 text-sm">
              <input
                type="checkbox"
                disabled={busy}
                {...form.register('supportsMcpPassthrough')}
              />{' '}
              接入 Evidence 画布工具
            </label>
            {errors.env && (
              <Alert variant="destructive" id={`${id}-env-error`}>
                <AlertTitle>{errors.env.message}</AlertTitle>
              </Alert>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy || !customOpen}
                loading={pending === `test-${CUSTOM_AGENT_ID}`}
                aria-label="测试连接 · 自定义命令"
                onClick={submit(test)}
              >
                测试连接
              </Button>
            </div>
          </form>
        </details>
      ) : null}
    </div>
  );
}
