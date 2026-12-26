import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AiConfigStatus,
  EvidenceAiConfigApi,
  SubscriptionLoginProgress,
} from '@evidence/desktop-contracts/aiConfig';
import type { AiSettingsFeedback } from './aiSettingsCopy';

const loginFailed = {
  tone: 'destructive',
  title: '订阅登录失败，请重试。',
} as const;

export interface SubscriptionLogin {
  progress: SubscriptionLoginProgress | null;
  canceling: boolean;
  submittingCode: boolean;
  start: (
    providerId: string,
    onConnected: (status: AiConfigStatus) => void,
  ) => Promise<void>;
  cancel: () => Promise<void>;
  submitCode: (code: string) => Promise<void>;
}

export function useSubscriptionLogin(
  api: EvidenceAiConfigApi,
  open: boolean,
  setFeedback: (feedback: AiSettingsFeedback | null) => void,
): SubscriptionLogin {
  const attempt = useRef<{ unsubscribe: () => void } | null>(null);
  const [progress, setProgress] = useState<SubscriptionLoginProgress | null>(
    null,
  );
  const [canceling, setCanceling] = useState(false);
  const [submittingCode, setSubmittingCode] = useState(false);

  const cancel = useCallback(async () => {
    const current = attempt.current;
    if (!current) return;
    attempt.current = null;
    current.unsubscribe();
    setProgress(null);
    setSubmittingCode(false);
    setCanceling(true);
    try {
      await api.cancelSubscriptionLogin();
    } catch {
      setFeedback({ tone: 'destructive', title: '无法取消订阅登录，请重试。' });
    } finally {
      setCanceling(false);
    }
  }, [api, setFeedback]);

  useEffect(() => {
    if (!open) void cancel();
  }, [open, cancel]);
  useEffect(
    () => () => {
      const current = attempt.current;
      if (!current) return;
      attempt.current = null;
      current.unsubscribe();
      void api.cancelSubscriptionLogin().catch(() => undefined);
    },
    [api],
  );

  const start = async (
    providerId: string,
    onConnected: (status: AiConfigStatus) => void,
  ) => {
    if (attempt.current || canceling) return;
    setFeedback(null);
    setProgress({ type: 'browser', providerId });
    const current = {
      unsubscribe: api.onSubscriptionLogin((next) => {
        if (attempt.current === current && next.providerId === providerId)
          setProgress(next);
      }),
    };
    attempt.current = current;
    try {
      const status = await api.loginSubscription(providerId);
      if (attempt.current !== current) return;
      onConnected(status);
      setFeedback({ tone: 'success', title: '订阅登录成功。' });
    } catch (error) {
      if (attempt.current !== current) return;
      setFeedback(
        error instanceof Error &&
          error.message.endsWith('订阅登录已超时，请重试。')
          ? { ...loginFailed, title: '订阅登录已超时，请重试。' }
          : loginFailed,
      );
    } finally {
      if (attempt.current === current) {
        attempt.current = null;
        current.unsubscribe();
        setProgress(null);
        setSubmittingCode(false);
      }
    }
  };

  const submitCode = async (code: string) => {
    const current = attempt.current;
    if (!current || progress?.type !== 'manual_code' || submittingCode) return;
    setFeedback(null);
    setSubmittingCode(true);
    try {
      await api.submitSubscriptionCode(code);
    } catch {
      if (attempt.current !== current) return;
      setFeedback({ tone: 'destructive', title: '无法提交回调地址，请重试。' });
      setSubmittingCode(false);
    }
  };

  return { progress, canceling, submittingCode, start, cancel, submitCode };
}
