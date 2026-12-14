/** Best-effort scrubbing for explicitly opted-in text, also applied at import. */
export function redactTraceText(text: string, limit = 2048): string {
  return text
    .replace(
      /-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi,
      '[redacted]',
    )
    .replace(/\b(?:https?|file):\/\/[^\s<>"']+/gi, '[redacted]')
    .replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9+/=._~-]+/gi, '[redacted]')
    .replace(
      /(["']?(?:[\w-]*(?:api[_-]?key|token|password|secret(?:[_-]?key)?|private[_-]?key)|authorization|cookie)["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\s,;}]+)/gi,
      '$1"[redacted]"',
    )
    .replace(
      /\b(?:sk|pk)-(?:lf-)?[\w-]+|[\w.%+-]+@[\w.-]+\.[a-z]{2,}|\b\d[\d -]{8,}\d\b/gi,
      '[redacted]',
    )
    .slice(0, limit);
}
