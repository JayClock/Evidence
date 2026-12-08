import type { SensorSeverity } from '@evidence-poc/evidence-agent-sensors/browser';

export const diagnosticColor = (severity: SensorSeverity): string =>
  severity === 'block'
    ? 'var(--color-destructive)'
    : severity === 'warn'
      ? 'var(--color-warning)'
      : 'var(--color-info)';
