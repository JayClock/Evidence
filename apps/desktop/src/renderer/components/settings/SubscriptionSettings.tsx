import { useId } from 'react';
import { Button, Input, Label } from '@evidence/desktop-ui-kit';
import type {
  ProviderCredentialStatus,
  SubscriptionLoginProgress,
} from '@evidence/desktop-contracts/aiConfig';

export function SubscriptionSettings({
  subscription,
  hasStoredKey,
  progress,
  disabled,
  submittingCode,
  onLogin,
  onLogout,
  onCancel,
  onSubmitCode,
}: {
  subscription: NonNullable<ProviderCredentialStatus['subscription']>;
  hasStoredKey: boolean;
  progress: SubscriptionLoginProgress | null;
  disabled: boolean;
  submittingCode: boolean;
  onLogin: () => void;
  onLogout: () => void;
  onCancel: () => void;
  onSubmitCode: (code: string) => void;
}) {
  const codeId = useId();
  const expired = subscription.state === 'expired';
  const connected = subscription.state === 'connected';
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="status" className="min-w-0 text-sm font-medium">
          {progress
            ? '等待授权'
            : connected
              ? `已连接 ${subscription.label}`
              : expired
                ? '订阅登录已过期'
                : '尚未登录'}
        </div>
        {progress ? (
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            取消登录
          </Button>
        ) : connected ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={onLogout}
          >
            退出登录
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={onLogin}
          >
            {expired ? '重新登录' : `使用 ${subscription.label} 登录`}
          </Button>
        )}
      </div>
      {progress?.type === 'browser' ? (
        <p className="text-xs text-muted-foreground">请在浏览器中完成授权。</p>
      ) : progress?.type === 'device_code' ? (
        <div
          role="status"
          className="flex flex-col gap-1 text-xs text-muted-foreground"
        >
          <p>请在浏览器中打开以下验证网站并输入设备代码：</p>
          <p className="break-all font-mono">{progress.verificationUri}</p>
          <p>
            <code className="text-sm font-semibold text-foreground">
              {progress.userCode}
            </code>
          </p>
        </div>
      ) : progress?.type === 'manual_code' ? (
        <form
          aria-label="手动提交授权"
          method="post"
          className="flex flex-col gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const code = new FormData(form).get('callback')?.toString().trim();
            form.reset();
            if (code) onSubmitCode(code);
          }}
        >
          <Label htmlFor={codeId}>粘贴完整回调地址</Label>
          <div className="flex gap-2">
            <Input
              id={codeId}
              name="callback"
              type="password"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={submittingCode}
              autoFocus
              required
            />
            <Button type="submit" variant="outline" disabled={submittingCode}>
              提交
            </Button>
          </div>
        </form>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {connected
          ? '退出登录会移除本机的订阅授权。'
          : hasStoredKey
            ? '登录成功后会替换此提供商已保存的 API Key。取消或登录失败不会更改它。'
            : null}
        应用不会自动改用 API Key 或切换计费方式。
      </p>
    </div>
  );
}
