// Upstream registry source: https://r.assistant-ui.com/use-copy-to-clipboard.json
'use client';

import { useEffect, useRef, useState } from 'react';

export type UseCopyToClipboardOptions = {
  copiedDuration?: number;
};

export const useCopyToClipboard = ({
  copiedDuration = 3000,
}: UseCopyToClipboardOptions = {}) => {
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const scopeGenerationRef = useRef(0);

  useEffect(
    () => () => {
      scopeGenerationRef.current += 1;
      if (copiedTimerRef.current === undefined) return;

      clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = undefined;
      setIsCopied(false);
    },
    [],
  );

  const copyToClipboard = async (value: string, onFailure?: () => void) => {
    if (!value) return;
    const scopeGeneration = scopeGenerationRef.current;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      if (scopeGeneration === scopeGenerationRef.current) {
        setIsCopied(false);
        onFailure?.();
      }
      return;
    }
    if (scopeGeneration !== scopeGenerationRef.current) return;
    clearTimeout(copiedTimerRef.current);
    setIsCopied(true);
    copiedTimerRef.current = setTimeout(() => {
      copiedTimerRef.current = undefined;
      setIsCopied(false);
    }, copiedDuration);
  };

  return { isCopied, copyToClipboard };
};
