import { shell, type IpcMainInvokeEvent, type WebContents } from 'electron';
import type { AiConfiguration } from '@evidence/desktop-native/ai';
import {
  EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI,
  type SubscriptionLoginProgress,
} from '@evidence/desktop-contracts/aiConfig';

const origins: Record<string, readonly string[]> = {
  openai: ['https://auth.openai.com'],
  'github-copilot': ['https://github.com'],
  'kimi-coding': [
    'https://auth.kimi.com',
    'https://kimi.com',
    'https://www.kimi.com',
  ],
};

function requireWindow({ sender, senderFrame }: IpcMainInvokeEvent) {
  const target = MAIN_WINDOW_VITE_DEV_SERVER_URL || 'evidence://app/index.html';
  if (
    sender.isDestroyed() ||
    !senderFrame ||
    senderFrame !== sender.mainFrame ||
    senderFrame.url.split('#')[0] !== new URL(target).href ||
    !/^#\/(?:dashboard$|editor\?)/.test(new URL(senderFrame.url).hash)
  ) {
    throw new Error('请在应用设置中管理订阅。');
  }
  return sender;
}

export function subscriptionLogin(service: AiConfiguration) {
  let active:
    | {
        sender: WebContents;
        cancel: () => void;
        closed: Promise<void>;
        submit?: (code: string) => void;
      }
    | undefined;

  const authorize = (event: IpcMainInvokeEvent, providerId: unknown) => {
    const sender = requireWindow(event);
    if (typeof providerId !== 'string' || !Object.hasOwn(origins, providerId))
      throw new Error('此提供商不支持订阅登录。');
    if (active) throw new Error('请先完成或取消当前登录。');
    return { sender, providerId };
  };

  return {
    async login(event: IpcMainInvokeEvent, input: unknown) {
      const { sender, providerId } = authorize(event, input);
      const controller = new AbortController();
      const timeout = AbortSignal.timeout(5 * 60_000);
      const signal = AbortSignal.any([controller.signal, timeout]);
      const cancel = () => controller.abort();
      const { promise: closed, resolve: finish } =
        Promise.withResolvers<void>();
      const flow: NonNullable<typeof active> = { sender, cancel, closed };
      active = flow;
      sender.once('destroyed', cancel);
      sender.once('did-start-navigation', cancel);
      const notify = (
        progress: Omit<SubscriptionLoginProgress, 'providerId'>,
      ) => {
        if (!signal.aborted && active === flow)
          sender.send(AI.subscriptionProgress, { providerId, ...progress });
      };
      try {
        await service.loginSubscription(providerId, {
          signal,
          notify(event) {
            if (
              signal.aborted ||
              (event.type !== 'auth_url' && event.type !== 'device_code')
            )
              return;
            let url: URL;
            try {
              url = new URL(
                event.type === 'auth_url' ? event.url : event.verificationUri,
              );
              if (
                url.username ||
                url.password ||
                !origins[providerId]?.includes(url.origin)
              )
                throw new Error();
            } catch {
              controller.abort(new Error('不受信任的授权地址。'));
              return;
            }
            if (event.type === 'device_code') {
              notify({
                type: 'device_code',
                userCode: event.userCode,
                verificationUri: url.origin + url.pathname,
              });
              if (event.openBrowserOnConfirm === false) return;
            } else notify({ type: 'browser' });
            void shell
              .openExternal(url.href)
              .catch(() => controller.abort(new Error('无法打开浏览器。')));
          },
          async prompt(prompt) {
            if (providerId === 'github-copilot' && prompt.type === 'text')
              return '';
            if (prompt.type !== 'manual_code')
              throw new Error('不支持此登录方式。');
            const wait = prompt.signal
              ? AbortSignal.any([signal, prompt.signal])
              : signal;
            wait.throwIfAborted();
            const { promise, resolve, reject } =
              Promise.withResolvers<string>();
            const abort = () => reject(wait.reason);
            wait.addEventListener('abort', abort, { once: true });
            flow.submit = resolve;
            try {
              notify({ type: 'manual_code' });
              return await promise;
            } finally {
              wait.removeEventListener('abort', abort);
              delete flow.submit;
            }
          },
        });
      } catch {
        if (timeout.aborted) throw new Error('订阅登录已超时，请重试。');
        if (controller.signal.reason?.name === 'AbortError')
          throw new Error('已取消订阅登录。');
        throw new Error('订阅登录失败，请重试。');
      } finally {
        sender.off('destroyed', cancel);
        sender.off('did-start-navigation', cancel);
        active = undefined;
        finish();
      }
    },
    async cancel(event: IpcMainInvokeEvent) {
      if (requireWindow(event) === active?.sender) {
        const flow = active;
        flow.cancel();
        await flow.closed;
      }
    },
    submit(event: IpcMainInvokeEvent, code: unknown) {
      if (
        requireWindow(event) !== active?.sender ||
        !active.submit ||
        typeof code !== 'string' ||
        !code.trim() ||
        code.length > 16384
      )
        throw new Error('当前无法提交回调地址。');
      active.submit(code.trim());
      delete active.submit;
    },
    async logout(event: IpcMainInvokeEvent, input: unknown) {
      const { providerId } = authorize(event, input);
      try {
        await service.logoutSubscription(providerId);
      } catch {
        throw new Error('无法退出订阅登录，请检查系统密钥环。');
      }
    },
    dispose() {
      active?.cancel();
    },
  };
}
