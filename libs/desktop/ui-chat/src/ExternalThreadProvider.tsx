import { useCallback, type PropsWithChildren } from 'react';
import {
  AssistantRuntimeProvider,
  useExternalStoreRuntime,
  type ExternalStoreAdapter,
  type ThreadMessageLike,
} from '@assistant-ui/react';

import { readableMessage } from './messageContent';

type StoreAdapter = ExternalStoreAdapter<ThreadMessageLike>;

export type ExternalThreadAdapter = StoreAdapter & {
  adapters?: Omit<NonNullable<StoreAdapter['adapters']>, 'attachments'> & {
    attachments?: never;
  };
};

/** Bind a host-owned conversation and composer through the assistant-ui runtime. */
export function ExternalThreadProvider({
  adapter,
  children,
}: PropsWithChildren<{ adapter: ExternalThreadAdapter }>) {
  const convert = adapter.convertMessage;
  const convertMessage = useCallback(
    (message: ThreadMessageLike, index: number) =>
      readableMessage(convert ? convert(message, index) : message),
    [convert],
  );
  const runtime = useExternalStoreRuntime({ ...adapter, convertMessage });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
}
